// Descarga de un medio que llegó por WhatsApp (MediaUrl{i} de Twilio) a la cuarentena. Nunca ejecuta nada.
//   · Solo https y solo hosts de Twilio: el primer pedido va a api.twilio.com, dentro de NUESTRA cuenta
//     (/2010-04-01/Accounts/<TWILIO_ACCOUNT_SID>/…). Twilio responde 307 a una URL firmada en *.twiliocdn.com.
//   · Las redirecciones se siguen a mano (máx. 3) y cada destino se revisa contra la allowlist.
//     Basic auth (SID:TOKEN) viaja solo a api.twilio.com, nunca al CDN ni a otro host.
//   · Timeout total, tope de bytes leído en streaming (se corta apenas se pasa) y Content-Length chequeado antes.
//   · Se escribe en salida/medios/cuarentena/<aleatorio>.bin (permisos 600, sin extensión) solo mientras se procesa:
//     se borra al terminar (y, por si acaso, todo lo que tenga más de 24 h, al arrancar y cada hora).
//   · Cuentas sin autenticación HTTP de media: Twilio redirige al bucket S3 media.twiliocdn.com; solo esa carpeta de
//     nuestra cuenta se acepta.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { cfg } from '../config.mjs';
import { MAX_DESCARGA } from './seguridad.mjs';

const HOST_API = 'api.twilio.com';
/** Hosts a los que Twilio redirige la descarga del medio (URL firmada, válida unas horas). */
const SUFIJOS_CDN = ['.twiliocdn.com'];
export const TIMEOUT_DESCARGA_MS = 15_000;
const RETENCION_MS = 24 * 3600 * 1000;
const env = (k) => (process.env[k] || '').trim();

/** Hosts extra por si Twilio cambia el CDN el día de la demo: MEDIOS_HOSTS_EXTRA=host1,host2 (exactos). */
const hostsExtra = () => (process.env.MEDIOS_HOSTS_EXTRA || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);

/**
 * Cuentas sin autenticación HTTP de media: Twilio redirige al bucket S3 «media.twiliocdn.com». Se acepta SOLO ese
 * bucket y SOLO la carpeta de nuestra cuenta (nunca *.amazonaws.com en general).
 */
export function s3DeTwilio(url, sid = env('TWILIO_ACCOUNT_SID')) {
  if (!sid) return false;
  const h = url.hostname.toLowerCase();
  if (h === 'media.twiliocdn.com.s3.amazonaws.com') return url.pathname.startsWith(`/${sid}/`);
  if (h === 's3-external-1.amazonaws.com' || h === 's3.amazonaws.com') return url.pathname.startsWith(`/media.twiliocdn.com/${sid}/`);
  return false;
}

export function hostPermitido(host) {
  const h = String(host || '').toLowerCase();
  return h === HOST_API || SUFIJOS_CDN.some((s) => h.endsWith(s) && h.length > s.length) || hostsExtra().includes(h);
}
const destinoPermitido = (url) => hostPermitido(url.hostname) || s3DeTwilio(url);

/** La URL inicial tiene que ser un medio de NUESTRA cuenta en api.twilio.com. */
export function urlInicialValida(u, sid = env('TWILIO_ACCOUNT_SID')) {
  let url;
  try { url = new URL(u); } catch { return { ok: false, motivo: 'URL inválida' }; }
  if (url.protocol !== 'https:') return { ok: false, motivo: 'la URL del medio no es https' };
  if (url.username || url.password) return { ok: false, motivo: 'URL con credenciales incrustadas' };
  if (url.hostname.toLowerCase() !== HOST_API || (url.port && url.port !== '443')) return { ok: false, motivo: `host no permitido para la descarga inicial: ${url.hostname}` };
  if (!sid || !url.pathname.startsWith(`/2010-04-01/Accounts/${sid}/`)) return { ok: false, motivo: 'el medio no es de la cuenta de Twilio de la obra' };
  return { ok: true, url };
}

export const dirCuarentena = () => path.join(cfg.dirSalida, 'medios', 'cuarentena');

/** Borra un archivo de la cuarentena apenas se terminó de procesar (no se guardan fotos ni audios de personas). */
export function borrarDeCuarentena(archivo) {
  if (!archivo || path.dirname(archivo) !== dirCuarentena()) return;
  try { fs.unlinkSync(archivo); } catch { /* ya no está */ }
}

/** Red de seguridad: borra lo que quedó más de 24 h (por ejemplo, si el proceso se cayó a mitad). */
export function limpiarCuarentena(ahora = Date.now()) {
  const dir = dirCuarentena();
  if (!fs.existsSync(dir)) return 0;
  let n = 0;
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    try { if (ahora - fs.statSync(p).mtimeMs > RETENCION_MS) { fs.unlinkSync(p); n++; } } catch { /* ya no está */ }
  }
  return n;
}

const error = (motivo, extra = {}) => Object.assign(new Error(motivo), { motivo, ...extra });

/**
 * Descarga con todos los controles. → { buffer, bytes, contentType, archivo, ms, hosts[] }
 * Lanza Error con .motivo si algo no cumple (host, tamaño, tiempo, estado HTTP).
 */
export async function descargarMedio(mediaUrl, { maxBytes = MAX_DESCARGA, timeoutMs = TIMEOUT_DESCARGA_MS, fetchImpl = globalThis.fetch, guardar = true } = {}) {
  const ini = urlInicialValida(mediaUrl);
  if (!ini.ok) throw error(ini.motivo);
  const sid = env('TWILIO_ACCOUNT_SID'), tok = env('TWILIO_AUTH_TOKEN');
  if (!tok) throw error('falta TWILIO_AUTH_TOKEN para bajar el medio');
  const auth = 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64');
  const t0 = Date.now();
  const senal = AbortSignal.timeout(timeoutMs);
  let url = ini.url;
  const hosts = [];
  let res;
  for (let salto = 0; ; salto++) {
    if (url.protocol !== 'https:') throw error('redirección a una URL que no es https');
    if (!destinoPermitido(url) || url.username || url.password || (url.port && url.port !== '443')) throw error(`redirección a un host no permitido: ${url.hostname}`, { host: url.hostname });
    hosts.push(url.hostname);
    const headers = { Accept: '*/*' };
    if (url.hostname.toLowerCase() === HOST_API) headers.Authorization = auth;
    try {
      res = await fetchImpl(url.href, { method: 'GET', headers, redirect: 'manual', signal: senal });
    } catch (e) {
      throw error(e.name === 'TimeoutError' || e.name === 'AbortError' ? `la descarga pasó de ${timeoutMs / 1000} s` : `no se pudo bajar el medio (${e.message})`);
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      try { await res.body?.cancel(); } catch { /* nada */ }
      if (!loc) throw error('redirección sin destino');
      if (salto >= 3) throw error('demasiadas redirecciones');
      try { url = new URL(loc, url); } catch { throw error('redirección a una URL inválida'); }
      continue;
    }
    break;
  }
  if (!res.ok) { try { await res.body?.cancel(); } catch { /* nada */ } throw error(`Twilio respondió ${res.status} al bajar el medio`, { status: res.status }); }
  const largo = Number(res.headers.get('content-length') || 0);
  if (largo && largo > maxBytes) { try { await res.body?.cancel(); } catch { /* nada */ } throw error(`el archivo pesa ${(largo / 1048576).toFixed(1)} MB y el tope es ${(maxBytes / 1048576).toFixed(0)} MB`, { demasiado: true }); }

  const trozos = [];
  let bytes = 0;
  try {
    const lector = res.body.getReader();
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      bytes += value.length;
      if (bytes > maxBytes) { try { await lector.cancel(); } catch { /* nada */ } throw error(`el archivo pasa el tope de ${(maxBytes / 1048576).toFixed(0)} MB`, { demasiado: true }); }
      trozos.push(value);
    }
  } catch (e) {
    if (e.motivo) throw e;
    throw error(e.name === 'TimeoutError' || e.name === 'AbortError' ? `la descarga pasó de ${timeoutMs / 1000} s` : `la descarga se cortó (${e.message})`);
  }
  const buffer = Buffer.concat(trozos.map((x) => Buffer.from(x.buffer, x.byteOffset, x.length)));
  let archivo = null;
  if (guardar) {
    const dir = dirCuarentena();
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    limpiarCuarentena();
    archivo = path.join(dir, `${crypto.randomBytes(12).toString('hex')}.bin`);
    fs.writeFileSync(archivo, buffer, { mode: 0o600, flag: 'wx' });
  }
  return { buffer, bytes, contentType: res.headers.get('content-type') || '', archivo, ms: Date.now() - t0, hosts };
}

// Limpieza al arrancar y cada hora, sin retener el proceso.
limpiarCuarentena();
setInterval(() => limpiarCuarentena(), 3600 * 1000).unref();
