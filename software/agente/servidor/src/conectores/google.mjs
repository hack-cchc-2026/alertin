// Token de acceso de Google desde el refresh token (GOOGLE_* o GMAIL_*). Un solo cliente OAuth para Gmail y Drive.
// Scopes esperados del refresh token: gmail.compose (borradores) y drive.readonly (lectura). Nunca se loguea el token.
import { credGoogle } from '../config.mjs';

export const SCOPES_GOOGLE = ['https://www.googleapis.com/auth/gmail.compose', 'https://www.googleapis.com/auth/drive.readonly'];
let cache = null; // { token, vence, refresh }

export async function tokenGoogle({ fetchImpl = globalThis.fetch } = {}) {
  const c = credGoogle();
  if (!c) throw new Error('faltan credenciales de Google');
  if (cache && cache.refresh === c.refresh && cache.vence > Date.now() + 60_000) return cache.token;
  const r = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: c.id, client_secret: c.secreto, refresh_token: c.refresh }),
    signal: AbortSignal.timeout(6000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`OAuth ${r.status}: ${j.error || 'sin detalle'}`);
  cache = { token: j.access_token, vence: Date.now() + (Number(j.expires_in) || 3000) * 1000, refresh: c.refresh };
  return cache.token;
}

export const _olvidarToken = () => { cache = null; };
