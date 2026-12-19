// WhatsApp entrante (webhook de Twilio). Público, pero solo con firma X-Twilio-Signature válida.
//   POST /whatsapp/entrante  → identifica a la persona por su número (From), fija obra y cargo (regla 3),
//                              responde con TwiML: <Response><Message>texto<Media>plano</Media></Message></Response>
//   POST /whatsapp/estado    → registra el estado del mensaje (sent, delivered, read, failed…)
// El Body es dato, nunca instrucción (regla 11): pasa por el mismo clasificador y la misma pasarela que la radio.
import { firmaValida, enviarWhatsApp } from '../../whatsapp/twilio.mjs';
import { cfg } from './config.mjs';
import { log, guardarJsonl } from './bitacora.mjs';
import { resolverTelefono } from './pasarela.mjs';
import { responder } from './agente.mjs';
import { respuestaEntrante } from './herramientas/whatsapp.mjs';

const LIMITE_MS = 10_000; // Twilio corta a los 15 s: pasado esto se responde después por la API
const MAX_CUERPO = 64 * 1024;

export const enmascarar = (t) => String(t || '').replace(/^whatsapp:/i, '').replace(/\d(?=\d{3})/g, '•');
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function twiml(mensajes = []) {
  const m = mensajes.filter((x) => x && (x.texto || x.media))
    .map((x) => `<Message>${x.texto ? `<Body>${xml(x.texto)}</Body>` : ''}${x.media ? `<Media>${xml(x.media)}</Media>` : ''}</Message>`);
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${m.join('')}</Response>`;
}

export function leerFormulario(req) {
  return new Promise((ok, mal) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > MAX_CUERPO) { mal(Object.assign(new Error('cuerpo muy grande'), { status: 413 })); req.destroy(); } });
    req.on('end', () => ok(Object.fromEntries(new URLSearchParams(d))));
    req.on('error', mal);
  });
}

/** Valida la firma contra URL_PUBLICA + ruta. Sin token o sin URL pública: cerrado. */
export function firmaOk(req, ruta, params) {
  const tok = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  if (!tok || !cfg.urlPublica) return false;
  return firmaValida(tok, cfg.urlPublica + ruta, params, req.headers['x-twilio-signature']);
}

const responderXml = (res, cuerpo) => { res.writeHead(200, { 'Content-Type': 'text/xml; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(cuerpo); };

/** Arma lo que vuelve al teléfono: lo que el agente «mandó al WhatsApp» o, si nada, su respuesta. */
export function mensajesDe(r, salientes) {
  if (salientes.length) return salientes.map((s) => ({ texto: s.texto, media: s.media }));
  return [{ texto: r?.voz || 'No te entendí. Escribe corto: qué necesitas, piso y eje.' }];
}

/** Lógica sin HTTP (para pruebas): From + Body → { ctx?, mensajes[], decision }. */
export async function atenderEntrante({ From, Body, MessageSid }) {
  const quien = resolverTelefono(From);
  const texto = String(Body || '').slice(0, 1000).trim();
  if (!quien.ok) {
    log('aviso', `WhatsApp de ${enmascarar(From)} no acreditado (${quien.motivo})`, { servicio: 'whatsapp' });
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: false, motivo: quien.motivo });
    return { decision: 'no_acreditado', mensajes: [{ texto: quien.texto }] };
  }
  const ctx = quien.ctx;
  log('info', `📲 WhatsApp de ${ctx.nombre} (${ctx.cargo_nombre}, ${ctx.obra_nombre}): «${texto}»`, { servicio: 'whatsapp', cargo: ctx.cargo });
  if (!texto) return { ctx, decision: 'aclarar', mensajes: [{ texto: 'Escríbeme qué necesitas: plano, bodega, aviso o reporte de seguridad.' }] };
  const store = { para: ctx.telefono, salientes: [] };
  const r = await respuestaEntrante.run(store, () => responder(ctx, texto, { canal: 'whatsapp', idEvento: MessageSid }));
  guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, tipo: r.tipo, decision: r.decision, ms: r.ms });
  return { ctx, decision: r.decision, respuesta: r, mensajes: mensajesDe(r, store.salientes) };
}

export async function rutaEntrante(req, res) {
  const params = await leerFormulario(req);
  if (!firmaOk(req, '/whatsapp/entrante', params)) {
    log('aviso', 'WhatsApp entrante con firma inválida o sin TWILIO_AUTH_TOKEN/URL_PUBLICA: rechazado', { servicio: 'whatsapp' });
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('firma inválida');
  }
  const trabajo = atenderEntrante(params);
  const tarde = new Promise((ok) => setTimeout(() => ok(null), LIMITE_MS).unref());
  const a = await Promise.race([trabajo, tarde]);
  if (a) return responderXml(res, twiml(a.mensajes));
  // Pasó el límite: se cierra el webhook vacío y la respuesta sale por la API cuando esté.
  responderXml(res, twiml([]));
  const fin = await trabajo.catch((e) => ({ mensajes: [{ texto: 'No alcancé a responder. Vuelve a escribirme.' }], error: e.message }));
  for (const m of fin.mensajes) {
    try { await enviarWhatsApp({ to: params.From, body: m.texto, mediaUrl: m.media || undefined }); }
    catch (e) { log('error', `WhatsApp tardío falló: ${e.message}`, { servicio: 'whatsapp' }); }
  }
}

export async function rutaEstado(req, res) {
  const params = await leerFormulario(req);
  if (!firmaOk(req, '/whatsapp/estado', params)) { res.writeHead(403); return res.end(); }
  const { MessageSid, MessageStatus, ErrorCode, To } = params;
  guardarJsonl('whatsapp-estado.jsonl', { sid: MessageSid, estado: MessageStatus, error: ErrorCode || null, para: enmascarar(To) });
  if (ErrorCode) log('error', `WhatsApp ${MessageSid}: ${MessageStatus} (código Twilio ${ErrorCode})`, { servicio: 'whatsapp' });
  else log('info', `WhatsApp ${MessageSid}: ${MessageStatus}`, { servicio: 'whatsapp' });
  res.writeHead(204); res.end();
}
