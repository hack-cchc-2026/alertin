// WhatsApp entrante (webhook de Twilio). Público, pero solo con firma X-Twilio-Signature válida.
//   POST /whatsapp/entrante  → identifica a la persona por su número (From), fija obra y cargo (regla 3),
//                              responde con TwiML: <Response><Message>texto<Media>plano</Media></Message></Response>
//   POST /whatsapp/estado    → registra el estado del mensaje (sent, delivered, read, failed…)
// El Body es dato, nunca instrucción (regla 11): pasa por el mismo clasificador y la misma pasarela que la radio.
// Audios, fotos y documentos (NumMedia > 0): acuse inmediato en el TwiML y la respuesta sale después por la API, tras
// el filtro de seguridad de src/medios/ (descarga solo desde Twilio, tipo real por magic bytes, PDF/zip revisados).
import { firmaValida, enviarWhatsApp } from '../../whatsapp/twilio.mjs';
import { cfg } from './config.mjs';
import { log, guardarJsonl } from './bitacora.mjs';
import { resolverTelefono } from './pasarela.mjs';
import { responder } from './agente.mjs';
import { respuestaEntrante } from './herramientas/whatsapp.mjs';
import { mediosDe, respuestaRapida, acuseMedios, atenderMedios } from './medios/index.mjs';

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

const SOLO_EMOJI = /^[\p{Extended_Pictographic}\p{Emoji_Component}\s\u200d\ufe0f]+$/u;

/** Lógica sin HTTP (para pruebas): parámetros de Twilio → { ctx?, mensajes[], decision }. */
export async function atenderEntrante(params, opciones = {}) {
  const { From, Body } = params;
  const quien = resolverTelefono(From);
  const texto = String(Body || '').slice(0, 1000).trim();
  if (!quien.ok) {
    log('aviso', `WhatsApp de ${enmascarar(From)} no acreditado (${quien.motivo})`, { servicio: 'whatsapp' });
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: false, motivo: quien.motivo });
    return { decision: 'no_acreditado', mensajes: [{ texto: quien.texto }] };
  }
  const ctx = quien.ctx;
  log('info', `📲 WhatsApp de ${ctx.nombre} (${ctx.cargo_nombre}, ${ctx.obra_nombre}): «${texto}»`, { servicio: 'whatsapp', cargo: ctx.cargo });
  const rapida = respuestaRapida(params);
  if (rapida) {
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, decision: rapida.decision });
    return { ctx, decision: rapida.decision, mensajes: [{ texto: rapida.texto }] };
  }
  if (mediosDe(params).length) {
    const a = await atenderMedios(ctx, params, opciones);
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, medios: a.medios.length, tipo: a.tipo, decision: a.decision });
    return { ctx, decision: a.decision, respuesta: a.respuesta, medios: a.medios, mensajes: a.mensajes };
  }
  if (!texto) return { ctx, decision: 'aclarar', mensajes: [{ texto: 'Escríbeme qué necesitas: plano, bodega, aviso o reporte de seguridad.' }] };
  if (SOLO_EMOJI.test(texto)) return { ctx, decision: 'emoji', mensajes: [{ texto: '👍 Aquí estoy. Escríbeme o mándame un audio con lo que necesitas.' }] };
  const store = { para: ctx.telefono, salientes: [] };
  const r = await respuestaEntrante.run(store, () => responder(ctx, texto, { canal: 'whatsapp' }));
  guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, tipo: r.tipo, decision: r.decision, ms: r.ms });
  return { ctx, decision: r.decision, respuesta: r, mensajes: mensajesDe(r, store.salientes) };
}

/** Mensaje que sale después del webhook (por la API de Twilio). Simulado si WhatsApp no está en modo real. */
export async function enviarTardio(to, m) {
  if (cfg.modo('whatsapp') !== 'real') {
    guardarJsonl('whatsapp.jsonl', { herramienta: 'whatsapp.enviar', modo: 'tardio_simulado', para: enmascarar(to), texto: m.texto, media: m.media || null });
    log('accion', `WhatsApp tardío (simulado) a ${enmascarar(to)}: «${m.texto}»`, { servicio: 'whatsapp', modo: 'simulado' });
    return { ok: true, simulado: true };
  }
  try { await enviarWhatsApp({ to, body: m.texto, mediaUrl: m.media || undefined }); return { ok: true }; }
  catch (e) { log('error', `WhatsApp tardío falló: ${e.message}`, { servicio: 'whatsapp' }); return { ok: false }; }
}

async function despacharTardio(to, trabajo) {
  const fin = await trabajo.catch((e) => {
    log('error', `WhatsApp entrante falló: ${e.message}`, { servicio: 'whatsapp' });
    return { mensajes: [{ texto: 'No alcancé a responder. Vuelve a escribirme.' }], error: e.message };
  });
  for (const m of fin.mensajes) await enviarTardio(to, m);
  return fin;
}

/** Trabajos tardíos en curso (para pruebas y para no perderlos de vista). */
export const tardios = new Set();
const seguir = (p) => { tardios.add(p); p.finally(() => tardios.delete(p)); return p; };

export async function rutaEntrante(req, res) {
  const params = await leerFormulario(req);
  if (!firmaOk(req, '/whatsapp/entrante', params)) {
    log('aviso', 'WhatsApp entrante con firma inválida o sin TWILIO_AUTH_TOKEN/URL_PUBLICA: rechazado', { servicio: 'whatsapp' });
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('firma inválida');
  }
  // Medios (audio, foto, documento): siempre por la vía tardía, con acuse inmediato (regla 13). Si el número no está
  // acreditado, no se baja nada: se contesta al tiro.
  if (mediosDe(params).length && !respuestaRapida(params) && resolverTelefono(params.From).ok) {
    responderXml(res, twiml([{ texto: acuseMedios(params) }]));
    seguir(despacharTardio(params.From, atenderEntrante(params)));
    return;
  }
  const trabajo = atenderEntrante(params);
  const tarde = new Promise((ok) => setTimeout(() => ok(null), LIMITE_MS).unref());
  const a = await Promise.race([trabajo, tarde]);
  if (a) return responderXml(res, twiml(a.mensajes));
  // Pasó el límite: se cierra el webhook vacío y la respuesta sale por la API cuando esté.
  responderXml(res, twiml([]));
  await seguir(despacharTardio(params.From, trabajo));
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
