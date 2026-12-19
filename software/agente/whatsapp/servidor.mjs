// Webhook de WhatsApp de Alertín (prueba de cañería para el hack). Sin dependencias.
//   node servidor.mjs   → escucha en PORT (8787)
//   POST /whatsapp      ← Twilio (mensajes entrantes, firma verificada)
//   POST /estado        ← Twilio (StatusCallback: entregado, leído, fallido)
//   POST /invitar       ← solo desde localhost: {"telefono":"+569...","nombre":"Andrés","obra":"Las Acacias","rol":"Capataz"}
//   GET  /salud
// Datos en memoria y ficticios: el repo del hack reemplaza esto por la base con RLS (REFERENCIA-HACK.md).
import http from 'node:http';
import crypto from 'node:crypto';
import { cargarEnv, firmaValida } from './twilio.mjs';
cargarEnv();

const PORT = Number(process.env.PORT || 8787);
const ENFORCE = process.env.TWILIO_ENFORCE_SIGNATURE !== 'false';
const VENCE_MS = 10 * 60 * 1000;
const MAX_INTENTOS = 5;

const invitaciones = new Map(); // codigo -> { telefono, nombre, obra, rol, vence, intentos }
const acreditados = new Map();  // 'whatsapp:+569...' -> { nombre, obra, rol, pausado }
const intentosPorNumero = new Map();

const xml = (s) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
const twiml = (texto) => `<?xml version="1.0" encoding="UTF-8"?><Response>${texto ? `<Message>${xml(texto)}</Message>` : ''}</Response>`;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function leerCuerpo(req) {
  return new Promise((ok, mal) => {
    let d = ''; req.on('data', (c) => { d += c; if (d.length > 1e6) req.destroy(); });
    req.on('end', () => ok(d)); req.on('error', mal);
  });
}

function responder(p) {
  const de = p.From, texto = (p.Body || '').trim(), nombrePerfil = p.ProfileName || '';
  const cmd = texto.toUpperCase();
  const quien = acreditados.get(de);

  // 1) Acreditación: «ALERTIN <código>» atado a persona + obra, vence en 10 min, número debe ser el invitado.
  const m = cmd.match(/^ALERTIN\s+([A-Z0-9]{6})$/);
  if (m) {
    const n = (intentosPorNumero.get(de) || 0) + 1; intentosPorNumero.set(de, n);
    if (n > MAX_INTENTOS) return 'Demasiados intentos. Pide una invitación nueva al administrador de la obra.';
    const inv = invitaciones.get(m[1]);
    if (!inv || inv.vence < Date.now()) return 'Ese código no existe o venció. Pide uno nuevo al administrador.';
    if (`whatsapp:${inv.telefono}` !== de) { log('⛔ código usado desde otro número', de); return 'Este código no corresponde a este número.'; }
    invitaciones.delete(m[1]);
    for (const [k, v] of acreditados) if (v.nombre === inv.nombre && v.obra === inv.obra) acreditados.delete(k); // reacreditar invalida el anterior
    acreditados.set(de, { nombre: inv.nombre, obra: inv.obra, rol: inv.rol, pausado: false });
    intentosPorNumero.delete(de);
    log('✅ acreditado', inv.nombre, inv.obra, inv.rol);
    return `Hola ${inv.nombre}, soy Alertín de ${inv.obra}. Tu rol: ${inv.rol}. Pídeme planos, avance o bodega. Escribe PAUSA cuando quieras.`;
  }
  if (!quien) return 'Hola, soy Alertín. Para usarme, escanea el QR de tu obra y envía el mensaje con tu código.';
  if (cmd === 'PAUSA') { quien.pausado = true; return 'Alertín en pausa para ti. Escribe SEGUIR para volver.'; }
  if (cmd === 'SEGUIR') { quien.pausado = false; return `Listo, sigo contigo en ${quien.obra}.`; }
  if (quien.pausado) return null; // en pausa: no responde
  if (cmd === 'OBRA') return `Estás en ${quien.obra} como ${quien.rol}.`;
  if (Number(p.NumMedia || 0) > 0) return `Recibí tu ${String(p.MediaContentType0 || 'archivo').split('/')[0] === 'audio' ? 'nota de voz' : 'archivo'}. (Prueba de cañería: el agente aún no está conectado.)`;
  // Aquí el repo del hack enchufa la pasarela + el LLM con herramientas.
  return `Recibido, ${quien.nombre}: «${texto.slice(0, 200)}». (Prueba de cañería: el agente aún no está conectado.)`;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/salud') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, firma: ENFORCE, acreditados: acreditados.size, invitaciones: invitaciones.size }));
    }
    if (req.method === 'POST' && url.pathname === '/invitar') {
      const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && !req.headers['x-forwarded-for'] && !req.headers['cf-connecting-ip'];
      if (!local) { res.writeHead(403); return res.end(); }
      const b = JSON.parse(await leerCuerpo(req));
      if (!/^\+\d{8,15}$/.test(b.telefono || '')) { res.writeHead(400); return res.end('telefono en formato +569...'); }
      const codigo = crypto.randomBytes(4).toString('base64').replace(/[^A-Za-z0-9]/g, '').toUpperCase().padEnd(6, 'X').slice(0, 6);
      invitaciones.set(codigo, { telefono: b.telefono, nombre: b.nombre || 'Invitado', obra: b.obra || 'Obra ficticia A', rol: b.rol || 'Capataz', vence: Date.now() + VENCE_MS });
      const numero = (process.env.TWILIO_WHATSAPP_FROM || '').replace(/\D/g, '');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ codigo, vence_en_min: 10, link: `https://wa.me/${numero}?text=${encodeURIComponent('ALERTIN ' + codigo)}` }));
    }
    if (req.method === 'POST' && (url.pathname === '/whatsapp' || url.pathname === '/estado')) {
      const p = Object.fromEntries(new URLSearchParams(await leerCuerpo(req)));
      const base = (process.env.PUBLIC_URL || '').replace(/\/whatsapp$/, '');
      if (ENFORCE && !firmaValida(process.env.TWILIO_AUTH_TOKEN || '', base + url.pathname, p, req.headers['x-twilio-signature'])) {
        log('⛔ firma inválida', url.pathname, '(¿PUBLIC_URL distinta a la URL configurada en Twilio?)');
        res.writeHead(403); return res.end();
      }
      if (url.pathname === '/estado') {
        log('📬', p.MessageSid, p.MessageStatus, p.ErrorCode ? `error ${p.ErrorCode}` : '');
        res.writeHead(204); return res.end();
      }
      log('📩', p.From, `«${(p.Body || '').slice(0, 80)}»`, p.NumMedia > 0 ? `+${p.NumMedia} media` : '');
      const r = responder(p);
      if (r) log('📤', r.slice(0, 80));
      res.writeHead(200, { 'Content-Type': 'text/xml' });
      return res.end(twiml(r));
    }
    res.writeHead(404); res.end();
  } catch (e) { log('❌', e.message); res.writeHead(500); res.end(); }
}).listen(PORT, () => log(`Alertín WhatsApp escuchando en :${PORT} · firma ${ENFORCE ? 'EXIGIDA' : 'NO exigida (solo pruebas)'}`));
