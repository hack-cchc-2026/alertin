// Tope GLOBAL diario de llamadas a ElevenLabs (voz a texto + texto a voz) para toda la cuenta: módulo, panel, WhatsApp y
// llamadas. Persistido en el almacén (archivo en el PC, Blob privado en la nube) por día UTC, no solo en memoria.
// ELEVENLABS_TOPE_DIA (por defecto 400). Al pasar el tope, quien llama usa su respaldo (frase cacheada o «no te escuché»).
// En la nube varias instancias pueden leer el mismo contador a la vez: el tope es aproximado por unas pocas llamadas.
import { leerSeguro, escribirSeguro } from './almacen.mjs';
import { log } from './bitacora.mjs';

export const topeDia = () => Math.max(Number(process.env.ELEVENLABS_TOPE_DIA) || 400, 1);
export const AVISO_PCT = 80;
const clave = (d = new Date()) => `cuota/elevenlabs/${d.toISOString().slice(0, 10)}.json`;
let avisado = '';

/** ¿Queda cupo? Si queda, lo descuenta. servicio: 'stt' | 'tts'. → { ok, usados, tope } */
export async function gastarCuota(servicio) {
  const k = clave(), tope = topeDia();
  const c = await leerSeguro(k, { stt: 0, tts: 0 });
  const usados = (c.stt || 0) + (c.tts || 0);
  if (usados >= tope) {
    if (avisado !== k) { avisado = k; log('error', `ElevenLabs: tope diario de ${tope} llamadas alcanzado; se usan respaldos hasta mañana (UTC)`, { servicio: 'cuota' }); }
    return { ok: false, usados, tope };
  }
  c[servicio] = (c[servicio] || 0) + 1;
  await escribirSeguro(k, c, { ttlDias: 3 });
  return { ok: true, usados: usados + 1, tope };
}

/** Para /firmware: uso de hoy. */
export async function estadoCuota() {
  const c = await leerSeguro(clave(), { stt: 0, tts: 0 });
  const usados = (c.stt || 0) + (c.tts || 0), tope = topeDia();
  return { stt: c.stt || 0, tts: c.tts || 0, usados, tope, pct: Math.round((usados / tope) * 100), aviso: usados / tope >= AVISO_PCT / 100, agotado: usados >= tope };
}
