// Portal de Alertín · sesión, lista de acceso, CSRF y cifrado. Sin dependencias (node:crypto).
//   Sesión: cookie firmada (HMAC-SHA256 con PORTAL_SECRETO), HttpOnly, Secure, SameSite=Lax, 12 h.
//   CSRF: token por sesión (HMAC del id de sesión), va en la cabecera x-csrf de cada POST.
//   Cifrado: AES-256-GCM con PORTAL_CIFRADO (32 bytes en base64); el usuario va como AAD (un token no sirve en otra cuenta).
// Nada de esto se loguea. Los tokens de Google nunca salen al navegador.
import crypto from 'node:crypto';
import { cfg } from '../config.mjs';

const env = (k) => (process.env[k] || '').trim();
export const COOKIE_SESION = 'alertin_portal';
export const COOKIE_OAUTH = 'alertin_oauth';
export const DURACION_SESION_S = 12 * 3600;
export const DURACION_OAUTH_S = 10 * 60;

/** Cliente OAuth web del portal: PORTAL_GOOGLE_CLIENT_* si existe (opcional), si no GOOGLE_CLIENT_*. */
export function clientePortal() {
  const id = env('PORTAL_GOOGLE_CLIENT_ID') || env('GOOGLE_CLIENT_ID');
  const secreto = env('PORTAL_GOOGLE_CLIENT_SECRET') || env('GOOGLE_CLIENT_SECRET');
  return id && secreto ? { id, secreto } : null;
}

function claveCifrado() {
  const v = env('PORTAL_CIFRADO');
  if (!v) return null;
  const b = Buffer.from(v, 'base64');
  return b.length === 32 ? b : null;
}

/** ¿Está todo lo necesario? Devuelve la lista de lo que falta (nombres de variables, nunca valores). */
export function faltantes() {
  const f = [];
  if (env('PORTAL_SECRETO').length < 32) f.push('PORTAL_SECRETO');
  if (!claveCifrado()) f.push('PORTAL_CIFRADO');
  if (!clientePortal()) f.push('GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET');
  if (!env('PORTAL_PERMITIDOS')) f.push('PORTAL_PERMITIDOS');
  if (!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(cfg.urlPublica)) f.push('URL_PUBLICA');
  return f;
}
export const portalListo = () => faltantes().length === 0;
export const redirectUri = () => `${cfg.urlPublica}/portal/google/callback`;

// ── lista de acceso ──
const lista = (k) => env(k).toLowerCase().split(/[,\s]+/).filter(Boolean);
const calza = (email, reglas) => {
  const e = String(email || '').toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return false;
  return reglas.some((r) => (r.startsWith('@') ? e.endsWith(r) && e.length > r.length : e === r));
};
export const permitido = (email) => calza(email, lista('PORTAL_PERMITIDOS')) || calza(email, lista('PORTAL_ADMINS'));
export const esAdmin = (email) => calza(email, lista('PORTAL_ADMINS'));
/** Id estable del usuario: sha256 del correo en minúsculas (va en las claves del almacén, nunca el correo). */
export const idUsuario = (email) => crypto.createHash('sha256').update(String(email || '').toLowerCase().trim()).digest('hex');

// ── firma de cookies ──
const b64 = (s) => Buffer.from(s).toString('base64url');
const hmac = (s) => crypto.createHmac('sha256', env('PORTAL_SECRETO')).update(s).digest('base64url');
function igual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
export function firmar(obj) {
  const cuerpo = b64(JSON.stringify(obj));
  return `${cuerpo}.${hmac(cuerpo)}`;
}
export function verificar(valor, typ = null) {
  if (env('PORTAL_SECRETO').length < 32 || typeof valor !== 'string') return null;
  const [cuerpo, firma, extra] = valor.split('.');
  if (!cuerpo || !firma || extra !== undefined || !igual(firma, hmac(cuerpo))) return null;
  try {
    const o = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
    if (typ && o?.typ !== typ) return null; // la cookie de OAuth no sirve como sesión ni al revés
    return o && typeof o.exp === 'number' && o.exp > Date.now() / 1000 ? o : null;
  } catch { return null; }
}

export function leerCookies(req) {
  const out = {};
  for (const par of String(req.headers.cookie || '').split(';')) {
    const i = par.indexOf('=');
    if (i > 0) { try { out[par.slice(0, i).trim()] = decodeURIComponent(par.slice(i + 1).trim()); } catch { /* cookie mal codificada: se ignora */ } }
  }
  return out;
}
export function cookie(nombre, valor, { maxAge, ruta = '/portal' } = {}) {
  return `${nombre}=${encodeURIComponent(valor)}; Path=${ruta}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}
export const borrarCookie = (nombre, ruta = '/portal') => `${nombre}=; Path=${ruta}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

/** Sesión nueva tras el login con Google. */
export function crearSesion({ email, nombre }) {
  const ahora = Math.floor(Date.now() / 1000);
  return firmar({ typ: 'sesion', e: String(email).toLowerCase(), n: String(nombre || '').slice(0, 80), sid: crypto.randomBytes(16).toString('base64url'), iat: ahora, exp: ahora + DURACION_SESION_S });
}
/** Sesión de la petición (o null). Revisa además que el correo siga en la lista de acceso. */
export function sesionDe(req) {
  const s = verificar(leerCookies(req)[COOKIE_SESION], 'sesion');
  if (!s || !s.e || !s.sid || !permitido(s.e)) return null;
  return { email: s.e, nombre: s.n, sid: s.sid, usuario: idUsuario(s.e), admin: esAdmin(s.e), csrf: hmac(`csrf:${s.sid}`) };
}
export function csrfOk(req, sesion) {
  const dado = req.headers['x-csrf'];
  if (!sesion || typeof dado !== 'string' || !igual(dado, sesion.csrf)) return false;
  // Defensa adicional: si el navegador manda Origin, tiene que ser el nuestro.
  const origen = req.headers.origin;
  if (origen && cfg.urlPublica && origen !== new URL(cfg.urlPublica).origin) return false;
  return true;
}

// ── PKCE, state y nonce ──
export const aleatorio = (n = 32) => crypto.randomBytes(n).toString('base64url');
export const desafioPkce = (verificador) => crypto.createHash('sha256').update(verificador).digest('base64url');

// ── cifrado de tokens ──
export function cifrar(texto, usuario) {
  const k = claveCifrado();
  if (!k) throw new Error('PORTAL_CIFRADO falta o no mide 32 bytes');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  c.setAAD(Buffer.from(String(usuario)));
  const ct = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}
export function descifrar(sobre, usuario) {
  const k = claveCifrado();
  if (!k) throw new Error('PORTAL_CIFRADO falta o no mide 32 bytes');
  const [v, iv, tag, ct] = String(sobre || '').split('.');
  if (v !== 'v1' || !iv || !tag || !ct) throw new Error('sobre cifrado inválido');
  const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(iv, 'base64url'));
  d.setAAD(Buffer.from(String(usuario)));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8');
}

/** Código de 6 dígitos guardado como HMAC (nunca en claro). */
export const hashCodigo = (codigo, sal) => hmac(`codigo:${sal}:${codigo}`);
export const codigoIgual = igual;
