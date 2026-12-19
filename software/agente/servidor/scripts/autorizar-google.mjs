// Obtiene UN refresh token de Google con los scopes de Alertín (gmail.compose + drive.readonly) por el flujo
// «loopback» (cliente OAuth de tipo Escritorio) y lo escribe en servidor/.env.local como GOOGLE_REFRESH_TOKEN.
// Nunca imprime el token. Uso:
//   cd software/agente/servidor
//   node scripts/autorizar-google.mjs          (lee GOOGLE_CLIENT_ID/SECRET o GMAIL_CLIENT_ID/SECRET de .env.local)
// Cómo crear el cliente OAuth y la pantalla de consentimiento: README de software/agente, sección «Google».
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { cargarEnv } from '../../whatsapp/twilio.mjs';

const ENV = path.resolve(import.meta.dirname, '..', '.env.local');
cargarEnv(ENV);
const SCOPES = ['https://www.googleapis.com/auth/gmail.compose', 'https://www.googleapis.com/auth/drive.readonly'];
const id = (process.env.GOOGLE_CLIENT_ID || process.env.GMAIL_CLIENT_ID || '').trim();
const secreto = (process.env.GOOGLE_CLIENT_SECRET || process.env.GMAIL_CLIENT_SECRET || '').trim();
if (!id || !secreto) {
  console.error('Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET (o GMAIL_*) en servidor/.env.local. Ver README › Google.');
  process.exit(1);
}

const b64url = (b) => b.toString('base64url');
const verificador = b64url(crypto.randomBytes(32));
const desafio = b64url(crypto.createHash('sha256').update(verificador).digest());
const estado = b64url(crypto.randomBytes(16));

/** Reemplaza o agrega VAR=valor en .env.local sin tocar el resto (archivo con permisos 600). */
function escribirVariable(archivo, nombre, valor) {
  const previo = fs.existsSync(archivo) ? fs.readFileSync(archivo, 'utf8') : '';
  const linea = `${nombre}=${valor}`;
  const re = new RegExp(`^${nombre}=.*$`, 'm');
  const nuevo = re.test(previo) ? previo.replace(re, linea) : `${previo.replace(/\n?$/, '\n')}${linea}\n`;
  fs.writeFileSync(archivo, nuevo, { mode: 0o600 });
  fs.chmodSync(archivo, 0o600);
}

const srv = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (u.pathname !== '/oauth') { res.writeHead(404); return res.end(); }
  const fin = (txt, ok) => { res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(txt); setTimeout(() => { srv.close(); process.exit(ok ? 0 : 1); }, 200); };
  if (u.searchParams.get('state') !== estado) return fin('Estado inválido: vuelve a correr el script.', false);
  if (u.searchParams.get('error')) return fin(`Google respondió: ${u.searchParams.get('error')}`, false);
  try {
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: u.searchParams.get('code') || '', client_id: id, client_secret: secreto, redirect_uri: `http://127.0.0.1:${srv.address().port}/oauth`, code_verifier: verificador }),
      signal: AbortSignal.timeout(10_000),
    });
    const j = await r.json();
    if (!r.ok || !j.refresh_token) return fin(`No llegó refresh token (${j.error || r.status}). Revoca el acceso en myaccount.google.com/permissions y repite.`, false);
    const concedidos = String(j.scope || '').split(' ');
    const faltan = SCOPES.filter((s) => !concedidos.includes(s));
    escribirVariable(ENV, 'GOOGLE_REFRESH_TOKEN', j.refresh_token);
    if (!process.env.GOOGLE_CLIENT_ID) { escribirVariable(ENV, 'GOOGLE_CLIENT_ID', id); escribirVariable(ENV, 'GOOGLE_CLIENT_SECRET', secreto); }
    const msg = `Listo: GOOGLE_REFRESH_TOKEN quedó en servidor/.env.local (no se muestra).${faltan.length ? ` OJO, no se concedió: ${faltan.join(', ')}` : ' Scopes: gmail.compose + drive.readonly.'} Falta DRIVE_CARPETA_ID para el Drive. Reinicia el servidor.`;
    console.log(msg);
    fin(msg + '\nPuedes cerrar esta pestaña.', true);
  } catch (e) { fin(`Falló el canje del código: ${e.message}`, false); }
});

srv.listen(0, '127.0.0.1', () => {
  const redirect = `http://127.0.0.1:${srv.address().port}/oauth`;
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  Object.entries({ client_id: id, redirect_uri: redirect, response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline', prompt: 'consent', state: estado, code_challenge: desafio, code_challenge_method: 'S256' })
    .forEach(([k, v]) => url.searchParams.set(k, v));
  console.log('Abre este enlace con la cuenta de Google de la demo y acepta los permisos:\n\n' + url + '\n');
  if (process.platform === 'darwin') execFile('open', [url.toString()], () => {});
  setTimeout(() => { console.error('Pasaron 5 minutos sin respuesta: vuelve a correr el script.'); process.exit(1); }, 5 * 60_000).unref();
});
