// Telemetría de los módulos de cintura y versiones de firmware.
// Entra por dos caminos que terminan en el mismo registro:
//   · POST /modulo/telemetria (la ESP directo por wifi, JSON, token por módulo) → fuente «wifi»
//   · POST /modulo/evento con `hola`, `estado` o `error` (el puente del PC traduce las tramas HOLA/ESTADO/ERROR de
//     firmware/PROTOCOLO.md v1) → fuente «puente»
// Se guarda un historial ACOTADO por módulo (120 muestras, 30 latencias, 50 eventos) en memoria y en el almacén (archivo
// en el PC, Blob privado en la nube), escrito como máximo cada 15 s o al ocurrir un evento. Sin audio ni datos de personas.
// En línea = última señal hace ≤ 15 s (mismo umbral que la plataforma). Una muestra que llega después de > 15 s de
// silencio registra una desconexión con su duración; si el uptime baja, un reinicio.
import { almacen, leerSeguro, escribirSeguro } from '../almacen.mjs';
import { log } from '../bitacora.mjs';
import { ID_MODULO } from './modulos.mjs';

export const UMBRAL_SIN_SENAL_MS = 15_000;
export const MAX_MUESTRAS = 180, MAX_LATENCIAS = 30, MAX_EVENTOS = 50, MAX_CONSULTAS = 10;
const ESCRIBIR_CADA_MS = 15_000;
// firmware/PROTOCOLO.md: `maquina` y `pieza` (los números de la trama → nombre).
export const MAQUINA = { 0: 'arranque', 1: 'reposo', 2: 'con tarjeta', 3: 'captando', 4: 'esperando respuesta', 5: 'hablando', 6: 'error' };
// firmware/PROTOCOLO.md: patrones del LED (mismo orden que la trama LED).
export const PATRONES_LED = ['apagado', 'fijo', 'parpadeo_lento', 'parpadeo_rapido', 'doble_destello'];
export const PIEZAS = { 1: 'nfc', 2: 'mic', 3: 'dac', 4: 'wifi', 5: 'sd', 6: 'enlace', 7: 'bateria' };

const mem = new Map();          // modulo → registro
const escrito = new Map();      // modulo → última escritura al almacén (ms)
const clave = (m) => `firmware/modulos/${m.toLowerCase()}.json`;
const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? Math.round(v) : null);
const texto = (v, n) => (v == null ? null : String(v).replace(/[\u0000-\u001f<>]+/g, ' ').trim().slice(0, n) || null);
export const versionValida = (v) => /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(v || ''));

/** Mapa chico de números (latencias o contadores): ≤ 8 claves [a-z0-9_]{1,24}, valores enteros 0…10^7. */
function mapaNumeros(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const out = {};
  for (const [k, v] of Object.entries(o).slice(0, 8)) {
    if (!/^[a-z0-9_]{1,24}$/.test(k)) continue;
    const n = num(v, 0, 1e7);
    if (n != null) out[k] = n;
  }
  return Object.keys(out).length ? out : null;
}

/** Normaliza una muestra (JSON de la ESP o evento del puente). Nada fuera de esta lista se guarda. */
export function normalizarMuestra(b = {}) {
  const maquina = typeof b.maquina === 'number' ? MAQUINA[b.maquina] || null : texto(b.maquina, 24);
  const version = versionValida(b.version_firmware) ? b.version_firmware : versionValida(b.version) ? b.version : null;
  const errores = [].concat(b.errores || []).slice(0, 5).map((e) => ({
    pieza: typeof e?.pieza === 'number' ? PIEZAS[e.pieza] || String(e.pieza) : texto(e?.pieza, 12), codigo: num(e?.codigo, 0, 255), detalle: texto(e?.detalle, 80),
  })).filter((e) => e.pieza);
  // Opcionales del monitor (sin dato = null; nunca se inventan).
  const boton = b.boton === true || b.boton === 1 || /^(on|apretado|1)$/i.test(String(b.boton ?? '')) ? 1
    : b.boton === false || b.boton === 0 || /^(off|suelto|0)$/i.test(String(b.boton ?? '')) ? 0 : null;
  const led = typeof b.led === 'number' ? PATRONES_LED[b.led] || null : PATRONES_LED.includes(String(b.led)) ? String(b.led) : null;
  return {
    mic_nivel: num(b.mic_nivel, 0, 100), boton, led, led_color: led ? texto(b.led_color, 12) : null,
    version, proto: num(b.proto, 0, 255), uptime_s: num(b.uptime_s, 0, 1e9), heap: num(b.heap, 0, 1e9),
    wifi_rssi: num(b.wifi_rssi, -127, 0), maquina, bateria_mv: num(b.bateria_mv, 0, 10000),
    rtt_ms: num(b.rtt_ms, 0, 60000), seq: num(b.seq, 0, 1e9),
    latencias: mapaNumeros(b.latencias), contadores: mapaNumeros(b.contadores), errores,
  };
}

async function cargar(modulo) {
  if (mem.has(modulo)) return mem.get(modulo);
  const r = (await leerSeguro(clave(modulo))) || { modulo, primera: new Date().toISOString(), muestras: [], latencias: [], eventos: [], desconexiones: 0 };
  mem.set(modulo, r);
  return r;
}

function evento(r, tipo, detalle, ahora) {
  r.eventos.push({ t: new Date(ahora).toISOString(), tipo, detalle: texto(detalle, 140) });
  if (r.eventos.length > MAX_EVENTOS) r.eventos.splice(0, r.eventos.length - MAX_EVENTOS);
}

async function guardar(r, forzar, ahora) {
  if (!forzar && ahora - (escrito.get(r.modulo) || 0) < ESCRIBIR_CADA_MS) return;
  escrito.set(r.modulo, ahora);
  await escribirSeguro(clave(r.modulo), r, { ttlDias: 30 });
}

/**
 * Registra una señal del módulo. fuente: 'wifi' | 'puente'. → { registro, desconexion_ms|null }
 */
export async function registrarMuestra(modulo, cuerpo, { fuente = 'wifi', ahora = Date.now() } = {}) {
  if (!ID_MODULO.test(modulo)) throw Object.assign(new Error('módulo inválido'), { status: 400 });
  const r = await cargar(modulo);
  const m = normalizarMuestra(cuerpo);
  let forzar = false, desconexion = null;
  if (r.ultima_ms && ahora - r.ultima_ms > UMBRAL_SIN_SENAL_MS) {
    desconexion = ahora - r.ultima_ms;
    r.desconexiones = (r.desconexiones || 0) + 1;
    evento(r, 'desconexion', `sin señal ${Math.round(desconexion / 1000)} s (desde ${new Date(r.ultima_ms).toISOString().slice(11, 19)} UTC)`, ahora);
    log('aviso', `Módulo ${modulo}: volvió después de ${Math.round(desconexion / 1000)} s sin señal`, { servicio: 'firmware', modulo });
    forzar = true;
  }
  if (m.uptime_s != null && r.uptime_s != null && m.uptime_s + 5 < r.uptime_s) { evento(r, 'reinicio', `uptime ${r.uptime_s} s → ${m.uptime_s} s`, ahora); forzar = true; }
  if (m.version && r.version && m.version !== r.version) { evento(r, 'version', `${r.version} → ${m.version}`, ahora); forzar = true; }
  for (const e of m.errores) { evento(r, 'error', `${e.pieza}${e.codigo != null ? ` #${e.codigo}` : ''}${e.detalle ? `: ${e.detalle}` : ''}`, ahora); forzar = true; }
  if (m.contadores && r.contadores) {
    for (const [k, v] of Object.entries(m.contadores)) if (r.contadores[k] != null && v > r.contadores[k]) evento(r, 'contador', `${k} ${r.contadores[k]} → ${v}`, ahora);
  }
  for (const k of ['version', 'proto', 'uptime_s', 'heap', 'wifi_rssi', 'maquina', 'bateria_mv', 'mic_nivel', 'boton', 'led', 'led_color']) if (m[k] != null) r[k] = m[k];
  // La versión se registra sola: la primera vez que un módulo reporta una versión que no está en el historial.
  if (m.version && fuente !== 'simulado') await versionVista(m.version, modulo, ahora);
  if (m.latencias) r.latencias_esp = { ...(r.latencias_esp || {}), ...m.latencias };
  if (m.contadores) r.contadores = { ...(r.contadores || {}), ...m.contadores };
  r.ultima_ms = ahora; r.ultima = new Date(ahora).toISOString(); r.fuente = fuente; r.lecturas = (r.lecturas || 0) + 1;
  r.muestras.push({ t: r.ultima, rssi: m.wifi_rssi, heap: m.heap, rtt_ms: m.rtt_ms, uptime_s: m.uptime_s, maquina: m.maquina,
    mic: m.mic_nivel, boton: m.boton, led: m.led, tarjeta_ms: m.latencias?.tarjeta_cargo_ms ?? null });
  if (r.muestras.length > MAX_MUESTRAS) r.muestras.splice(0, r.muestras.length - MAX_MUESTRAS);
  await guardar(r, forzar || r.muestras.length === 1, ahora);
  return { registro: r, desconexion_ms: desconexion };
}

/** Error suelto (evento `error` del puente). */
export async function registrarError(modulo, { pieza, codigo, detalle } = {}, op = {}) {
  return registrarMuestra(modulo, { errores: [{ pieza, codigo, detalle }] }, { fuente: 'puente', ...op });
}

/** Latencias de una consulta por voz medidas en el servidor (ms). */
export async function registrarLatencia(modulo, l, ahora = Date.now()) {
  if (!ID_MODULO.test(modulo)) return;
  const r = await cargar(modulo);
  const fila = { t: new Date(ahora).toISOString() };
  for (const k of ['stt', 'agente', 'tts', 'total', 'tarjeta']) { const n = num(l[k], 0, 600000); if (n != null) fila[k] = n; }
  r.latencias.push(fila);
  if (r.latencias.length > MAX_LATENCIAS) r.latencias.splice(0, r.latencias.length - MAX_LATENCIAS);
  if (l.evento) evento(r, l.evento, l.detalle, ahora);
  await guardar(r, true, ahora);
}

// ───────── Versiones ─────────
const CLAVE_VERSIONES = 'firmware/versiones.json';
export const compararVersion = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };

export async function listarVersiones() {
  const v = await leerSeguro(CLAVE_VERSIONES, { lista: [] });
  return (v.lista || []).slice().sort((a, b) => compararVersion(b.version, a.version));
}

/** Agrega una versión al historial la primera vez que algún módulo la reporta (sin binarios ni OTA). */
export async function versionVista(version, modulo, ahora = Date.now()) {
  if (!versionValida(version)) return false;
  const actual = await leerSeguro(CLAVE_VERSIONES, { lista: [] });
  const lista = actual.lista || [];
  if (lista.some((x) => x.version === version)) return false;
  lista.push({ version, modulo, fecha: new Date(ahora).toISOString() });
  await escribirSeguro(CLAVE_VERSIONES, { lista: lista.slice(-100) });
  log('ok', `Firmware: versión ${version} vista por primera vez en ${modulo}`, { servicio: 'firmware' });
  return true;
}

/** Consultas por voz recientes (texto oído, respuesta, tiempos e ids de audio de laboratorio). Máx. 10 por módulo. */
export async function registrarConsulta(modulo, c, ahora = Date.now()) {
  if (!ID_MODULO.test(modulo)) return;
  const r = await cargar(modulo);
  r.consultas = [...(r.consultas || []), { t: new Date(ahora).toISOString(), ...c }].slice(-MAX_CONSULTAS);
  await guardar(r, true, ahora);
}

/** al_dia | atrasado | adelantado (más nueva que la última registrada) | no_registrada | desconocida (el módulo no la dijo) */
export function estadoVersion(reportada, ultima) {
  if (!reportada) return 'desconocida';
  if (!ultima) return 'no_registrada';
  const c = compararVersion(reportada, ultima);
  return c === 0 ? 'al_dia' : c < 0 ? 'atrasado' : 'adelantado';
}

/** Lo que muestra /firmware: módulos (memoria + almacén), versiones y estado en línea. */
export async function resumen(ahora = Date.now()) {
  const versiones = await listarVersiones();
  const ultima = versiones[0]?.version || null;
  const ids = new Set(mem.keys());
  for (const x of await almacen.listar('firmware/modulos/').catch(() => [])) {
    const m = x.clave.match(/^firmware\/modulos\/([a-z0-9-]{1,20})\.json$/);
    if (m) ids.add(m[1].toUpperCase());
  }
  const modulos = [];
  for (const id of [...ids].sort()) {
    // En la nube otra instancia pudo escribir algo más nuevo: gana el registro con la señal más reciente.
    const deAlmacen = await leerSeguro(clave(id));
    const enMem = mem.get(id);
    const r = !enMem ? deAlmacen : !deAlmacen ? enMem : (deAlmacen.ultima_ms || 0) > (enMem.ultima_ms || 0) ? deAlmacen : enMem;
    if (!r) continue;
    const silencio = r.ultima_ms ? ahora - r.ultima_ms : null;
    modulos.push({ ...r, en_linea: silencio != null && silencio <= UMBRAL_SIN_SENAL_MS, silencio_ms: silencio, estado_version: estadoVersion(r.version, ultima) });
  }
  return { ahora: new Date(ahora).toISOString(), umbral_sin_senal_ms: UMBRAL_SIN_SENAL_MS, ultima_version: ultima, versiones, modulos };
}

/** Cada cuánto se le pide al módulo que mande telemetría (se devuelve en `intervalo_s`). 1, 2 o 5 s. */
export const INTERVALOS_S = [1, 2, 5];
export async function fijarIntervalo(modulo, seg) {
  if (!ID_MODULO.test(modulo) || !INTERVALOS_S.includes(seg)) return false;
  const r = await cargar(modulo);
  r.intervalo_s = seg;
  await guardar(r, true, Date.now());
  return true;
}
export const intervaloDe = async (modulo) => (await cargar(modulo)).intervalo_s || 5;

// Para control.mjs (configuración y comandos viven en el mismo registro por módulo).
export { cargar as cargarRegistro, guardar as guardarRegistro, evento as eventoRegistro };

export const _olvidarTelemetria = () => { mem.clear(); escrito.clear(); };
