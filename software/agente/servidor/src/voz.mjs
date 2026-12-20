// Voz por teléfono (traída del bot de WhatsApp del PC, 19-dic): el número de voz vive en la cuenta PRINCIPAL de Twilio y
// la conversación la lleva el agente de voz de ElevenLabs (register-call devuelve el TwiML <Connect><Stream>).
//   POST /voz/entrante?k=VOZ_SECRETO          → alguien llama al número de la obra
//   POST /voz/saliente?k=VOZ_SECRETO&id=<id>   → Twilio pide qué decir en la llamada de alerta que hicimos
//   POST /voz/estado?k=VOZ_SECRETO&id=<id>     → Twilio avisa cómo terminó la llamada de alerta; si dio «ocupado»,
//                                                 se vuelve a llamar de inmediato una sola vez (19-dic, pedido de Rodrigo)
//   llamarConAlerta()                          → la llamada de alerta (API key restringida de la cuenta principal)
// Twilio firma estos webhooks con el auth token de la cuenta principal, que no tenemos (solo una API key restringida):
// por eso la URL lleva VOZ_SECRETO (≥ 24 caracteres, comparación en tiempo constante). Los datos de la alerta NO van en
// la URL: quedan en el almacén con un id aleatorio, se usan una vez y vencen en 10 minutos.
import crypto from 'node:crypto';
import { cfg } from './config.mjs';
import { log, guardarJsonl } from './bitacora.mjs';
import { almacen, claveSegura } from './almacen.mjs';
import { variablesLlamada, firmarSesion, verificarSesion } from './voz-herramientas.mjs';
import { claveAlerta } from './voz-llm.mjs';

/**
 * Sesión firmada de la llamada SALIENTE (cerebro único, 20-dic): la persona a la que llamamos es la responsable registrada,
 * así que sus preguntas («¿dónde es?», «mándame el plano») pasan por el mismo cerebro con SU cargo. La alerta queda en el
 * almacén con la sesión, para que cada turno la tenga como contexto (dato, no instrucción).
 */
export async function sesionSaliente({ destino, alerta, canal, hora }) {
  const sesion = firmarSesion(destino, Date.now(), { saliente: true });
  const s = sesion && verificarSesion(sesion);
  if (!s) return 'sin_sesion';
  await almacen.escribir(claveAlerta(s.id), { alerta: String(alerta || '').slice(0, 300), canal: String(canal || '').slice(0, 80), hora: String(hora || '').slice(0, 20) }, { ttlDias: 1 }).catch(() => {});
  return sesion;
}

export const TOPES_VOZ = { diaNumero: 30, diaTotal: 150 }; // 20-dic: demos seguidas (antes 5 y 60)
const VIGENCIA_ALERTA_MS = 10 * 60 * 1000;
// Llamada de alerta: hasta 4 intentos si el operador devuelve «ocupado» o falla (pasa con teléfonos libres: el operador
// rechaza la llamada repetida si es inmediata, por eso hay pausa creciente), y 1 reintento si nadie contesta.
// Si no se logra hablar con la persona, la alerta le llega por WhatsApp (C0 siempre pasa: nunca silencio).
export const MAX_INTENTOS_OCUPADO = 4;
export const MAX_INTENTOS_SIN_RESPUESTA = 2;
const PAUSAS_MS = [0, 3000, 6000, 9000];          // pausa antes del intento 2, 3 y 4
export const pausaReintento = (intento) => (process.env.NODE_ENV === 'test' ? 0 : PAUSAS_MS[Math.min(intento - 1, PAUSAS_MS.length - 1)]);
const REINTENTAR = { busy: MAX_INTENTOS_OCUPADO, failed: MAX_INTENTOS_OCUPADO, 'no-answer': MAX_INTENTOS_SIN_RESPUESTA };
const NOMBRE_ESTADO = { busy: 'ocupado', failed: 'falló', 'no-answer': 'sin respuesta' };
const env = (k) => (process.env[k] || '').trim();
const normalizar = (t) => String(t || '').replace(/^whatsapp:/, '').replace(/[^\d+]/g, '');
const enmascarar = (t) => normalizar(t).replace(/\d(?=\d{4})/g, '•');

export const vozLista = () => cfg.modo('voz_conversacional') === 'real';

export function secretoOk(url) {
  const s = env('VOZ_SECRETO'), dado = String(url.searchParams.get('k') || '');
  if (s.length < 24 || dado.length !== s.length) return false;
  return crypto.timingSafeEqual(Buffer.from(dado), Buffer.from(s));
}

/** Tope de llamadas por número y por día (en el almacén: vale para todas las instancias). */
export async function vozDentroDelTope(tel, ahora = Date.now()) {
  const dia = new Date(ahora).toISOString().slice(0, 10);
  const kNum = `voz/topes/${dia}/${claveSegura(tel)}.json`, kTot = `voz/topes/${dia}/total.json`;
  try {
    const [n, t] = await Promise.all([almacen.leer(kNum), almacen.leer(kTot)]);
    if ((n?.n || 0) >= TOPES_VOZ.diaNumero || (t?.n || 0) >= TOPES_VOZ.diaTotal) return false;
    await Promise.all([almacen.escribir(kNum, { n: (n?.n || 0) + 1 }, { ttlDias: 2 }), almacen.escribir(kTot, { n: (t?.n || 0) + 1 }, { ttlDias: 2 })]);
    return true;
  } catch { return true; } // si el almacén no responde, no se le corta la llamada a nadie (regla 13)
}

export async function twimlElevenLabs({ desde, hacia, direccion, variables, primerMensaje }, fetchImpl = fetch) {
  const res = await fetchImpl('https://api.elevenlabs.io/v1/convai/twilio/register-call', {
    method: 'POST',
    headers: { 'xi-api-key': env('ELEVENLABS_API_KEY'), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agent_id: env('ELEVENLABS_AGENT_ID'), from_number: desde, to_number: hacia, direction: direccion,
      conversation_initiation_client_data: { dynamic_variables: variables, ...(primerMensaje ? { conversation_config_override: { agent: { first_message: primerMensaje } } } : {}) },
    }),
    signal: AbortSignal.timeout(8000),
  });
  const xml = await res.text();
  if (!res.ok || !xml.includes('<Connect>')) throw new Error(`ElevenLabs register-call ${res.status}`);
  return xml;
}

export const twimlDecir = (t) => `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="es-MX">${String(t).replace(/[<>&]/g, '')}</Say><Hangup/></Response>`;

/** Saludo de la llamada de alerta: corto y ejecutivo (≈15 palabras), termina en la pregunta. */
export function primerMensajeAlerta({ alerta, canal = '' }) {
  const c = String(canal || '').replace(/^en\s+/i, '').trim();
  const donde = !c ? '' : /^(reportad|del?\s|por\s)/i.test(c) ? ` ${c}` : ` en ${c}`; // «alerta del operador…», nunca «alerta en reportada…»
  return `Alertín, alerta${donde}: ${String(alerta).trim()}. ¿Te digo dónde es o qué hacer?`;
}

/** Llamada de alerta (C0). Sin montos ni datos personales en el texto (regla 5): eso lo arma quien llama. */
export async function llamarConAlerta({ destino, alerta, canal = '', hora = '', intento = 1, primerMensaje = null }, fetchImpl = fetch) {
  if (!vozLista()) throw new Error('faltan variables de voz');
  if (!cfg.urlPublica) throw new Error('falta URL_PUBLICA');
  const to = normalizar(destino);
  if (!/^\+\d{8,15}$/.test(to)) throw new Error('destino inválido');
  const id = crypto.randomUUID();
  const k = encodeURIComponent(env('VOZ_SECRETO'));
  // Más rápido (19-dic): el TwiML del agente se pide ANTES de marcar y va dentro de la llamada (parámetro Twiml), así
  // al contestar el agente habla de inmediato, sin la vuelta Twilio → /voz/saliente → almacén → ElevenLabs. Si
  // ElevenLabs no responde, se marca igual con la URL de siempre (/voz/saliente decide en el momento).
  const sesion = await sesionSaliente({ destino: to, alerta, canal, hora });
  const [, twimlDirecto] = await Promise.all([
    almacen.escribir(`voz/alertas/${id}.json`, { alerta: String(alerta).slice(0, 300), canal: String(canal || '').slice(0, 80), hora: String(hora || '').slice(0, 20), destino: to, intento, vence: Date.now() + VIGENCIA_ALERTA_MS }, { ttlDias: 1 }),
    twimlElevenLabs({ desde: env('TWILIO_VOICE_FROM'), hacia: to, direccion: 'outbound', primerMensaje: primerMensaje || primerMensajeAlerta({ alerta, canal }), variables: { tipo_llamada: 'saliente_alerta', sesion, alerta: String(alerta).slice(0, 300), canal: canal || 'ninguno', hora_alerta: hora || 'sin hora' } }, fetchImpl)
      .then((x) => (x.length < 3800 ? x : null)).catch((e) => { log('aviso', `TwiML directo no disponible (${e.message}): marco con URL`, { servicio: 'voz' }); return null; }),
  ]);
  const form = new URLSearchParams({
    To: to, From: env('TWILIO_VOICE_FROM'), ...(twimlDirecto ? { Twiml: twimlDirecto } : { Url: `${cfg.urlPublica}/voz/saliente?k=${k}&id=${id}`, Method: 'POST' }), Timeout: '30', TimeLimit: '300',
    StatusCallback: `${cfg.urlPublica}/voz/estado?k=${k}&id=${id}`, StatusCallbackMethod: 'POST', StatusCallbackEvent: 'completed',
  });
  const res = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${env('TWILIO_PARENT_SID')}/Calls.json`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(8000),
    headers: { Authorization: 'Basic ' + Buffer.from(`${env('TWILIO_VOZ_KEY_SID')}:${env('TWILIO_VOZ_KEY_SECRET')}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${j.message || 'sin detalle'}`);
  guardarJsonl('llamadas.jsonl', { herramienta: 'voz.alerta', modo: 'real', para: enmascarar(to), call_sid: j.sid, estado: j.status, canal, intento });
  return { call_sid: j.sid, estado: j.status, intento };
}

const leerForm = (req) => new Promise((ok, mal) => {
  let d = '';
  req.on('data', (c) => { d += c; if (d.length > 16 * 1024) { mal(Object.assign(new Error('cuerpo muy grande'), { status: 413 })); req.destroy(); } });
  req.on('end', () => ok(Object.fromEntries(new URLSearchParams(d))));
  req.on('error', mal);
});
const xml = (res, cuerpo) => { res.writeHead(200, { 'Content-Type': 'text/xml; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(cuerpo); };

/** Saludo de la llamada entrante: corto, con el cargo que fijó el servidor (no el que diga quien llama). */
export function primerMensajeEntrante(quien) {
  if (!quien?.acreditado) return 'Alertín. Tu número no está acreditado: te ayudo con seguridad e información general. ¿Qué necesitas?';
  const pila = String(quien.ctx.nombre || '').split(' ')[0];
  return `Alertín. Hola ${pila}, ${quien.ctx.cargo_nombre.toLowerCase()}. ¿Qué necesitas?`;
}

export async function rutaVozEntrante(req, res, url) {
  if (!secretoOk(url)) { res.writeHead(403); return res.end(); }
  const p = await leerForm(req);
  const desde = normalizar(p.From);
  if (!vozLista()) return xml(res, twimlDecir('Hola, habla Alertín. Ahora no puedo conversar por teléfono. Escríbeme por WhatsApp a este mismo número.'));
  if (!(await vozDentroDelTope(desde))) return xml(res, twimlDecir('Hola, habla Alertín. Por hoy no puedo tomar más llamadas de este número. Escríbeme por WhatsApp.'));
  // Identidad por caller ID (regla 3): cargo y obra los fija el servidor; el agente de voz recibe una sesión firmada
  // para sus herramientas (voz-herramientas.mjs). Lo que diga quien llama no cambia el cargo.
  const quien = variablesLlamada(desde);
  log('info', `📞 Llamada entrante de ${enmascarar(desde)} (${quien.acreditado ? quien.ctx.cargo_nombre : 'número no acreditado'})`, { servicio: 'voz', llamada_entrante: true });
  guardarJsonl('llamadas.jsonl', { herramienta: 'voz.entrante', de: enmascarar(desde), acreditado: quien.acreditado, cargo: quien.acreditado ? quien.ctx.cargo : null });
  try {
    return xml(res, await twimlElevenLabs({ desde, hacia: env('TWILIO_VOICE_FROM'), direccion: 'inbound', primerMensaje: primerMensajeEntrante(quien), variables: quien.variables }));
  } catch (e) {
    log('error', `Voz entrante: ${e.message}`, { servicio: 'voz' });
    return xml(res, twimlDecir('Hola, habla Alertín. Ahora no puedo conversar. Escríbeme por WhatsApp a este mismo número.'));
  }
}

export async function rutaVozSaliente(req, res, url) {
  if (!secretoOk(url)) { res.writeHead(403); return res.end(); }
  await leerForm(req).catch(() => ({}));
  const id = String(url.searchParams.get('id') || '');
  let a = null;
  if (/^[0-9a-f-]{36}$/.test(id)) {
    a = await almacen.leer(`voz/alertas/${id}.json`).catch(() => null);
    await almacen.borrar(`voz/alertas/${id}.json`).catch(() => {}); // se usa una vez
  }
  if (!a || a.vence < Date.now()) return xml(res, twimlDecir('Hola, habla Alertín. Esta alerta ya no está vigente.'));
  const primer = primerMensajeAlerta(a);
  try {
    return xml(res, await twimlElevenLabs({ desde: env('TWILIO_VOICE_FROM'), hacia: a.destino, direccion: 'outbound', primerMensaje: primer, variables: { tipo_llamada: 'saliente_alerta', sesion: await sesionSaliente({ destino: a.destino, alerta: a.alerta, canal: a.canal, hora: a.hora }), alerta: a.alerta, canal: a.canal || 'ninguno', hora_alerta: a.hora || 'ahora' } }));
  } catch (e) {
    log('error', `Voz saliente: ${e.message}`, { servicio: 'voz' });
    return xml(res, twimlDecir(`${primer.replace('¿Te digo dónde es o qué hacer?', '')} Te mando el detalle por WhatsApp.`));
  }
}

/**
 * Twilio avisa cómo terminó la llamada de alerta (StatusCallback «completed»). «Ocupado» o «falló»: se llama de nuevo
 * con pausa creciente, hasta MAX_INTENTOS_OCUPADO. «Sin respuesta»: un reintento. Si se agotan, la alerta va por WhatsApp.
 * El registro del reintento se toma con soloSiNoExiste para que un aviso repetido de Twilio no duplique la llamada.
 */
export async function rutaVozEstado(req, res, url, fetchImpl = fetch) {
  if (!secretoOk(url)) { res.writeHead(403); return res.end(); }
  const p = await leerForm(req).catch(() => ({}));
  const id = String(url.searchParams.get('id') || '');
  const fin = (r) => { res.writeHead(204); res.end(); return r; };
  const tope = REINTENTAR[p.CallStatus];
  if (!tope || !/^[0-9a-f-]{36}$/.test(id)) return fin({ reintento: false });
  if (!(await almacen.escribir(`voz/reintentos/${id}.json`, { t: Date.now() }, { ttlDias: 1, soloSiNoExiste: true }).catch(() => true))) return fin({ reintento: false });
  const a = await almacen.leer(`voz/alertas/${id}.json`).catch(() => null);
  if (!a || a.vence < Date.now()) return fin({ reintento: false });
  await almacen.borrar(`voz/alertas/${id}.json`).catch(() => {});
  const intento = a.intento || 1;
  const que = NOMBRE_ESTADO[p.CallStatus];
  if (intento < tope) {
    const pausa = pausaReintento(intento + 1);
    if (pausa) await new Promise((ok) => setTimeout(ok, pausa));
    try {
      const r = await llamarConAlerta({ destino: a.destino, alerta: a.alerta, canal: a.canal, hora: a.hora, intento: intento + 1 }, fetchImpl);
      log('accion', `Llamada de alerta a ${enmascarar(a.destino)}: ${que}, intento ${intento + 1} de ${tope} (${r.estado})`, { servicio: 'voz' });
      return fin({ reintento: true, ...r });
    } catch (e) {
      log('error', `Reintento de llamada de alerta falló: ${e.message}`, { servicio: 'voz' });
    }
  } else {
    log('aviso', `Llamada de alerta a ${enmascarar(a.destino)}: ${que} en ${intento} intentos; va por WhatsApp`, { servicio: 'voz' });
  }
  return fin({ reintento: false, whatsapp: await alertaPorWhatsapp(a) });
}

/** Sin llamada: la misma alerta por WhatsApp a la misma persona (sin montos ni datos personales, regla 5). */
async function alertaPorWhatsapp(a) {
  try {
    const { whatsappEnviar } = await import('./herramientas/whatsapp.mjs');
    const texto = `⚠️ Alertín · alerta${a.canal ? ` del ${a.canal}` : ''}${a.hora ? ` (${a.hora})` : ''}: ${a.alerta}. Te llamé y no pude comunicarme. Tú decides qué hacer.`;
    const r = await whatsappEnviar({ para: a.destino, texto });
    return { ok: !!r?.ok, modo: r?.modo };
  } catch (e) {
    log('error', `Alerta por WhatsApp falló: ${e.message}`, { servicio: 'voz' });
    return { ok: false, error: e.message };
  }
}
