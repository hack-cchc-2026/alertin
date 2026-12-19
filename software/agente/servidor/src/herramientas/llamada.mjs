// llamada.hacer: Twilio Voice llama al administrador de obra. Voz con ElevenLabs (mp3 servido en /audio/<id>.mp3 y
// reproducido con <Play>); si ElevenLabs falla o no hay URL_PUBLICA, TwiML <Say language="es-MX">. SIMULADO por defecto.
import { gastarCuota } from '../cuota-elevenlabs.mjs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { api } from '../../../whatsapp/twilio.mjs';
import { cfg, esTelefonoFicticio } from '../config.mjs';
import { log, guardarJsonl } from '../bitacora.mjs';
import { almacen, tipoAlmacen } from '../almacen.mjs';
import { vozLista, llamarConAlerta } from '../voz.mjs';

export const dirAudio = () => path.join(cfg.dirSalida, 'audio');
/** mp3 de una llamada por id: del disco de esta instancia o, en la nube, del almacén. */
export async function leerAudio(id) {
  const f = path.join(dirAudio(), `${id}.mp3`);
  if (fs.existsSync(f)) return fs.readFileSync(f);
  return tipoAlmacen() === 'nube' ? almacen.leerBinario(`audio/${id}.mp3`).catch(() => null) : null;
}
const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

/** Genera mp3 con ElevenLabs. Devuelve { id, archivo } o null si no está configurado o falla (timeout 4 s). */
export async function generarVoz(texto) {
  if (cfg.modo('voz') !== 'real') return null;
  if (!(await gastarCuota('tts')).ok) return null; // tope diario: la llamada usa la voz de Twilio
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(cfg.elevenVoz)}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text: texto, model_id: cfg.elevenModelo }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) throw new Error(`ElevenLabs ${r.status}`);
    const id = crypto.randomBytes(8).toString('hex');
    fs.mkdirSync(dirAudio(), { recursive: true });
    const archivo = path.join(dirAudio(), `${id}.mp3`);
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(archivo, buf);
    if (tipoAlmacen() === 'nube') await almacen.escribirBinario(`audio/${id}.mp3`, buf, { tipo: 'audio/mpeg', ttlDias: 1 }).catch(() => {});
    return { id, archivo };
  } catch (e) {
    log('aviso', `ElevenLabs no respondió (${e.message}): la llamada usa la voz de Twilio`, { servicio: 'voz' });
    return null;
  }
}

export function twiml(texto, audioId) {
  const voz = audioId && cfg.urlPublica ? `<Play>${xml(`${cfg.urlPublica}/audio/${audioId}.mp3`)}</Play>` : `<Say language="es-MX">${xml(texto)}</Say>`;
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${voz}<Pause length="1"/>${voz}</Response>`;
}

/**
 * Llamada conversacional (agente de voz ElevenLabs sobre el número Twilio), la de la prueba 3. La implementa
 * software/telefono/llamar.mjs → llamarConversacional({ destino, alerta, canal, hora }). Se usa solo con
 * LLAMADA_MODO=conversacional y sus variables; si no existe o falla, se cae a la llamada con mensaje fijo.
 */
const LLAMAR_CONVERSACIONAL = path.resolve(import.meta.dirname, '..', '..', '..', '..', 'telefono', 'llamar.mjs');
async function intentarConversacional({ destino, alerta, canal, hora }) {
  const vars = ['ELEVENLABS_API_KEY', 'ELEVENLABS_AGENT_ID', 'ELEVENLABS_PHONE_NUMBER_ID'];
  if ((process.env.LLAMADA_MODO || '').trim() !== 'conversacional' || !vars.every((k) => (process.env[k] || '').trim())) return null;
  if (!fs.existsSync(LLAMAR_CONVERSACIONAL)) { log('aviso', 'LLAMADA_MODO=conversacional pero falta software/telefono/llamar.mjs', { servicio: 'llamada' }); return null; }
  try {
    const { llamarConversacional } = await import(LLAMAR_CONVERSACIONAL);
    return await llamarConversacional({ destino, alerta, canal, hora });
  } catch (e) {
    log('aviso', `Llamada conversacional falló (${e.message}): va la llamada con mensaje fijo`, { servicio: 'llamada' });
    return null;
  }
}

export async function llamadaHacer({ para, nombre, mensaje, alerta = null, canal = null, hora = null }) {
  const t0 = Date.now();
  const destino = cfg.llamadaDestino || para;
  // 1.º la voz conversacional de la cuenta principal (la que usa hoy el número de la obra), 2.º la de software/telefono,
  // 3.º la llamada con mensaje fijo. Cualquiera que falle cae a la siguiente: la alerta siempre sale.
  if (vozLista() && destino && !esTelefonoFicticio(destino)) {
    try {
      const r = await llamarConAlerta({ destino, alerta: alerta || mensaje, canal, hora });
      const registro = { herramienta: 'llamada.hacer', modo: 'real', voz: 'conversacional', para: destino, nombre, mensaje, alerta, canal, call_sid: r.call_sid };
      log('ok', `Llamada conversacional a ${nombre} (${r.estado}) en ${Date.now() - t0} ms`, { servicio: 'llamada', modo: 'real' });
      return { ok: true, ...registro, ms: Date.now() - t0 };
    } catch (e) {
      log('aviso', `Voz conversacional falló (${e.message}): sigo con la llamada de respaldo`, { servicio: 'llamada' });
    }
  }
  if (cfg.modo('llamada') === 'real' && destino && !esTelefonoFicticio(destino)) {
    const conv = await intentarConversacional({ destino, alerta: alerta || mensaje, canal, hora });
    if (conv) {
      const registro = { herramienta: 'llamada.hacer', modo: 'real', voz: 'conversacional', para: destino, nombre, mensaje, alerta, canal };
      guardarJsonl('llamadas.jsonl', { ...registro, respuesta: conv });
      log('ok', `Llamada conversacional a ${nombre} en ${Date.now() - t0} ms`, { servicio: 'llamada', modo: 'real' });
      return { ok: true, ...registro, ms: Date.now() - t0 };
    }
  }
  const audio = await generarVoz(mensaje);
  const cuerpo = twiml(mensaje, audio?.id);
  const real = cfg.modo('llamada') === 'real' && destino && !esTelefonoFicticio(destino);
  const registro = { herramienta: 'llamada.hacer', modo: real ? 'real' : 'simulado', para: destino, nombre, mensaje, alerta, canal, voz: audio ? 'elevenlabs' : 'twilio-say', audio: audio ? `/audio/${audio.id}.mp3` : null };
  if (!real) {
    guardarJsonl('llamadas.jsonl', { ...registro, twiml: cuerpo });
    log('accion', `Llamada (simulada) a ${nombre} ${destino}: «${mensaje}»`, { servicio: 'llamada', modo: 'simulado', audio: registro.audio, ms: Date.now() - t0 });
    return { ok: true, ...registro, ms: Date.now() - t0 };
  }
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID;
    const r = await api(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, { method: 'POST', form: { To: destino, From: process.env.TWILIO_VOICE_FROM, Twiml: cuerpo } });
    guardarJsonl('llamadas.jsonl', { ...registro, call_sid: r.sid, estado: r.status });
    log('ok', `Llamando a ${nombre} (${r.status}) en ${Date.now() - t0} ms`, { servicio: 'llamada', modo: 'real', audio: registro.audio });
    return { ok: true, ...registro, call_sid: r.sid, ms: Date.now() - t0 };
  } catch (e) {
    log('error', `Llamada falló: ${e.message}${e.body?.code ? ` (código Twilio ${e.body.code})` : ''}`, { servicio: 'llamada' });
    return { ok: false, ...registro, error: e.message, ms: Date.now() - t0 };
  }
}
