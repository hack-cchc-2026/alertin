// Actualización remota (OTA) del firmware del módulo. Contrato: docs/arquitectura/FIRMWARE-SERVIDOR.md (sección OTA).
//
// Quién hace qué:
//   · firmware/herramientas/firmar_ota.py (en el PC de quien publica) firma el binario con la clave PRIVADA, que nunca llega aquí.
//   · Este servidor solo guarda binarios cuya firma verifica con OTA_CLAVE_PUBLICA (la pública, que no es secreta) y los entrega a UN módulo
//     cuando una persona aprobó el despliegue en el panel (regla 7: Alertín propone, una persona decide).
//   · La placa vuelve a verificar la firma, el hash y la versión antes de instalar: este archivo no es la única defensa.
//
// Reglas que cumple:
//   · Denegación por defecto: un módulo solo puede bajar la versión que se le aprobó, y mientras el despliegue esté vivo.
//   · Un despliegue a la vez por módulo. Se entrega la orden en la respuesta a la telemetría hasta que el módulo informa el resultado.
//   · Nada de secretos: la clave privada no existe aquí; el binario y su manifiesto no son secretos.
//   · Todo queda en los eventos del módulo (quién aprobó, cuándo, resultado): la bitácora es de la obra (regla 15).
import crypto from 'node:crypto';
import { almacen } from '../almacen.mjs';
import { ID_MODULO } from './modulos.mjs';
import { eventoRegistro } from './telemetria.mjs';

export const PLACA = 'alertin-modulo-cintura-esp32';
export const PREFIJO_FIRMA = 'alertin-ota-v1';
export const TAM_MAX = 0x1E0000, TAM_MIN = 64 * 1024;          // el slot de la placa (min_spiffs.csv)
export const VIDA_DESPLIEGUE_MS = 15 * 60_000;                  // sin resultado en 15 min: «sin_resultado» y se deja de mandar la orden
export const MAX_HISTORIAL = 10;
const RUTA = 'modulo/ota/';
const ESTADOS_VIVOS = ['pendiente', 'entregada'];
const VERSION_RE = /^(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})$/;
const SPKI_P256 = Buffer.from('3059301306072a8648ce3d020106082a8648ce3d030107034200', 'hex');   // prefijo DER de una clave pública P-256 sin comprimir

const error = (status, mensaje) => ({ ok: false, status, error: mensaje });

export const versionValida = (v) => { const m = typeof v === 'string' ? VERSION_RE.exec(v) : null; return Boolean(m) && m.slice(1).every((x) => Number(x) <= 255); };
/** Compara «a.b.c» numéricamente (0.1.9 < 0.1.10). */
export function compararVersiones(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

/** El texto exacto que firma la herramienta del PC y verifica la placa (lib/ota/ota_politica.h). */
export const mensajeFirmado = (version, tam, sha256) => `${PREFIJO_FIRMA}\n${PLACA}\n${version}\n${tam}\n${sha256}`;

/** La clave pública de firma (130 hex, punto sin comprimir). Sin ella el servidor no acepta binarios. */
export function clavePublica() {
  const h = String(process.env.OTA_CLAVE_PUBLICA || '').trim();
  return /^04[0-9a-fA-F]{128}$/.test(h) ? h.toLowerCase() : null;
}

/** ¿La firma del manifiesto es de la clave pública? ECDSA P-256 / SHA-256, firma cruda r||s. */
export function firmaValida(publicaHex, m) {
  try {
    const key = crypto.createPublicKey({ key: Buffer.concat([SPKI_P256, Buffer.from(publicaHex, 'hex')]), format: 'der', type: 'spki' });
    return crypto.verify('sha256', Buffer.from(mensajeFirmado(m.version, m.tam, m.sha256)), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(m.firma, 'hex'));
  } catch { return false; }
}

/** Manifiesto estricto: los 5 campos con su forma exacta. Devuelve {ok, manifiesto} o {ok:false, error}. */
export function leerManifiesto(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return error(400, 'el manifiesto debe ser un objeto JSON');
  const { placa, version, tam, sha256, firma } = x;
  if (placa !== PLACA) return error(400, 'el manifiesto es de otra placa');
  if (!versionValida(version)) return error(400, 'versión inválida (MAYOR.MENOR.PARCHE, cada una de 0 a 255)');
  if (!Number.isInteger(tam) || tam < TAM_MIN || tam > TAM_MAX) return error(400, `tamaño fuera de rango (${TAM_MIN} a ${TAM_MAX} bytes)`);
  if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) return error(400, 'sha256 inválido (64 hex en minúscula)');
  if (typeof firma !== 'string' || !/^[0-9a-f]{128}$/.test(firma)) return error(400, 'firma inválida (128 hex en minúscula)');
  return { ok: true, manifiesto: { placa, version, tam, sha256, firma } };
}

/** Guarda una versión firmada. Verifica TODO: manifiesto, firma con la clave pública, tamaño, hash y que parezca una imagen de ESP32. */
export async function subirVersion(manifiestoCrudo, binario, { quien = 'panel', ahora = Date.now() } = {}) {
  const pub = clavePublica();
  if (!pub) return error(503, 'falta OTA_CLAVE_PUBLICA en el servidor (la clave pública que imprime firmar_ota.py generar-clave)');
  const l = leerManifiesto(manifiestoCrudo);
  if (!l.ok) return l;
  const m = l.manifiesto;
  if (!Buffer.isBuffer(binario) || binario.length !== m.tam) return error(400, 'el tamaño del binario no coincide con el manifiesto');
  if (crypto.createHash('sha256').update(binario).digest('hex') !== m.sha256) return error(400, 'el hash del binario no coincide con el manifiesto');
  if (binario[0] !== 0xe9) return error(400, 'no parece una imagen de ESP32 (el primer byte debe ser 0xE9)');
  if (!firmaValida(pub, m)) return error(400, 'la firma no corresponde a la clave pública del servidor');
  const previo = await almacen.leer(`${RUTA}${m.version}.json`);
  if (previo) {
    if (previo.sha256 === m.sha256) return { ok: true, version: m.version, ya_estaba: true };
    return error(409, `la versión ${m.version} ya existe con otro contenido: firma una versión nueva`);
  }
  await almacen.escribirBinario(`${RUTA}${m.version}.bin`, binario);       // primero el binario: el manifiesto es lo que la hace visible
  await almacen.escribir(`${RUTA}${m.version}.json`, { ...m, subida: new Date(ahora).toISOString(), quien });
  return { ok: true, version: m.version };
}

export async function listarVersiones() {
  const claves = (await almacen.listar(RUTA)).map((x) => x.clave).filter((k) => /\/[0-9.]+\.json$/.test(k));
  const out = [];
  for (const k of claves) { const m = await almacen.leer(k); if (m && versionValida(m.version)) out.push({ version: m.version, tam: m.tam, sha256: m.sha256, subida: m.subida || null, quien: m.quien || null }); }
  return out.sort((a, b) => compararVersiones(b.version, a.version));
}

const guardarHistorial = (r, o) => { (r.ota_historial ||= []).push({ id: o.id, version: o.version, estado: o.estado, motivo: o.motivo || null, creado_ms: o.creado_ms }); r.ota_historial = r.ota_historial.slice(-MAX_HISTORIAL); };

/** Aprueba el despliegue de una versión ya subida a UN módulo. Exige `confirmo === true`: una persona lo decidió. */
export async function desplegar(r, version, { quien = 'panel', confirmo = false, ahora = Date.now() } = {}) {
  if (confirmo !== true) return error(400, 'falta la aprobación explícita (confirmo: true): una persona decide la actualización');
  if (!r?.modulo || !ID_MODULO.test(r.modulo)) return error(400, 'módulo inválido');
  if (!versionValida(version)) return error(400, 'versión inválida');
  if (!r.ultima_ms) return error(404, 'ese módulo todavía no ha reportado');
  const m = await almacen.leer(`${RUTA}${version}.json`);
  if (!m) return error(404, `la versión ${version} no está subida`);
  if (r.version && versionValida(r.version) && compararVersiones(version, r.version) <= 0) return error(400, `la versión ${version} no sube la que corre (${r.version}): para volver atrás, firma una versión nueva`);
  if (r.ota && ESTADOS_VIVOS.includes(r.ota.estado) && ahora - r.ota.creado_ms <= VIDA_DESPLIEGUE_MS) return error(409, 'ese módulo ya tiene una actualización en curso');
  if (r.ota) guardarHistorial(r, r.ota);
  r.ota = { id: crypto.randomBytes(8).toString('hex'), version, tam: m.tam, sha256: m.sha256, firma: m.firma, estado: 'pendiente', creado_ms: ahora, quien, motivo: null };
  eventoRegistro(r, 'ota', `v${version} aprobada por ${quien} (${r.ota.id}), hoy corre ${r.version || '?'}`, ahora);
  return { ok: true, ota: resumenDe(r.ota) };
}

/** Cancela un despliegue vivo (si la placa ya está descargando, termina igual; el resultado se ignora). */
export function cancelar(r, { quien = 'panel', ahora = Date.now() } = {}) {
  if (!r?.ota || !ESTADOS_VIVOS.includes(r.ota.estado)) return error(409, 'no hay una actualización en curso para cancelar');
  r.ota.estado = 'cancelado';
  eventoRegistro(r, 'ota', `v${r.ota.version} (${r.ota.id}) cancelada por ${quien}`, ahora);
  return { ok: true };
}

export const resumenDe = (o) => (o ? { id: o.id, version: o.version, estado: o.estado, motivo: o.motivo || null, creado_ms: o.creado_ms, quien: o.quien } : null);

/**
 * Se llama con cada telemetría (desde respuestaControl, con el mismo registro). Lee el resultado que informa el módulo y devuelve
 * { cambio, salida }: `salida.ota` es la orden que viaja en la respuesta mientras el despliegue siga vivo.
 */
export function otaEnRegistro(r, cuerpo = {}, ahora = Date.now()) {
  const o = r.ota;
  if (!o) return { cambio: false, salida: {} };
  let cambio = false;
  const vivo = () => ESTADOS_VIVOS.includes(o.estado);
  const cerrar = (estado, motivo, texto) => { o.estado = estado; o.motivo = motivo; o.resultado_ms = ahora; eventoRegistro(r, 'ota', texto, ahora); cambio = true; };
  if (vivo() && ahora - o.creado_ms > VIDA_DESPLIEGUE_MS) cerrar('sin_resultado', null, `v${o.version} (${o.id}): sin resultado en ${VIDA_DESPLIEGUE_MS / 60_000} min`);
  for (const x of [].concat(cuerpo.resultados || []).slice(0, 4)) {
    if (!x || String(x.id) !== o.id || !(vivo() || o.estado === 'sin_resultado')) continue;
    if (x.ok === true) cerrar('ok', null, `v${o.version} (${o.id}): instalada y confirmada por el módulo`);
    else cerrar('fallo', String(x.motivo ?? '').replace(/[^\w .,:()-]/g, '').slice(0, 40) || 'sin motivo', `v${o.version} (${o.id}): falló · ${String(x.motivo ?? '').replace(/[^\w .,:()-]/g, '').slice(0, 40)}`);
  }
  // Si el aviso se perdió pero el módulo ya corre la versión pedida, también está hecho.
  if (vivo() && cuerpo.version_firmware === o.version) cerrar('ok', null, `v${o.version} (${o.id}): el módulo ya corre esa versión`);
  const salida = {};
  if (vivo()) {
    if (o.estado === 'pendiente') { o.estado = 'entregada'; o.entregada_ms = ahora; eventoRegistro(r, 'ota', `v${o.version} (${o.id}): orden entregada al módulo`, ahora); cambio = true; }
    salida.ota = { id: o.id, version: o.version, tam: o.tam, sha256: o.sha256, firma: o.firma };
  }
  return { cambio, salida };
}

/** El binario que un módulo puede bajar AHORA: solo el de su despliegue vivo. Si no, null (el que llama contesta 403). */
export async function binarioPara(r, version, { ahora = Date.now() } = {}) {
  const o = r?.ota;
  if (!o || o.version !== version || !versionValida(version) || !ESTADOS_VIVOS.includes(o.estado)) return null;
  if (ahora - o.creado_ms > VIDA_DESPLIEGUE_MS) return null;
  const b = await almacen.leerBinario(`${RUTA}${version}.bin`);
  if (!b || b.length !== o.tam || crypto.createHash('sha256').update(b).digest('hex') !== o.sha256) return null;   // un binario dañado en el almacén no sale
  return b;
}
