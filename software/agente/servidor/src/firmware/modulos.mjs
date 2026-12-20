// Identidad de los módulos de cintura que hablan DIRECTO con el servidor por wifi (sin el puente del PC).
// Cada módulo tiene su token: MODULOS_TOKENS=RAD-2=<token>,RAD-4=<token> (solo en .env.local o en Vercel, nunca en el repo).
// El token va en la cabecera `Authorization: Bearer <token>` (nunca en la URL). Un token de menos de 24 caracteres no vale.
// El módulo que habla es el del token: lo que diga el cuerpo («modulo») se ignora (regla 3: lo fija el servidor).
import crypto from 'node:crypto';

export const ID_MODULO = /^[A-Z0-9][A-Z0-9-]{0,19}$/;
export const MIN_TOKEN = 24;

/** RAD-2=tok,RAD-4=tok → Map(token → modulo). Entradas inválidas se ignoran. */
export function tokensModulos(v = process.env.MODULOS_TOKENS) {
  const m = new Map();
  for (const par of String(v || '').split(',')) {
    const i = par.indexOf('=');
    if (i < 1) continue;
    const id = par.slice(0, i).trim().toUpperCase(), tok = par.slice(i + 1).trim();
    if (ID_MODULO.test(id) && id !== 'PANEL' && tok.length >= MIN_TOKEN) m.set(tok, id); // PANEL es el del panel
  }
  return m;
}

/** Módulos permitidos (los que tienen token). */
export const modulosPermitidos = () => [...new Set(tokensModulos().values())];

/** Bearer de la cabecera → id del módulo, o null. Comparación en tiempo constante contra cada token registrado. */
export function moduloDeToken(req) {
  const h = String(req.headers?.authorization || '');
  const m = h.match(/^Bearer\s+(\S{1,200})$/i);
  if (!m) return null;
  const dado = Buffer.from(m[1]);
  let encontrado = null;
  for (const [tok, id] of tokensModulos()) {
    const b = Buffer.from(tok);
    if (b.length === dado.length && crypto.timingSafeEqual(b, dado)) encontrado = id;
  }
  return encontrado;
}

/** ¿Trae un Bearer (bueno o malo)? Sirve para responder 401 en vez de 403. */
export const traeBearer = (req) => /^Bearer\s+/i.test(String(req.headers?.authorization || ''));

// ── Límite de frecuencia por módulo y ruta (en memoria de la instancia; en la nube es aproximado, como los demás topes) ──
const ultimos = new Map();
/**
 * minMs: separación mínima entre peticiones; ventana: { ms, max } tope en una ventana.
 * → { ok:true } | { ok:false, reintentar_ms }
 */
export function dentroDeFrecuencia(clave, { minMs = 0, ventanaMs = 600_000, max = Infinity } = {}, ahora = Date.now()) {
  const e = ultimos.get(clave) || { t: 0, lista: [] };
  e.lista = e.lista.filter((t) => ahora - t < ventanaMs);
  if (e.t && ahora - e.t < minMs) return { ok: false, reintentar_ms: minMs - (ahora - e.t) };
  if (e.lista.length >= max) return { ok: false, reintentar_ms: ventanaMs - (ahora - e.lista[0]) };
  e.t = ahora; e.lista.push(ahora);
  ultimos.set(clave, e);
  if (ultimos.size > 500) ultimos.delete(ultimos.keys().next().value);
  return { ok: true };
}
export const _olvidarFrecuencias = () => ultimos.clear();

/** Cuerpo crudo con tope: corta apenas pasa `max` bytes (no lo lee entero para rechazarlo). */
export function leerCuerpo(req, max) {
  return new Promise((ok, mal) => {
    const largo = Number(req.headers?.['content-length'] || 0);
    if (largo > max) { mal(Object.assign(new Error(`cuerpo de ${largo} bytes: el tope es ${max}`), { status: 413 })); req.resume?.(); return; }
    const partes = []; let n = 0, cortado = false;
    req.on('data', (c) => {
      if (cortado) return;
      n += c.length;
      if (n > max) { cortado = true; mal(Object.assign(new Error(`cuerpo de más de ${max} bytes`), { status: 413 })); req.resume?.(); return; }
      partes.push(c);
    });
    req.on('end', () => { if (!cortado) ok(Buffer.concat(partes)); });
    req.on('error', mal);
  });
}

// ── Tarjetas asignadas a cada módulo (S3-3) ──
// La tarjeta NFC la declara el módulo (UID) y los UID de demo son públicos: con un token de módulo cualquiera se podría
// «pasar» la tarjeta de otra persona. Por eso cada módulo con token solo acepta las tarjetas asignadas a su obra:
// MODULOS_TARJETAS=RAD-2=04D49C|04B211,RAD-4=04C35A (configuración del servidor, nunca en el repo).
// Denegación por defecto: un módulo con token y sin lista no acepta ninguna tarjeta. La tarjeta prueba posesión, no
// persona; en obra real se usará una tarjeta con autenticación criptográfica (roadmap en FIRMWARE-SERVIDOR.md).
// Alias (19-dic): «UID real>UID ficticio» deja usar la tarjeta física sin que el UID real llegue a los datos de la obra:
// MODULOS_TARJETAS=RAD-2=B140081D>04D49C|04B211. La asignada es la ficticia; el UID real solo sirve para traducir.
function entradasDe(modulo, v) {
  for (const par of String(v || '').split(',')) {
    const i = par.indexOf('=');
    if (i < 1 || par.slice(0, i).trim().toUpperCase() !== modulo) continue;
    return par.slice(i + 1).split('|').map((u) => u.trim().toUpperCase().split('>').map((x) => x.trim()))
      .filter((xs) => xs.every((u) => /^[0-9A-F]{4,20}$/.test(u)) && xs.length <= 2);
  }
  return [];
}
export function tarjetasDe(modulo, v = process.env.MODULOS_TARJETAS) {
  return new Set(entradasDe(modulo, v).map((xs) => xs.at(-1)));
}
/** UID que manda el módulo → UID con que lo conoce el servidor (el ficticio si hay alias; si no, el mismo). */
export function aliasTarjeta(modulo, uid, v = process.env.MODULOS_TARJETAS) {
  const u = String(uid || '').toUpperCase();
  const e = entradasDe(modulo, v).find((xs) => xs.length === 2 && xs[0] === u);
  return e ? e[1] : u;
}
export const tarjetaAsignada = (modulo, uid) => !!uid && tarjetasDe(modulo).has(String(uid).toUpperCase());
/** ¿Este UID del turno (ya traducido a la obra) pertenece a una tarjeta asignada a este módulo? El audio lo revisa con el UID del turno. */
export const turnoAsignado = (modulo, uidDelTurno) => tarjetaAsignada(modulo, uidDelTurno);
