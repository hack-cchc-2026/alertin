// Frases pregrabadas del módulo (modo sin red). El módulo las baja del servidor cuando hay red y las guarda en su MicroSD
// (/frases/<id>.pcm); sin red las reproduce desde ahí. Así «nunca silencio» (regla 13) también sin wifi.
//   GET /modulo/frases        → { version, frases:[{ id, texto }] }   (version = huella de los textos: si cambia, el módulo vuelve a bajarlas)
//   GET /modulo/frases/<id>   → WAV PCM 16 kHz (ElevenLabs, cacheado)
import crypto from 'node:crypto';
import { fraseFija, FRASE_RESPALDO } from './audio.mjs';

// ≤ 15 palabras cada una. Los ids son fijos: el firmware los nombra.
export const FRASES = Object.freeze({
  en_cola: 'Sin red. Guardé tu consulta y te respondo por WhatsApp.',
  sin_tarjeta: 'Pasa tu tarjeta primero.',
  lo_busco: FRASE_RESPALDO,
});
export const ID_FRASE = /^[a-z_]{2,20}$/;

export const versionFrases = () => crypto.createHash('sha256').update(JSON.stringify(FRASES)).digest('hex').slice(0, 12);
export const listaFrases = () => ({ version: versionFrases(), frases: Object.entries(FRASES).map(([id, texto]) => ({ id, texto })) });

/** → { ok, wav } | { ok:false, status, error } */
export async function fraseWav(id) {
  if (!ID_FRASE.test(id) || !Object.hasOwn(FRASES, id)) return { ok: false, status: 404, error: 'frase desconocida' };
  const v = await fraseFija(FRASES[id]);
  return v.ok ? { ok: true, wav: v.wav } : { ok: false, status: v.cuota ? 429 : 502, error: v.motivo };
}
