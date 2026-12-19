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
import { resolverTelefono } from './pasarela.mjs';

export const TOPES_VOZ = { diaNumero: 5, diaTotal: 60 };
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

/** Llamada de alerta (C0). Sin montos ni datos personales en el texto (regla 5): eso lo arma quien llama. */
export async function llamarConAlerta({ destino, alerta, canal = '', hora = '', intento = 1 }, fetchImpl = fetch) {
  if (!vozLista()) throw new Error('faltan variables de voz');
  if (!cfg.urlPublica) throw new Error('falta URL_PUBLICA');
  const to = normalizar(destino);
  if (!/^\+\d{8,15}$/.test(to)) throw new Error('destino inválido');
  const id = crypto.randomUUID();
  await almacen.escribir(`voz/alertas/${id}.json`, { alerta: String(alerta).slice(0, 300), canal: String(canal || '').slice(0, 80), hora: String(hora || '').slice(0, 20), destino: to, intento, vence: Date.now() + VIGENCIA_ALERTA_MS }, { ttlDias: 1 });
  const k = encodeURIComponent(env('VOZ_SECRETO'));
  const form = new URLSearchParams({
    To: to, From: env('TWILIO_VOICE_FROM'), Url: `${cfg.urlPublica}/voz/saliente?k=${k}&id=${id}`, Method: 'POST', Timeout: '30', TimeLimit: '300',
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

export async function rutaVozEntrante(req, res, url) {
  if (!secretoOk(url)) { res.writeHead(403); return res.end(); }
  const p = await leerForm(req);
  const desde = normalizar(p.From);
  if (!vozLista()) return xml(res, twimlDecir('Hola, habla Alertín. Ahora no puedo conversar por teléfono. Escríbeme por WhatsApp a este mismo número.'));
  if (!(await vozDentroDelTope(desde))) return xml(res, twimlDecir('Hola, habla Alertín. Por hoy no puedo tomar más llamadas de este número. Escríbeme por WhatsApp.'));
  const quien = resolverTelefono(desde);
  log('info', `📞 Llamada entrante de ${enmascarar(desde)} (${quien.ok ? quien.ctx.cargo_nombre : 'visitante'})`, { servicio: 'voz' });
  guardarJsonl('llamadas.jsonl', { herramienta: 'voz.entrante', de: enmascarar(desde), acreditado: quien.ok, cargo: quien.ok ? quien.ctx.cargo : null });
  try {
    return xml(res, await twimlElevenLabs({ desde, hacia: env('TWILIO_VOICE_FROM'), direccion: 'inbound', variables: { tipo_llamada: 'entrante', alerta: 'ninguna', canal: 'ninguno', hora_alerta: 'sin hora' } }));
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
  const primer = `Hola, habla Alertín. Alerta${a.canal ? ` en ${a.canal}` : ''}: ${a.alerta}. ¿Quieres que te diga dónde es y qué hago?`;
  try {
    return xml(res, await twimlElevenLabs({ desde: env('TWILIO_VOICE_FROM'), hacia: a.destino, direccion: 'outbound', primerMensaje: primer, variables: { tipo_llamada: 'saliente_alerta', alerta: a.alerta, canal: a.canal || 'ninguno', hora_alerta: a.hora || 'ahora' } }));
  } catch (e) {
    log('error', `Voz saliente: ${e.message}`, { servicio: 'voz' });
    return xml(res, twimlDecir(`${primer.replace('¿Quieres que te diga dónde es y qué hago?', '')} Te mando el detalle por WhatsApp.`));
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
