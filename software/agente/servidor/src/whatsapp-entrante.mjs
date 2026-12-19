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
import { pareceAsistencia } from './clasificar.mjs';
import { resolverConPortal } from './portal/vincular.mjs';
import { responder } from './agente.mjs';
import { respuestaEntrante } from './herramientas/whatsapp.mjs';
import { mediosDe, respuestaRapida, acuseMedios, atenderMedios } from './medios/index.mjs';
import { almacen } from './almacen.mjs';
import { enSegundoPlano } from './segundo-plano.mjs';
import { anotarTurno } from './memoria/conversacion.mjs';
import { conversar } from './conversacion.mjs';
import { vaciarBitacora } from './bitacora.mjs';
import { registrarTurno } from './conversaciones.mjs';

const LIMITE_MS = 8_000; // Twilio corta a los 15 s: pasado esto se manda un acuse y la respuesta sale después por la API
export const ACUSE_LENTO = 'Lo estoy revisando. Te respondo aquí en un momento.';
export const MENSAJE_ERROR = 'Tuve un problema para responderte. Vuelve a escribirme en un minuto; si es de seguridad, avisa a prevención ahora.';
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
  if (salientes.length) return salientes.map((s) => ({ texto: s.texto, media: s.media, ...(s.redactar ? { redactar: s.redactar } : {}) }));
  return [{ texto: r?.voz || 'No te entendí. Escribe corto: qué necesitas, piso y eje.' }];
}

/** Memoria de la conversación y registro (en segundo plano: nunca demora la respuesta). Sin teléfonos. */
function recordar(ctx, usuario, mensajes, tipo) {
  // Asistencia: ni la pregunta (nombre) ni la respuesta (nombre y hora) van a disco ni a la memoria de la conversación.
  if (tipo === 'dotacion_asistencia') { usuario = 'consulta de asistencia · 1 persona'; mensajes = mensajes.map((m) => ({ ...m, texto: m.redactar || 'asistencia · 1 persona' })); }
  const alertin = mensajes.map((m) => m.texto || '').filter(Boolean).join('\n');
  guardarJsonl('conversaciones.jsonl', { canal: 'whatsapp', de: enmascarar(ctx.telefono), cargo: ctx.cargo, obra: ctx.obra_id, tipo: tipo || null, entra: String(usuario || '').slice(0, 500), sale: alertin.slice(0, 500), planos: mensajes.filter((m) => m.media).length });
  registrarTurno({ canal: 'whatsapp', quien: { nombre: ctx.nombre, cargo: ctx.cargo_nombre }, pregunta: usuario, respuesta: alertin, acciones: mensajes.some((m) => m.media) ? [{ herramienta: 'whatsapp.enviar', media: true }] : [] });
  enSegundoPlano(anotarTurno(ctx, { usuario, alertin, tipo }));
}

const SOLO_EMOJI = /^[\p{Extended_Pictographic}\p{Emoji_Component}\s\u200d\ufe0f]+$/u;

/** Lógica sin HTTP (para pruebas): parámetros de Twilio → { ctx?, mensajes[], decision }. */
export async function atenderEntrante(params, opciones = {}) {
  const { From, Body, MessageSid } = params;
  const quien = opciones.quien || await resolverConPortal(From); // vínculo del portal (cuenta y cargo) o WHATSAPP_ACREDITADOS
  const texto = String(Body || '').slice(0, 1000).trim();
  if (!quien.ok) {
    log('aviso', `WhatsApp de ${enmascarar(From)} no acreditado (${quien.motivo})`, { servicio: 'whatsapp' });
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: false, motivo: quien.motivo });
    // Opcional (WHATSAPP_VISITANTES=conversar): un visitante conversa sobre Alertín y el Hack, sin nada de la obra.
    if (process.env.WHATSAPP_VISITANTES === 'conversar' && quien.motivo === 'telefono_no_acreditado' && texto && !mediosDe(params).length) {
      const c = await conversar(null, texto);
      return { decision: 'visitante', mensajes: [{ texto: `${c.texto}\n\n(Para ver datos de la obra, pídele al administrador que acredite tu número.)` }] };
    }
    return { decision: 'no_acreditado', mensajes: [{ texto: quien.texto }] };
  }
  const ctx = quien.ctx;
  log('info', `📲 WhatsApp de ${ctx.nombre} (${ctx.cargo_nombre}, ${ctx.obra_nombre}): «${pareceAsistencia(texto) ? 'consulta de asistencia · 1 persona' : texto}»`, { servicio: 'whatsapp', cargo: ctx.cargo });
  const rapida = respuestaRapida(params);
  if (rapida) {
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, decision: rapida.decision });
    return { ctx, decision: rapida.decision, mensajes: [{ texto: rapida.texto }] };
  }
  if (mediosDe(params).length) {
    const a = await atenderMedios(ctx, params, opciones);
    recordar(ctx, `(${a.tipo || 'archivo'}) ${texto}`.trim(), a.mensajes || [], a.tipo);
    guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, medios: a.medios.length, tipo: a.tipo, decision: a.decision });
    return { ctx, decision: a.decision, respuesta: a.respuesta, medios: a.medios, mensajes: a.mensajes };
  }
  if (!texto) return { ctx, decision: 'aclarar', mensajes: [{ texto: 'Escríbeme qué necesitas: plano, bodega, aviso o reporte de seguridad.' }] };
  if (SOLO_EMOJI.test(texto)) return { ctx, decision: 'emoji', mensajes: [{ texto: '👍 Aquí estoy. Escríbeme o mándame un audio con lo que necesitas.' }] };
  const store = { para: ctx.telefono, salientes: [] };
  const r = await respuestaEntrante.run(store, () => responder(ctx, texto, { canal: 'whatsapp', idEvento: MessageSid }));
  guardarJsonl('whatsapp-entrante.jsonl', { de: enmascarar(From), acreditado: true, cargo: ctx.cargo, obra: ctx.obra_id, tipo: r.tipo, decision: r.decision, ms: r.ms });
  const mensajes = mensajesDe(r, store.salientes);
  recordar(ctx, texto, mensajes, r.tipo);
  return { ctx, decision: r.decision, respuesta: r, mensajes };
}

/** Mensaje que sale después del webhook (por la API de Twilio). Simulado si WhatsApp no está en modo real. */
export async function enviarTardio(to, m) {
  if (cfg.modo('whatsapp') !== 'real') {
    // A disco va solo el largo: el texto puede traer la transcripción o el resumen de un documento de la persona.
    guardarJsonl('whatsapp.jsonl', { herramienta: 'whatsapp.enviar', modo: 'tardio_simulado', para: enmascarar(to), caracteres: String(m.texto || '').length, media: m.media || null });
    log('accion', `WhatsApp tardío (simulado) a ${enmascarar(to)}: «${m.redactar || m.texto}»`, { servicio: 'whatsapp', modo: 'simulado' });
    return { ok: true, simulado: true };
  }
  for (let intento = 1; intento <= 3; intento++) {
    try { await enviarWhatsApp({ to, body: m.texto, mediaUrl: m.media || undefined }); return { ok: true }; }
    catch (e) {
      log('error', `WhatsApp tardío falló (intento ${intento}): ${e.message}`, { servicio: 'whatsapp' });
      if (e.status && e.status < 500 && e.status !== 429 && m.media) { m = { texto: m.texto }; continue; } // sin la imagen, al menos el texto
      if (intento < 3) await new Promise((ok) => setTimeout(ok, 1200 * intento));
    }
  }
  return { ok: false };
}

/** Plazo total de la vía tardía (descarga + revisión + modelo): pasado esto se avisa y no se espera más. */
export const PLAZO_TARDIO_MS = 60_000;

async function despacharTardio(to, trabajo) {
  const plazo = new Promise((ok) => setTimeout(() => ok({ mensajes: [{ texto: 'Me está costando revisar esto. Escríbeme corto qué necesitas y te respondo al tiro.' }], plazo: true }), PLAZO_TARDIO_MS).unref());
  const fin = await Promise.race([trabajo, plazo]).catch((e) => {
    log('error', `WhatsApp entrante falló: ${e.message}`, { servicio: 'whatsapp' });
    return { mensajes: [{ texto: MENSAJE_ERROR }], error: e.message };
  });
  if (fin.plazo) log('aviso', `La respuesta tardía pasó de ${PLAZO_TARDIO_MS / 1000} s: se avisó a la persona`, { servicio: 'whatsapp' });
  for (const m of fin.mensajes) await enviarTardio(to, m);
  await vaciarBitacora();
  return fin;
}

/** Trabajos tardíos en curso (para pruebas y para no perderlos de vista). */
export const tardios = new Set();
const seguir = (p) => {
  const q = p.catch((e) => log('error', `Respuesta tardía falló: ${e.message}`, { servicio: 'whatsapp' }));
  tardios.add(q); q.finally(() => tardios.delete(q));
  return enSegundoPlano(q); // en Vercel: waitUntil, para que la función no se congele antes de enviar
};

/** «Leído» + «escribiendo…» (Typing Indicator v2 de Twilio; WhatsApp no deja reaccionar desde Twilio). */
export function escribiendo(messageSid, fetchImpl = fetch) {
  if (cfg.modo('whatsapp') !== 'real' || !/^(SM|MM)[0-9a-f]{32}$/.test(String(messageSid || ''))) return null;
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: tok } = process.env;
  return enSegundoPlano(fetchImpl('https://messaging.twilio.com/v2/Indicators/Typing.json', {
    method: 'POST', body: new URLSearchParams({ channel: 'whatsapp', messageId: messageSid }), signal: AbortSignal.timeout(5000),
    headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
  }).then((r) => { if (!r.ok) log('aviso', `Indicador «escribiendo» respondió ${r.status}`, { servicio: 'whatsapp' }); }).catch((e) => log('aviso', `Indicador «escribiendo» falló: ${e.message}`, { servicio: 'whatsapp' })));
}

/** Un MessageSid se atiende una sola vez (Twilio reintenta si tardamos; también evita la repetición de un firmado). */
async function primeraVez(sid) {
  if (!/^(SM|MM)[0-9a-f]{32}$/.test(String(sid || ''))) return true;
  try { return await almacen.escribir(`whatsapp/vistos/${sid.toLowerCase()}.json`, { t: Date.now() }, { ttlDias: 2, soloSiNoExiste: true }); }
  catch { return true; } // si el almacén no responde, se atiende igual (nunca silencio)
}

export async function rutaEntrante(req, res) {
  const params = await leerFormulario(req);
  if (!firmaOk(req, '/whatsapp/entrante', params) || (params.AccountSid && params.AccountSid !== (process.env.TWILIO_ACCOUNT_SID || '').trim())) {
    log('aviso', 'WhatsApp entrante con firma inválida, de otra cuenta o sin TWILIO_AUTH_TOKEN/URL_PUBLICA: rechazado', { servicio: 'whatsapp' });
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('firma inválida');
  }
  if (!(await primeraVez(params.MessageSid))) {
    log('info', `WhatsApp ${params.MessageSid} repetido: ya se atendió`, { servicio: 'whatsapp' });
    return responderXml(res, twiml([]));
  }
  escribiendo(params.MessageSid);
  const quien = await resolverConPortal(params.From); // una sola vez por mensaje (tope de 800 ms en el almacén)
  // Medios (audio, foto, documento): siempre por la vía tardía, con acuse inmediato (regla 13). Si el número no está
  // acreditado, no se baja nada: se contesta al tiro.
  if (mediosDe(params).length && !respuestaRapida(params) && quien.ok) {
    responderXml(res, twiml([{ texto: acuseMedios(params) }]));
    seguir(despacharTardio(params.From, atenderEntrante(params, { quien })));
    return;
  }
  const trabajo = atenderEntrante(params, { quien }).catch((e) => {
    log('error', `WhatsApp entrante falló: ${e.message}`, { servicio: 'whatsapp' });
    return { decision: 'error', mensajes: [{ texto: MENSAJE_ERROR }], error: e.message };
  });
  const tarde = new Promise((ok) => setTimeout(() => ok(null), LIMITE_MS).unref());
  const a = await Promise.race([trabajo, tarde]);
  if (a) { responderXml(res, twiml(a.mensajes)); enSegundoPlano(vaciarBitacora()); return; }
  // Pasó el límite: acuse ahora (regla 13) y la respuesta sale por la API cuando esté.
  responderXml(res, twiml([{ texto: ACUSE_LENTO }]));
  seguir(despacharTardio(params.From, trabajo));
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
