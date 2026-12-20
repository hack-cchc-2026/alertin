// Utilidades mínimas de Twilio sin dependencias (Node >= 20).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export function cargarEnv(file = path.join(import.meta.dirname, '.env')) {
  if (!fs.existsSync(file)) return;
  for (const linea of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

export function firmaTwilio(authToken, url, params) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join('');
  return crypto.createHmac('sha1', authToken).update(Buffer.from(data, 'utf8')).digest('base64');
}

export function firmaValida(authToken, url, params, recibida) {
  if (!recibida) return false;
  const esperada = Buffer.from(firmaTwilio(authToken, url, params));
  const dada = Buffer.from(recibida);
  return esperada.length === dada.length && crypto.timingSafeEqual(esperada, dada);
}

function auth() {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: tok } = process.env;
  if (!sid || !tok) throw new Error('Faltan TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN en whatsapp/.env');
  return { sid, header: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64') };
}

export async function api(url, { method = 'GET', form, json: cuerpo } = {}) {
  const { header } = auth();
  const res = await fetch(url, {
    method,
    headers: { Authorization: header, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(cuerpo ? { 'Content-Type': 'application/json' } : {}) },
    body: form ? new URLSearchParams(form) : cuerpo ? JSON.stringify(cuerpo) : undefined,
    signal: AbortSignal.timeout(8000), // sin plazo, una red colgada dejaba la respuesta esperando para siempre (regla 13)
  });
  const txt = await res.text();
  let json; try { json = JSON.parse(txt); } catch { json = { raw: txt }; }
  if (!res.ok) throw Object.assign(new Error(`${res.status} ${json.message || txt}`), { status: res.status, body: json });
  return json;
}

// Twilio rechaza (21656) variables de plantilla con salto de línea, tab o >4 espacios seguidos.
export function validarVariables(vars) {
  for (const [k, v] of Object.entries(vars)) {
    if (/[\n\t]| {5,}/.test(String(v))) throw new Error(`Variable {{${k}}} con salto de línea/tab/espacios: Twilio la rechaza (21656)`);
  }
}

export async function enviarWhatsApp({ to, body, contentSid, variables, mediaUrl }) {
  const { sid } = auth();
  const form = { From: process.env.TWILIO_WHATSAPP_FROM, To: to.startsWith('whatsapp:') ? to : `whatsapp:${to}` };
  if (contentSid) {
    form.ContentSid = contentSid;
    if (variables) { validarVariables(variables); form.ContentVariables = JSON.stringify(variables); }
  } else form.Body = body;
  if (mediaUrl) form.MediaUrl = mediaUrl;
  if (process.env.PUBLIC_URL) form.StatusCallback = process.env.PUBLIC_URL.replace(/\/whatsapp$/, '') + '/estado';
  return api(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', form });
}
