// Eventos del módulo (firmware/PROTOCOLO.md v1, traducidos por el puente del PC) o del módulo directo por wifi con su token.
// Devuelve los mensajes PC → ESP32 que el puente debe escribir en la serie (una línea JSON cada uno).
import { resolverTarjeta } from './pasarela.mjs';
import { whatsappSalio } from './agente.mjs';
import { entrar } from './cerebro.mjs';
import { publicarEvento, quienDe } from './eventos.mjs';
import { whatsappEnviar } from './herramientas/whatsapp.mjs';
import { enSegundoPlano } from './segundo-plano.mjs';
import { log } from './bitacora.mjs';
import { registrarIntento } from './intentos.mjs';
import { leerSeguro, escribirSeguro, almacen } from './almacen.mjs';
import { registrarMuestra, registrarError } from './firmware/telemetria.mjs';
import { ID_MODULO } from './firmware/modulos.mjs';

const TURNO_MS = 30 * 60 * 1000; // 30 min sin uso (personas.json, turnos_ejemplo)
const turnos = new Map();         // modulo → { ctx, abierto, ultimo }
const modulos = new Map();        // modulo → último hola/estado

/** Panel «Reiniciar datos»: cierra los turnos en memoria (las tarjetas hay que volver a pasarlas). */
export function reiniciarTurnos() { turnos.clear(); }

export const estadoModulos = () => ({
  modulos: Object.fromEntries(modulos),
  turnos: Object.fromEntries([...turnos].map(([m, t]) => [m, { nombre: t.ctx.nombre, cargo: t.ctx.cargo_nombre, obra: t.ctx.obra_nombre, desde: new Date(t.abierto).toISOString() }])),
});

/**
 * Hook pendiente: audio PCM 16 bits / 16 kHz mono (bloques 0xA1) → texto.
 * Hoy el puente transcribe y manda `{"tipo":"consulta","texto":"..."}`. Cuando se conecte un STT, va aquí.
 * @returns {Promise<string|null>}
 */
export async function transcribir(_audioPcm) { return null; }

// El turno también queda en el almacén (archivo en el PC, Blob privado en la nube) para que el módulo que habla directo por
// wifi lo encuentre aunque la tarjeta y el audio caigan en instancias distintas. Se guarda SOLO el UID (ficticio, del alias)
// y las horas; el cargo se vuelve a resolver con la pasarela (si la tarjeta se revocó, el turno muere).
const claveTurno = (m) => (ID_MODULO.test(m) ? `modulo/turnos/${m.toLowerCase()}.json` : null);

export async function turnoVigente(modulo) {
  let t = turnos.get(modulo);
  const k = claveTurno(modulo);
  if (!t && k) {
    const g = await leerSeguro(k);
    if (g?.uid) {
      const r = resolverTarjeta(g.uid);
      if (r.ok) { t = { ctx: r.ctx, uid: g.uid, abierto: g.abierto, ultimo: g.ultimo }; turnos.set(modulo, t); }
      else { await almacen.borrar(k).catch(() => {}); return null; }
    }
  }
  if (!t) return null;
  if (Date.now() - t.ultimo > TURNO_MS) { turnos.delete(modulo); if (k) await almacen.borrar(k).catch(() => {}); log('info', `Turno de ${modulo} vencido por inactividad`); return null; }
  t.ultimo = Date.now();
  if (k) await escribirSeguro(k, { uid: t.uid, abierto: t.abierto, ultimo: t.ultimo }, { ttlDias: 1 });
  return t;
}

/**
 * Quién tiene turno abierto ahora (organigrama «en verde»), SIN renovar el turno. Lee el almacén (la verdad entre
 * instancias de la nube). → [{ modulo, nombre, cargo }] · Sin hora, teléfono, correo ni UID.
 */
export async function turnosActivos(listaModulos) {
  const unicos = [...new Set(listaModulos.map((m) => String(m).toUpperCase()).filter((m) => ID_MODULO.test(m)))];
  const filas = await Promise.all(unicos.map(async (m) => {
    const g = await leerSeguro(claveTurno(m));
    if (!g?.uid || Date.now() - (g.ultimo || 0) > TURNO_MS) return null;
    const r = resolverTarjeta(g.uid);
    return r.ok ? { modulo: m, nombre: r.ctx.nombre, cargo: r.ctx.cargo_nombre } : null; // sin hora: no es registro de asistencia
  }));
  return filas.filter(Boolean);
}

const conPlazo = (p, ms, alVencer) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(alVencer), ms))]);
/** Lo que sale en la respuesta HTTP: sin teléfonos, sin el texto completo de los WhatsApp ni la voz original (reglas 5 y 14). */
export const resultadoPublico = (r) => {
  if (!r || typeof r !== 'object') return r;
  const { voz_original: _v, ...resto } = r;
  return { ...resto, acciones: (r.acciones || []).map((a) => (a && typeof a === 'object' ? { herramienta: a.herramienta || null, ok: a.ok ?? null, modo: a.modo || null, error: a.error || null, conector: a.conector || null } : a)) };
};
/** Regla 13: «si el modelo pasa de 4 s: Lo busco y te llega al WhatsApp». */
export const PLAZO_AGENTE_MS = 4000;
/** La voz ya dijo «te llega al WhatsApp»: si la respuesta tardía no mandó nada, se manda ahora. */
export async function entregarTarde(ctx, tarde) {
  if (!tarde || whatsappSalio(tarde.acciones) || !ctx?.telefono) return;
  const texto = tarde.voz_original || tarde.voz;
  if (!texto) return;
  await whatsappEnviar({ para: ctx.telefono, texto: `Alertín · ${ctx.obra_nombre || ''}: ${texto}`.slice(0, 1500) });
}

export async function eventoModulo(ev = {}) {
  const modulo = String(ev.modulo || 'PANEL').slice(0, 40);
  switch (ev.tipo) {
    case 'hola':
    case 'estado':
      modulos.set(modulo, { ...ev, visto: new Date().toISOString() });
      // Telemetría para /firmware (HOLA y ESTADO del protocolo v1, traducidos por el puente).
      if (ID_MODULO.test(modulo)) await registrarMuestra(modulo, ev, { fuente: ev.fuente === 'wifi' ? 'wifi' : 'puente' }).catch(() => null);
      if (ev.tipo === 'hola') log('info', `Módulo ${modulo} conectado (v${ev.version || '?'}, batería ${ev.bateria_mv || '?'} mV)`, { modulo });
      return { mensajes: ev.tipo === 'hola' ? [{ tipo: 'led', color: 'azul', modo: 'parpadeo' }] : [] };
    case 'error':
      log('error', `Módulo ${modulo}: falla en ${ev.pieza}: ${ev.detalle || ''}`, { modulo });
      if (ID_MODULO.test(modulo)) await registrarError(modulo, ev).catch(() => null);
      return { mensajes: [] };
    case 'tarjeta': {
      const r = resolverTarjeta(ev.uid);
      if (!r.ok) {
        turnos.delete(modulo);
        if (claveTurno(modulo)) await almacen.borrar(claveTurno(modulo)).catch(() => {});
        log('aviso', `Tarjeta ${ev.uid || '(vacía)'} rechazada: ${r.motivo}`, { modulo, turno: false });
        registrarIntento({ tipo: 'tarjeta_rechazada', motivo: r.motivo, canal: 'radio', modulo });
        return { mensajes: [{ tipo: 'rol', cargo: null, nombre: null, permitido: false }, { tipo: 'led', color: 'naranjo', modo: 'parpadeo' }], voz: r.texto };
      }
      const ahora = Date.now();
      turnos.set(modulo, { ctx: r.ctx, uid: r.ctx.uid, abierto: ahora, ultimo: ahora });
      if (claveTurno(modulo)) await escribirSeguro(claveTurno(modulo), { uid: r.ctx.uid, abierto: ahora, ultimo: ahora }, { ttlDias: 1 });
      // Evento para la app (CONTRATO-EVENTOS, pedido de T3): tarjeta válida → verde en el organigrama. Nunca bloquea.
      await publicarEvento({ tipo: 'tarjeta', canal: modulo === 'PANEL' ? 'panel' : 'radio', obra: r.ctx.obra_id, quien: quienDe(r.ctx, modulo), titulo: `${r.ctx.cargo_nombre} pasó su tarjeta`, estado: 'ok' });
      log('ok', `🪪 ${r.ctx.nombre} · ${r.ctx.cargo_nombre} · ${r.ctx.obra_nombre} (módulo ${modulo})`, { modulo, cargo: r.ctx.cargo, cargo_nombre: r.ctx.cargo_nombre, obra: r.ctx.obra_nombre, persona: r.ctx.nombre, turno: true });
      return { mensajes: [{ tipo: 'rol', cargo: r.ctx.cargo_nombre, nombre: r.ctx.nombre, permitido: true }, { tipo: 'led', color: 'azul', modo: 'fijo' }], ctx: { nombre: r.ctx.nombre, cargo: r.ctx.cargo_nombre, obra: r.ctx.obra_nombre } };
    }
    case 'boton':
      if (ev.estado === 'apretado') { log('info', `Botón ${ev.boton} apretado (${modulo})`, { modulo }); return { mensajes: [{ tipo: 'acuse' }] }; }
      return { mensajes: [] };
    case 'audio_fin': {
      const texto = await transcribir(ev.audio);
      if (!texto) return { mensajes: [{ tipo: 'acuse' }], voz: 'Todavía no transcribo audio. Usa el panel de demo.', pendiente: 'transcribir(audio)' };
      return eventoModulo({ ...ev, tipo: 'consulta', texto });
    }
    case 'consulta': {
      const texto = String(ev.texto || '').slice(0, 500).trim();
      const t = await turnoVigente(modulo);
      if (!t) return { mensajes: [{ tipo: 'rol', cargo: null, nombre: null, permitido: false }], voz: 'Pasa tu tarjeta primero.' };
      if (!texto) return { mensajes: [{ tipo: 'acuse' }], voz: 'No te escuché. Repite corto.' };
      log('info', `🎙️ ${t.ctx.cargo_nombre} (${ev.boton || 'consulta'}): «${texto}»`, { modulo });
      // Regla 13: nunca silencio. Si el agente pasa de 4 s, se avisa y la respuesta llega igual por WhatsApp.
      const enCurso = { voz: 'Lo busco y te llega al WhatsApp.', decision: 'en_curso' };
      const pr = entrar({ canal: modulo === 'PANEL' ? 'panel' : 'radio', ctx: t.ctx, texto, modulo });
      const r = await conPlazo(pr, PLAZO_AGENTE_MS, enCurso);
      if (r === enCurso) enSegundoPlano(pr.then((tarde) => entregarTarde(t.ctx, tarde)));
      return { mensajes: [{ tipo: 'acuse' }], voz: r.voz, resultado: resultadoPublico(r) };
    }
    default:
      return { error: `tipo desconocido: ${ev.tipo}` };
  }
}
