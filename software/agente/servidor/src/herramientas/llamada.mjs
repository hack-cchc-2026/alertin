// llamada.hacer: Twilio Voice llama al administrador de obra. Voz con ElevenLabs (mp3 servido en /audio/<id>.mp3 y
// reproducido con <Play>); si ElevenLabs falla o no hay URL_PUBLICA, TwiML <Say language="es-MX">. SIMULADO por defecto.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { api } from '../../../whatsapp/twilio.mjs';
import { cfg, esTelefonoFicticio } from '../config.mjs';
import { log, guardarJsonl } from '../bitacora.mjs';

export const dirAudio = () => path.join(cfg.dirSalida, 'audio');
const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

/** Genera mp3 con ElevenLabs. Devuelve { id, archivo } o null si no está configurado o falla (timeout 4 s). */
export async function generarVoz(texto) {
  if (cfg.modo('voz') !== 'real') return null;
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
    fs.writeFileSync(archivo, Buffer.from(await r.arrayBuffer()));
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

export async function llamadaHacer({ para, nombre, mensaje }) {
  const t0 = Date.now();
  const destino = cfg.llamadaDestino || para;
  const audio = await generarVoz(mensaje);
  const cuerpo = twiml(mensaje, audio?.id);
  const real = cfg.modo('llamada') === 'real' && destino && !esTelefonoFicticio(destino);
  const registro = { herramienta: 'llamada.hacer', modo: real ? 'real' : 'simulado', para: destino, nombre, mensaje, voz: audio ? 'elevenlabs' : 'twilio-say', audio: audio ? `/audio/${audio.id}.mp3` : null };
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
