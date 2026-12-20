// Control remoto del módulo: configuración con versión y comandos puntuales. Todo viaja en la RESPUESTA a la telemetría
// (el módulo ya llama cada intervalo_s; no hay canal nuevo ni puerto abierto en la placa). Contrato: docs/arquitectura/FIRMWARE-SERVIDOR.md.
//
// Reglas que cumple (CLAUDE.md del repo):
//   · Lista CERRADA de comandos y de campos de configuración, con rangos. Nada fuera de la lista llega al módulo (denegación por defecto).
//   · Nada de audio ni de radio: ningún comando transmite por el PTT ni inyecta audio al canal (regla 9). Nada cambia la obra (regla 6/7).
//   · Cada pedido queda en los eventos del módulo (quién, qué, cuándo): la bitácora es de la obra (regla 15).
//   · Un comando se entrega UNA vez y vence a los 30 s. Si la respuesta se pierde queda «sin_resultado»: reenviar un `reiniciar` después
//     de reiniciar podría dejar la placa en un bucle.
//   · El módulo valida de nuevo todo lo que recibe (lib/enlace_wifi): este archivo no es la única defensa.
import crypto from 'node:crypto';
import { cargarRegistro, guardarRegistro, eventoRegistro, PATRONES_LED } from './telemetria.mjs';
import { ID_MODULO } from './modulos.mjs';
import { otaEnRegistro } from './ota.mjs';

/** Campos configurables: rango entero y valor de fábrica. El volumen tiene tope 60: el parlante es de 5 W y va pegado al cuerpo. */
export const ESQUEMA_CONFIG = {
  volumen_pct: { min: 0, max: 60, def: 25, texto: 'Volumen del parlante (%)' },
  plazo_reinicio_s: { min: 30, max: 600, def: 60, texto: 'Segundos sin servidor antes de reiniciar solo' },
};
export const SONIDOS = ['escuche', 'error', 'aceptada', 'rechazada'];
/** Lista cerrada de comandos. `param`: valores permitidos (o ninguno). */
export const COMANDOS = {
  ping: { texto: 'Responder ahora (mide la ida y vuelta)' },
  led: { texto: 'Mostrar un patrón en el LED por 5 s', param: PATRONES_LED },
  sonido: { texto: 'Sonar un pitido', param: SONIDOS },
  reiniciar: { texto: 'Reiniciar el módulo (solo en reposo)' },
};
export const VIDA_COMANDO_MS = 30_000, MAX_PENDIENTES = 4, MAX_POR_MINUTO = 6, MAX_HISTORIAL = 20, MAX_POR_RESPUESTA = 3;

const valoresDeFabrica = () => Object.fromEntries(Object.entries(ESQUEMA_CONFIG).map(([k, v]) => [k, v.def]));

/** Registro de control del módulo (se crea con la configuración de fábrica y versión 0 = «nunca configurada»). */
function control(r) {
  if (!r.control) r.control = { config: { version: 0, ...valoresDeFabrica() }, aplicada_version: null, comandos: [] };
  return r.control;
}

const error = (status, mensaje) => ({ ok: false, status, error: mensaje });

/** Cambia la configuración. Solo claves del esquema y enteros en rango; todo o nada. */
export async function fijarConfig(modulo, valores, { quien = 'panel', ahora = Date.now() } = {}) {
  if (!ID_MODULO.test(modulo)) return error(400, 'módulo inválido');
  if (!valores || typeof valores !== 'object' || Array.isArray(valores) || !Object.keys(valores).length) return error(400, 'faltan valores');
  for (const [k, v] of Object.entries(valores)) {
    // hasOwn: «__proto__» y «constructor» existen en todo objeto de JavaScript y no son campos de la lista.
    const e = Object.hasOwn(ESQUEMA_CONFIG, k) ? ESQUEMA_CONFIG[k] : null;
    if (!e) return error(400, `campo desconocido: ${String(k).slice(0, 30)}`);
    if (!Number.isInteger(v) || v < e.min || v > e.max) return error(400, `${k} debe ser un entero entre ${e.min} y ${e.max}`);
  }
  const r = await cargarRegistro(modulo);
  if (!r.ultima_ms) return error(404, 'ese módulo todavía no ha reportado');
  const c = control(r);
  const cambios = Object.entries(valores).filter(([k, v]) => c.config[k] !== v);
  if (!cambios.length) return { ok: true, config: c.config, sin_cambios: true };
  for (const [k, v] of cambios) c.config[k] = v;
  c.config.version += 1;
  c.aplicada_version = null;
  eventoRegistro(r, 'config', `v${c.config.version} por ${quien}: ${cambios.map(([k, v]) => `${k}=${v}`).join(', ')}`, ahora);
  await guardarRegistro(r, true, ahora);
  return { ok: true, config: c.config };
}

/** Pone un comando en la cola del módulo. Lista cerrada, parámetro validado, tope por minuto y de pendientes. */
export async function pedirComando(modulo, { tipo, param } = {}, { quien = 'panel', ahora = Date.now() } = {}) {
  if (!ID_MODULO.test(modulo)) return error(400, 'módulo inválido');
  const def = typeof tipo === 'string' && Object.hasOwn(COMANDOS, tipo) ? COMANDOS[tipo] : null;
  if (!def) return error(400, 'comando desconocido');
  if (def.param) { if (!def.param.includes(param)) return error(400, `${tipo}: parámetro inválido`); }
  else if (param != null && param !== '') return error(400, `${tipo} no lleva parámetro`);
  const r = await cargarRegistro(modulo);
  if (!r.ultima_ms) return error(404, 'ese módulo todavía no ha reportado');
  const c = control(r);
  vencer(c, ahora);
  if (c.comandos.filter((x) => ahora - x.creado_ms < 60_000).length >= MAX_POR_MINUTO) return error(429, 'demasiados comandos en un minuto');
  if (c.comandos.filter((x) => x.estado === 'pendiente' || x.estado === 'entregado').length >= MAX_PENDIENTES) return error(429, 'ya hay comandos sin terminar');
  const cmd = { id: crypto.randomBytes(4).toString('hex'), tipo, param: def.param ? param : null, creado_ms: ahora, estado: 'pendiente', quien };
  c.comandos.push(cmd);
  if (c.comandos.length > MAX_HISTORIAL) c.comandos.splice(0, c.comandos.length - MAX_HISTORIAL);
  eventoRegistro(r, 'comando', `${tipo}${cmd.param ? ' ' + cmd.param : ''} pedido por ${quien} (${cmd.id})`, ahora);
  await guardarRegistro(r, true, ahora);
  return { ok: true, comando: cmd };
}

/** Los pendientes que no se entregaron a tiempo vencen; los entregados sin resultado quedan «sin_resultado». */
function vencer(c, ahora) {
  for (const x of c.comandos) {
    if (x.estado === 'pendiente' && ahora - x.creado_ms > VIDA_COMANDO_MS) x.estado = 'vencido';
    else if (x.estado === 'entregado' && ahora - x.entregado_ms > VIDA_COMANDO_MS) x.estado = 'sin_resultado';
  }
}

/**
 * Se llama con cada telemetría. Lee lo que el módulo confirma (`config_version`, `resultados`) y devuelve lo que se le contesta:
 * { config? , comandos? }. La configuración solo viaja si el módulo no tiene la última versión.
 */
export async function respuestaControl(modulo, cuerpo = {}, ahora = Date.now()) {
  const r = await cargarRegistro(modulo);
  const c = control(r);
  let cambio = false;
  const antes = c.aplicada_version;
  const cv = Number.isInteger(cuerpo.config_version) ? cuerpo.config_version : null;
  if (cv != null && cv === c.config.version && c.aplicada_version !== cv) { c.aplicada_version = cv; cambio = true; }
  if (cv != null && c.aplicada_version === cv && antes !== cv) eventoRegistro(r, 'config', `v${cv} aplicada por el módulo`, ahora);
  for (const x of [].concat(cuerpo.resultados || []).slice(0, 4)) {
    const cmd = c.comandos.find((y) => y.id === String(x?.id) && y.estado === 'entregado');
    if (!cmd) continue;
    cmd.estado = x.ok === true ? 'ok' : 'fallo';
    cmd.motivo = x.ok === true ? null : String(x.motivo ?? '').replace(/[^\w .,:()-]/g, '').slice(0, 40) || null;
    cmd.resultado_ms = ahora;
    eventoRegistro(r, 'comando', `${cmd.tipo}${cmd.param ? ' ' + cmd.param : ''} (${cmd.id}): ${cmd.estado}${cmd.motivo ? ' · ' + cmd.motivo : ''}`, ahora);
    cambio = true;
  }
  vencer(c, ahora);
  const salida = {};
  if (c.config.version > 0 && cv !== c.config.version) salida.config = c.config;
  const entregar = c.comandos.filter((x) => x.estado === 'pendiente').slice(0, MAX_POR_RESPUESTA);
  for (const x of entregar) { x.estado = 'entregado'; x.entregado_ms = ahora; cambio = true; }
  if (entregar.length) salida.comandos = entregar.map(({ id, tipo, param }) => ({ id, tipo, ...(param ? { param } : {}) }));
  const ota = otaEnRegistro(r, cuerpo, ahora);          // orden de actualizar el firmware (ota.mjs), con el mismo registro
  if (ota.cambio) cambio = true;
  Object.assign(salida, ota.salida);
  if (cambio) await guardarRegistro(r, true, ahora);
  return salida;
}
