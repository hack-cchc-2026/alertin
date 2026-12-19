// Audios de laboratorio para el panel «Voz» de /firmware: escuchar en la app lo mismo que oyó y dijo el módulo.
// · WAV de ENTRADA (la voz de la persona): SOLO con FIRMWARE_AUDIO_LAB=1 y nunca en la nube. Por defecto NO se retiene
//   (regla: el audio de entrada no se guarda).
// · WAV de RESPUESTA (voz sintética): se retiene igual, con el mismo vencimiento.
// Solo en memoria de este proceso (nunca a disco ni Blob), máximo las últimas 10 de cada tipo, 15 minutos.
import crypto from 'node:crypto';
import { EN_NUBE } from '../config.mjs';

export const LAB_MAX = 10, LAB_MS = 15 * 60_000;
export const labActivo = () => !EN_NUBE && process.env.FIRMWARE_AUDIO_LAB === '1';
const guardados = new Map(); // id → { wav, vence, tipo }

function limpiar(ahora = Date.now()) {
  for (const [id, a] of guardados) if (a.vence < ahora) guardados.delete(id);
  for (const tipo of ['entrada', 'salida']) {
    const ids = [...guardados].filter(([, a]) => a.tipo === tipo).map(([id]) => id);
    while (ids.length > LAB_MAX) guardados.delete(ids.shift());
  }
}

/** tipo 'entrada' solo si el modo laboratorio está activo. → id | null */
export function guardarLab(wav, tipo) {
  if (!wav || (tipo === 'entrada' && !labActivo()) || EN_NUBE) return null;
  const id = crypto.randomBytes(12).toString('hex');
  guardados.set(id, { wav, tipo, vence: Date.now() + LAB_MS });
  limpiar();
  return id;
}
export function leerLab(id) { limpiar(); return /^[0-9a-f]{24}$/.test(id) ? guardados.get(id)?.wav || null : null; }
export const _vaciarLab = () => guardados.clear();
