// node prueba-local.mjs  → prueba el webhook SIN Twilio: firma mensajes como Twilio y verifica el flujo completo.
import { spawn } from 'node:child_process';
import { firmaTwilio } from './twilio.mjs';
const PORT = 8799, TOKEN = 'token-de-prueba', PUBLIC = 'https://ejemplo.test/whatsapp';
const srv = spawn(process.execPath, [new URL('./servidor.mjs', import.meta.url).pathname], {
  env: { ...process.env, PORT: String(PORT), TWILIO_AUTH_TOKEN: TOKEN, PUBLIC_URL: PUBLIC, TWILIO_ENFORCE_SIGNATURE: 'true', TWILIO_WHATSAPP_FROM: 'whatsapp:+14155238886', TWILIO_ACCOUNT_SID: '' },
  stdio: 'ignore',
});
await new Promise((r) => setTimeout(r, 400));
const L = `http://127.0.0.1:${PORT}`;
let fallas = 0;
const check = (c, t) => { console.log(`${c ? '✅' : '❌'} ${t}`); if (!c) fallas++; };
async function wa(from, body, { firmar = true } = {}) {
  const p = { From: `whatsapp:${from}`, To: 'whatsapp:+14155238886', Body: body, ProfileName: 'Prueba', NumMedia: '0', MessageSid: 'SMtest' };
  const r = await fetch(L + '/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(firmar ? { 'X-Twilio-Signature': firmaTwilio(TOKEN, PUBLIC, p) } : {}) }, body: new URLSearchParams(p) });
  const t = await r.text(); return { status: r.status, msg: (t.match(/<Message>(.*)<\/Message>/) || [])[1] || '' };
}
try {
  check((await wa('+56911111111', 'hola', { firmar: false })).status === 403, 'Sin firma → 403');
  const inv = await (await fetch(L + '/invitar', { method: 'POST', body: JSON.stringify({ telefono: '+56911111111', nombre: 'Andrés', obra: 'Las Acacias (ficticia)', rol: 'Capataz' }) })).json();
  check(/^[A-Z0-9]{6}$/.test(inv.codigo) && inv.link.startsWith('https://wa.me/14155238886'), `Invitación con código y link wa.me (${inv.codigo})`);
  check((await wa('+56911111111', 'hola')).msg.includes('escanea el QR'), 'No acreditado → pide QR');
  check((await wa('+56922222222', `ALERTIN ${inv.codigo}`)).msg.includes('no corresponde'), 'Mismo código desde otro número → rechazado');
  check((await wa('+56911111111', `alertin ${inv.codigo}`)).msg.includes('Hola Andrés, soy Alertín'), 'Número invitado + código → saludo');
  check((await wa('+56911111111', `ALERTIN ${inv.codigo}`)).msg.includes('venció'), 'Código de un solo uso');
  check((await wa('+56911111111', 'detalle viga eje B piso 8')).msg.includes('Recibido, Andrés'), 'Mensaje acreditado → respuesta');
  check((await wa('+56911111111', 'PAUSA')).msg.includes('en pausa'), 'PAUSA');
  check((await wa('+56911111111', 'algo')).msg === '', 'En pausa no responde');
  check((await wa('+56911111111', 'SEGUIR')).msg.includes('sigo contigo'), 'SEGUIR');
} finally { srv.kill(); }
console.log(fallas ? `\n${fallas} falla(s)` : '\nTodo OK'); process.exit(fallas ? 1 : 0);
