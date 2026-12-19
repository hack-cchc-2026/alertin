// Portal de Alertín · Google por usuario. OpenID para entrar; permisos incrementales para Gmail y Drive.
// OJO: gmail.compose es el permiso más acotado que da Google para borradores, pero PERMITIRÍA enviar; el código solo llama
// a drafts.create. drive.readonly permitiría leer todo el Drive; el código solo lee la carpeta elegida. El refresh token se guarda CIFRADO en el almacén por usuario y se descifra solo
// en el momento de usarlo. Nunca se loguea ni sale al navegador.
import { clientePortal, redirectUri, cifrar, descifrar, desafioPkce } from './sesion.mjs';
import { leerGoogle, guardarGoogle, borrarGoogle } from './almacen-portal.mjs';

export const SCOPE = {
  login: 'openid email profile',
  gmail: 'https://www.googleapis.com/auth/gmail.compose',
  drive: 'https://www.googleapis.com/auth/drive.readonly',
};
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = 'https://oauth2.googleapis.com/token';
const REVOKE = 'https://oauth2.googleapis.com/revoke';
const EMISORES = new Set(['https://accounts.google.com', 'accounts.google.com']);

let fetchImpl = (...a) => globalThis.fetch(...a);
/** Para pruebas: fetch falso (sin red). */
export function _usarFetch(f) { fetchImpl = f || ((...a) => globalThis.fetch(...a)); }

/** URL de autorización. proposito: login | gmail | drive. */
export function urlAutorizacion({ proposito, state, verificador, nonce, email }) {
  const c = clientePortal();
  const u = new URL(AUTH);
  const scope = proposito === 'login' ? SCOPE.login : `${SCOPE.login} ${SCOPE[proposito]}`;
  const p = {
    client_id: c.id, redirect_uri: redirectUri(), response_type: 'code', scope, state, nonce,
    code_challenge: desafioPkce(verificador), code_challenge_method: 'S256',
  };
  if (proposito === 'login') p.prompt = 'select_account';
  else Object.assign(p, { access_type: 'offline', include_granted_scopes: 'true', prompt: 'consent', login_hint: email });
  Object.entries(p).forEach(([k, v]) => v && u.searchParams.set(k, v));
  return u.toString();
}

/**
 * Canje del código (con el verificador PKCE). El id_token llega directo de Google por TLS (OIDC Core 3.1.3.7): se
 * validan iss, aud, exp, nonce y email_verified sin bajar las llaves públicas.
 */
export async function canjearCodigo({ code, verificador, nonce }) {
  const c = clientePortal();
  const r = await fetchImpl(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verificador, client_id: c.id, client_secret: c.secreto, redirect_uri: redirectUri() }),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id_token) throw new Error(`Google rechazó el canje (${r.status} ${j.error || ''})`.trim());
  const id = leerIdToken(j.id_token);
  if (!EMISORES.has(id.iss)) throw new Error('id_token de otro emisor');
  if (id.aud !== c.id && !(Array.isArray(id.aud) && id.aud.includes(c.id))) throw new Error('id_token para otro cliente');
  if (!(Number(id.exp) > Date.now() / 1000)) throw new Error('id_token vencido');
  if (!nonce || id.nonce !== nonce) throw new Error('nonce no coincide');
  if (id.email_verified !== true && id.email_verified !== 'true') throw new Error('correo sin verificar en Google');
  return {
    email: String(id.email || '').toLowerCase(), nombre: String(id.name || id.given_name || '').slice(0, 80),
    refresh: j.refresh_token || null, scopes: String(j.scope || '').split(/\s+/).filter(Boolean),
  };
}

export function leerIdToken(jwt) {
  const partes = String(jwt).split('.');
  if (partes.length !== 3) throw new Error('id_token mal formado');
  try { return JSON.parse(Buffer.from(partes[1], 'base64url').toString('utf8')); } catch { throw new Error('id_token mal formado'); }
}

/** Guarda la conexión (refresh token cifrado) y marca qué servicio quedó encendido. */
export async function guardarConexion(usuario, { refresh, scopes, servicio }) {
  const previo = (await leerGoogle(usuario)) || {};
  const tiene = (s) => scopes.includes(SCOPE[s]);
  if (!tiene(servicio)) throw Object.assign(new Error(`No diste el permiso de ${servicio === 'gmail' ? 'Gmail' : 'Drive'}. Vuelve a intentarlo y marca la casilla.`), { publico: true });
  const sobre = refresh ? cifrar(refresh, usuario) : previo.sobre;
  if (!sobre) throw Object.assign(new Error('Google no entregó un permiso duradero. Desconecta y vuelve a conectar.'), { publico: true });
  const g = {
    sobre,
    gmail: tiene('gmail') || (previo.gmail && !refresh) || false,
    drive: tiene('drive') || (previo.drive && !refresh) || false,
    carpeta: previo.carpeta || null,
    conectado: previo.conectado || new Date().toISOString(),
    actualizado: new Date().toISOString(),
    error: null,
  };
  await guardarGoogle(usuario, g);
  cache.delete(usuario);
  return g;
}

// ── token de acceso por usuario (en memoria del proceso, por su vida útil) ──
const cache = new Map(); // usuario → { token, vence }
export async function tokenDeUsuario(usuario, servicio) {
  const g = await leerGoogle(usuario);
  if (!g?.sobre || (servicio && !g[servicio])) return null;
  const c = cache.get(usuario);
  if (c && c.vence > Date.now() + 60_000) return c.token;
  const cli = clientePortal();
  if (!cli) return null;
  const r = await fetchImpl(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: cli.id, client_secret: cli.secreto, refresh_token: descifrar(g.sobre, usuario) }),
    signal: AbortSignal.timeout(6000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) {
    if (j.error === 'invalid_grant') await guardarGoogle(usuario, { ...g, error: 'Google revocó el permiso: vuelve a conectar.' });
    throw new Error(`OAuth ${r.status}: ${j.error || 'sin detalle'}`);
  }
  cache.set(usuario, { token: j.access_token, vence: Date.now() + (Number(j.expires_in) || 3000) * 1000 });
  return j.access_token;
}

/** Revoca el permiso en Google (todo el permiso de la app: Gmail y Drive) y lo borra del almacén. */
export async function desconectar(usuario) {
  const g = await leerGoogle(usuario);
  let revocado = false;
  if (g?.sobre) {
    try {
      const r = await fetchImpl(REVOKE, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: descifrar(g.sobre, usuario) }), signal: AbortSignal.timeout(6000) });
      revocado = r.ok || r.status === 400; // 400 = ya estaba revocado o vencido
    } catch { revocado = false; }
  }
  await borrarGoogle(usuario);
  cache.delete(usuario);
  return { revocado };
}

// ── Gmail: solo borradores ──
const limpio = (s) => String(s).replace(/[\r\n]+/g, ' ').slice(0, 200);
export function eml({ de, para, asunto, cuerpo }) {
  const enc = (s) => `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
  return [
    ...(de ? [`From: ${limpio(de)}`] : []),
    `To: ${limpio(para)}`,
    `Subject: ${enc(limpio(asunto))}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(cuerpo, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n');
}
export const LINK_BORRADORES = 'https://mail.google.com/mail/#drafts';

/** Crea un borrador en el Gmail del usuario con su token. → { id } */
export async function borradorEnGmail(token, raw) {
  const r = await fetchImpl('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { raw: Buffer.from(raw).toString('base64url') } }),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Gmail ${r.status}: ${j.error?.message || 'sin detalle'}`);
  return { id: j.id };
}

// ── Drive: solo lectura ──
/** Id de carpeta desde un link (…/folders/<id>, ?id=<id>) o el id pegado. */
export function idCarpeta(entrada) {
  const s = String(entrada || '').trim();
  const m = s.match(/\/folders\/([A-Za-z0-9_-]{10,128})/) || s.match(/[?&]id=([A-Za-z0-9_-]{10,128})/) || s.match(/^([A-Za-z0-9_-]{10,128})$/);
  return m ? m[1] : null;
}
async function driveApi(token, url) {
  const r = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(7000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Drive ${r.status}`), { status: r.status });
  return j;
}
export async function validarCarpeta(token, id) {
  const u = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`);
  u.searchParams.set('fields', 'id,name,mimeType,trashed');
  u.searchParams.set('supportsAllDrives', 'true');
  const f = await driveApi(token, u);
  if (f.mimeType !== 'application/vnd.google-apps.folder') throw Object.assign(new Error('Ese enlace no es una carpeta.'), { publico: true });
  if (f.trashed) throw Object.assign(new Error('Esa carpeta está en la papelera.'), { publico: true });
  return { id: f.id, nombre: String(f.name || '').slice(0, 120) };
}
export async function listarCarpeta(token, id, n = 5) {
  const u = new URL('https://www.googleapis.com/drive/v3/files');
  Object.entries({ q: `'${id}' in parents and trashed = false`, pageSize: String(n), orderBy: 'modifiedTime desc', fields: 'files(name,modifiedTime,mimeType)', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await driveApi(token, u);
  return (j.files || []).map((f) => ({ nombre: String(f.name || '').slice(0, 120), fecha: String(f.modifiedTime || '').slice(0, 10) }));
}

/** Para el agente: credencial de Drive del usuario (token + carpeta), o null si no conectó Drive o no eligió carpeta. */
export async function credDriveDeUsuario(usuario) {
  const g = await leerGoogle(usuario);
  if (!g?.drive || !g.carpeta?.id) return null;
  const token = await tokenDeUsuario(usuario, 'drive');
  return token ? { token, carpeta: g.carpeta.id } : null;
}

export const _olvidarTokens = () => cache.clear();
