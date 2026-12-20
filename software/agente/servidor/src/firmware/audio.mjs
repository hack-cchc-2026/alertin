// Consulta por voz del módulo directo al servidor: audio del botón → ElevenLabs Scribe (voz a texto) → la MISMA pasarela y
// el MISMO agente que hoy (cargo fijado por la tarjeta del turno) → ElevenLabs texto a voz en PCM 16 kHz → WAV que la ESP
// reproduce sin decodificar MP3 (firmware/PROTOCOLO.md: PCM s16 little-endian, 16 kHz, mono).
//
// Reglas: el audio de entrada NO se guarda (vive en memoria mientras se transcribe; a la bitácora van bytes, duración y
// tiempos). Tope 15 s (el mismo de la captura del módulo). Sin turno de tarjeta no se transcribe nada (no se gastan
// créditos). Nunca silencio: si ElevenLabs falla, «Lo busco y te llega al WhatsApp.» con su audio cacheado y la respuesta
// del agente sale por WhatsApp. El audio de respuesta queda con un id aleatorio de UN uso que vence en 2 min.
import crypto from 'node:crypto';
import { cfg } from '../config.mjs';
import { almacen, leerSeguro, escribirSeguro } from '../almacen.mjs';
import { log, guardarJsonl } from '../bitacora.mjs';
import { transcribirAudio } from '../medios/interpretar.mjs';
import { eventoModulo, turnoVigente } from '../modulo.mjs';
import { whatsappEnviar } from '../herramientas/whatsapp.mjs';
import { registrarLatencia, registrarConsulta } from './telemetria.mjs';
import { guardarLab, labActivo } from './lab.mjs';
import { turnoAsignado } from './modulos.mjs';
import { gastarCuota } from '../cuota-elevenlabs.mjs';

export const TASA = 16_000;
export const MAX_SEGUNDOS = 15;
export const MIN_MS = 250;
export const MAX_BYTES_AUDIO = 44 + MAX_SEGUNDOS * TASA * 2 + 4096; // ≈ 484 KB: 15 s de PCM 16 kHz 16-bit mono + cabecera
export const VIGENCIA_AUDIO_MS = 120_000;
export const TIMEOUT_TTS_MS = 6000;
export const FRASE_RESPALDO = 'Lo busco y te llega al WhatsApp.';
export const URL_TTS = (voz) => `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voz)}?output_format=pcm_16000`;
/** Modelo de voz de ElevenLabs para el módulo: MODULO_TTS_MODELO o el de la llamada (ELEVENLABS_MODEL). */
export const modeloTts = () => (process.env.MODULO_TTS_MODELO || '').trim() || cfg.elevenModelo;

let fetchImpl = (...a) => globalThis.fetch(...a);
/** Solo para pruebas: reemplaza fetch de ElevenLabs (STT y TTS), sin red ni créditos. */
export function _usarFetch(f) { fetchImpl = f || ((...a) => globalThis.fetch(...a)); }
/** El fetch vigente de ElevenLabs, para los demás módulos del firmware (diferida.mjs). */
export const fetchElevenLabs = (...a) => fetchImpl(...a);

// ───────── WAV ─────────
/** PCM s16le mono 16 kHz → WAV (cabecera de 44 bytes). */
export function pcmAWav(pcm, tasa = TASA) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(tasa, 24); h.writeUInt32LE(tasa * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/**
 * Cuerpo recibido → PCM s16le 16 kHz mono. Acepta WAV (PCM 16-bit, mono, 16 kHz) o PCM crudo
 * (Content-Type audio/L16 o application/octet-stream). → { ok, pcm, ms } | { ok:false, status, error }
 */
export function leerAudio(buf, tipo = '') {
  let pcm;
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
    let i = 12, fmt = null;
    while (i + 8 <= buf.length) {
      const id = buf.toString('ascii', i, i + 4), n = buf.readUInt32LE(i + 4);
      if (id === 'fmt ' && i + 24 <= buf.length) fmt = { formato: buf.readUInt16LE(i + 8), canales: buf.readUInt16LE(i + 10), tasa: buf.readUInt32LE(i + 12), bits: buf.readUInt16LE(i + 22) };
      if (id === 'data') { pcm = buf.subarray(i + 8, Math.min(buf.length, i + 8 + n)); break; }
      i += 8 + n + (n % 2);
    }
    if (!fmt || !pcm) return { ok: false, status: 400, error: 'WAV sin bloque fmt o data' };
    if (fmt.formato !== 1 || fmt.canales !== 1 || fmt.tasa !== TASA || fmt.bits !== 16) return { ok: false, status: 415, error: `WAV debe ser PCM 16-bit mono 16 kHz (llegó formato ${fmt.formato}, ${fmt.canales} canal(es), ${fmt.tasa} Hz, ${fmt.bits} bits)` };
  } else if (/^(audio\/l16|application\/octet-stream|audio\/pcm)/i.test(tipo)) {
    if (/rate=(\d+)/i.test(tipo) && Number(tipo.match(/rate=(\d+)/i)[1]) !== TASA) return { ok: false, status: 415, error: 'PCM crudo debe ser de 16 kHz' };
    pcm = buf;
  } else return { ok: false, status: 415, error: 'Content-Type debe ser audio/wav, audio/L16;rate=16000 o application/octet-stream (PCM s16le 16 kHz mono)' };
  if (pcm.length % 2) pcm = pcm.subarray(0, pcm.length - 1);
  const ms = Math.round((pcm.length / 2 / TASA) * 1000);
  if (ms > MAX_SEGUNDOS * 1000) return { ok: false, status: 413, error: `audio de ${(ms / 1000).toFixed(1)} s: el tope es ${MAX_SEGUNDOS} s` };
  if (ms < MIN_MS) return { ok: false, status: 400, error: 'captura vacía (menos de 250 ms)' };
  return { ok: true, pcm, ms };
}

/** Tono corto (para pruebas sin ElevenLabs): PCM 16 kHz de `ms` milisegundos. */
export function tono(ms = 400, hz = 880) {
  const n = Math.round((TASA * ms) / 1000), b = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * i) / TASA) * 8000 * Math.min(1, i / 400, (n - i) / 400)), i * 2);
  return b;
}

// ───────── Texto a voz ─────────
const claveCache = (t, modelo = null) => `firmware/tts/${crypto.createHash('sha256').update(`${cfg.elevenVoz}|${modelo || modeloTts()}|${t}`).digest('hex').slice(0, 32)}.wav`;

/**
 * Texto → WAV PCM 16 kHz con ElevenLabs. cache=true guarda el resultado (frases fijas). → { ok, wav, ms, cache?, simulado? }
 */
export async function hablar(textoVoz, { cache = false, modelo = null } = {}) {
  const t = String(textoVoz || '').trim().slice(0, 400);
  const t0 = Date.now();
  if (!t) return { ok: false, motivo: 'sin texto', ms: 0 };
  if (cfg.modo('voz') !== 'real') return { ok: false, simulado: true, motivo: 'voz simulada (sin ELEVENLABS_API_KEY o ELEVENLABS_VOICE_ID)', ms: 0 };
  if (cache) {
    const c = await almacen.leerBinario(claveCache(t, modelo)).catch(() => null);
    if (c) return { ok: true, wav: c, ms: Date.now() - t0, cache: true };
  }
  if (!(await gastarCuota('tts')).ok) return { ok: false, cuota: true, motivo: 'tope diario de ElevenLabs alcanzado', ms: Date.now() - t0 };
  try {
    const r = await fetchImpl(URL_TTS(cfg.elevenVoz), {
      method: 'POST',
      headers: { 'xi-api-key': (process.env.ELEVENLABS_API_KEY || '').trim(), 'Content-Type': 'application/json', Accept: 'audio/pcm' },
      body: JSON.stringify({ text: t, model_id: modelo || modeloTts() }),
      signal: AbortSignal.timeout(TIMEOUT_TTS_MS),
    });
    if (!r.ok) return { ok: false, motivo: `ElevenLabs respondió ${r.status}`, ms: Date.now() - t0 };
    const pcm = Buffer.from(await r.arrayBuffer());
    if (pcm.length < 2) return { ok: false, motivo: 'ElevenLabs devolvió audio vacío', ms: Date.now() - t0 };
    const wav = pcmAWav(pcm.length % 2 ? pcm.subarray(0, pcm.length - 1) : pcm);
    guardarJsonl('tts.jsonl', { proveedor: 'elevenlabs', modelo: modelo || modeloTts(), formato: 'pcm_16000', ms: Date.now() - t0, caracteres: t.length, bytes: wav.length });
    if (cache) await almacen.escribirBinario(claveCache(t, modelo), wav, { tipo: 'audio/wav', ttlDias: 30 }).catch(() => {});
    return { ok: true, wav, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, motivo: e.name === 'TimeoutError' || e.name === 'AbortError' ? `ElevenLabs pasó de ${TIMEOUT_TTS_MS / 1000} s` : e.message, ms: Date.now() - t0 };
  }
}

/** Frase fija: del caché si ya se generó; si no, se intenta generar (y queda cacheada). */
export const fraseFija = (t) => hablar(t, { cache: true });

// ───────── Audio de un solo uso ─────────
export const ID_AUDIO = /^[0-9a-f]{32}$/;
export async function guardarAudioUnUso(wav, modulo) {
  const id = crypto.randomBytes(16).toString('hex');
  await almacen.escribirBinario(`firmware/audio/${id}.wav`, wav, { tipo: 'audio/wav', ttlDias: 1 });
  await almacen.escribir(`firmware/audio/${id}.json`, { vence: Date.now() + VIGENCIA_AUDIO_MS, modulo }, { ttlDias: 1 });
  return { id, vence: new Date(Date.now() + VIGENCIA_AUDIO_MS).toISOString() };
}

/** Lo entrega UNA vez (y lo borra). modulo: el del token que lo pide (null = panel). → Buffer WAV | null */
export async function tomarAudioUnUso(id, modulo = null) {
  if (!ID_AUDIO.test(id)) return null;
  const meta = await leerSeguro(`firmware/audio/${id}.json`);
  if (!meta || meta.vence < Date.now() || (modulo && meta.modulo !== modulo)) return null;
  const wav = await almacen.leerBinario(`firmware/audio/${id}.wav`).catch(() => null);
  await Promise.all([almacen.borrar(`firmware/audio/${id}.wav`).catch(() => {}), almacen.borrar(`firmware/audio/${id}.json`).catch(() => {})]);
  return wav;
}

// ───────── Consulta completa ─────────
/**
 * modulo: el del token. buf/tipo: el cuerpo. textoPrueba: solo desde el panel con la voz a texto simulada.
 * → { status, cuerpo:{ texto_oido, texto_respuesta, audio_url, ms_stt, ms_agente, ms_tts, ms_total, … }, wav }
 */
export async function consultaPorVoz(modulo, buf, tipo, { textoPrueba = null, base = '', panel = false, directo = false } = {}) {
  const t0 = Date.now();
  let turno = await turnoVigente(modulo);
  // Un módulo con token solo habla con tarjetas asignadas a él (S3-3). El panel (PANEL) prueba con las de demo.
  if (turno && !panel && !turnoAsignado(modulo, turno.uid)) turno = null;
  // Con Accept: audio/wav el WAV va en la misma respuesta: no se guarda copia de un solo uso.
  const guardar = async (wav) => (directo ? null : guardarAudioUnUso(wav, modulo));
  const respuestaCorta = async (status, extra, textoVoz) => {
    const v = textoVoz ? await fraseFija(textoVoz) : null;
    let audio = null;
    if (v?.ok) audio = await guardar(v.wav);
    return { status, cuerpo: { ...extra, texto_respuesta: textoVoz || null, audio_url: audio ? `${base}/modulo/audio/${audio.id}.wav` : null, audio_vence: audio?.vence || null, ms_total: Date.now() - t0 }, wav: v?.ok ? v.wav : null };
  };
  // Sin tarjeta vigente no se transcribe (no se gastan créditos ni se procesa la voz de alguien sin turno).
  if (!turno) return respuestaCorta(403, { error: 'sin_turno', decision: 'sin_turno' }, 'Pasa tu tarjeta primero.');
  const a = leerAudio(buf, tipo);
  if (!a.ok) return { status: a.status, cuerpo: { error: a.error } };

  // 1. Voz a texto (Scribe). El audio de entrada se usa aquí y se suelta: no se guarda.
  let textoOido = null, msStt = 0, motivoStt = null;
  if (textoPrueba && cfg.modo('stt') !== 'real') { textoOido = String(textoPrueba).slice(0, 300).trim(); motivoStt = 'texto de prueba del panel (voz a texto simulada)'; }
  else {
    const s = await transcribirAudio(pcmAWav(a.pcm), 'audio/wav', { fetchImpl });
    msStt = s.ms; textoOido = s.ok ? s.texto : null; motivoStt = s.ok ? null : s.motivo;
  }
  if (!textoOido) {
    log('aviso', `Módulo ${modulo}: no se transcribió la consulta (${motivoStt})`, { servicio: 'firmware', modulo });
    const r = await respuestaCorta(200, { texto_oido: null, decision: 'no_escuche', ms_stt: msStt, ms_agente: 0, ms_tts: 0, motivo: motivoStt }, 'No te escuché bien. Repite corto.');
    await registrarLatencia(modulo, { stt: msStt, total: r.cuerpo.ms_total, evento: 'stt_fallo', detalle: motivoStt });
    await registrarConsulta(modulo, { texto_oido: null, texto_respuesta: r.cuerpo.texto_respuesta, decision: 'no_escuche', ms_audio: a.ms, ms_stt: msStt, ms_agente: 0, ms_tts: 0, ms_total: r.cuerpo.ms_total, entrada: guardarLab(pcmAWav(a.pcm), 'entrada'), salida: guardarLab(r.wav, 'salida'), lab: labActivo() });
    return r;
  }

  // 2. La misma pasarela y el mismo agente que el resto (cargo fijado por la tarjeta del turno). Corta a los 5 s.
  const t1 = Date.now();
  const ag = await eventoModulo({ modulo, tipo: 'consulta', texto: textoOido });
  const msAgente = Date.now() - t1;
  let textoResp = String(ag.voz || 'No te entendí. Repite corto.');

  // 3. Texto a voz en PCM 16 kHz. Si falla: frase de respaldo cacheada y la respuesta por WhatsApp (nunca silencio).
  let v = await hablar(textoResp);
  let respaldo = false;
  if (!v.ok) {
    respaldo = true;
    log('aviso', `Módulo ${modulo}: texto a voz falló (${v.motivo}); respaldo «${FRASE_RESPALDO}»`, { servicio: 'firmware', modulo });
    const ctx = turno.ctx;
    // Solo al teléfono de una tarjeta asignada a este módulo (nunca a quien un módulo ajeno declare).
    if (textoResp !== FRASE_RESPALDO && ctx?.telefono && turnoAsignado(modulo, turno.uid)) await whatsappEnviar({ para: ctx.telefono, texto: `Alertín · ${textoResp}` }).catch(() => null);
    const f = await fraseFija(FRASE_RESPALDO);
    v = f.ok ? { ...f, ms: v.ms + f.ms } : { ok: false, ms: v.ms, motivo: v.motivo };
    textoResp = FRASE_RESPALDO;
  }
  const msTts = v.ms || 0;
  const audio = v.ok ? await guardar(v.wav) : null;
  const msTotal = Date.now() - t0;
  await registrarLatencia(modulo, { stt: msStt, agente: msAgente, tts: msTts, total: msTotal, ...(respaldo ? { evento: 'tts_respaldo', detalle: 'texto a voz falló: frase de respaldo' } : {}) });
  await registrarConsulta(modulo, { texto_oido: textoOido, texto_respuesta: textoResp, decision: ag.resultado?.decision || null, ms_audio: a.ms, ms_stt: msStt, ms_agente: msAgente, ms_tts: msTts, ms_total: msTotal, respaldo, entrada: guardarLab(pcmAWav(a.pcm), 'entrada'), salida: guardarLab(v.ok ? v.wav : null, 'salida'), lab: labActivo() });
  guardarJsonl('modulo-audio.jsonl', { modulo, ms_audio: a.ms, bytes: buf.length, ms_stt: msStt, ms_agente: msAgente, ms_tts: msTts, ms_total: msTotal, decision: ag.resultado?.decision || null, cargo: turno.ctx?.cargo || null, respaldo });
  return {
    status: 200,
    wav: v.ok ? v.wav : null,
    cuerpo: {
      texto_oido: textoOido, texto_respuesta: textoResp, decision: ag.resultado?.decision || null,
      audio_url: audio ? `${base}/modulo/audio/${audio.id}.wav` : null, audio_vence: audio?.vence || null,
      formato: 'wav_pcm_s16le_16000_mono', ms_audio: a.ms, ms_stt: msStt, ms_agente: msAgente, ms_tts: msTts, ms_total: msTotal,
      respaldo, ...(v.ok ? {} : { frase_sd: 'lo_busco' }), ...(motivoStt ? { nota: motivoStt } : {}),
    },
  };
}
