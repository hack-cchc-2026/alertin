// Consulta diferida: la que el módulo guardó cifrada en su MicroSD mientras no había red y sube al volver (cola de hasta 5 y 10 min).
//   POST /modulo/audio/diferida   audio/L16;rate=16000 · X-Alertin-Id (32 hex, único) · X-Alertin-Tarjeta (UID real) · X-Alertin-Edad (s)
//
// Qué NO cambia: el cargo lo fija el servidor por la tarjeta (regla 3). Aquí el módulo (con su token) dice qué tarjeta tenía el turno y
// el servidor la acepta solo si está asignada a ESE módulo, igual que cuando el módulo manda el evento «tarjeta»; la resuelve con la misma
// pasarela. Qué cambia: no hay turno abierto ni nadie esperando junto al módulo, así que la respuesta NO sale por voz: va al WhatsApp de la
// persona de esa tarjeta (la voz no puede dar montos ni datos personales de todos modos, reglas 5 y 13). Sin teléfono, queda en la bitácora.
import { log } from '../bitacora.mjs';
import { leerSeguro, escribirSeguro } from '../almacen.mjs';
import { resolverTarjeta } from '../pasarela.mjs';
import { responder } from '../agente.mjs';
import { transcribirAudio } from '../medios/interpretar.mjs';
import { whatsappEnviar } from '../herramientas/whatsapp.mjs';
import { leerAudio, pcmAWav, fetchElevenLabs } from './audio.mjs';
import { tarjetaAsignada, aliasTarjeta } from './modulos.mjs';
import { registrarConsulta } from './telemetria.mjs';

export const ID_DIFERIDA = /^[0-9a-f]{32}$/;
export const MAX_EDAD_S = 600;           // 10 min: lo que dice DECISIONES.md
const PLAZO_AGENTE_MS = 25_000;

const clave = (id) => `modulo/diferidas/${id}.json`;
const porDefecto = (wav, tipo) => transcribirAudio(wav, tipo, { fetchImpl: fetchElevenLabs });
let transcribir = porDefecto;
/** Solo para pruebas: cambia la voz a texto. */
export function _usarTranscripcion(f) { transcribir = f || porDefecto; }

/**
 * → { status, cuerpo }. 200 = el módulo puede borrar su copia (procesada, o ya procesada antes). Cualquier otro código que no sea
 * 429/5xx también es definitivo (el módulo no reintenta lo que el servidor rechaza por regla).
 */
export async function consultaDiferida(modulo, buf, tipo, { id, uid, edadS }) {
  if (!ID_DIFERIDA.test(String(id || ''))) return { status: 400, cuerpo: { error: 'X-Alertin-Id inválido (32 hex)' } };
  if (!Number.isFinite(edadS) || edadS < 0) return { status: 400, cuerpo: { error: 'X-Alertin-Edad inválida' } };
  const previa = await leerSeguro(clave(id));
  if (previa) return { status: 200, cuerpo: { ok: true, repetida: true, decision: previa.decision || null } };   // la respuesta se perdió: no se repite la acción
  if (edadS > MAX_EDAD_S) return { status: 410, cuerpo: { error: `consulta de hace más de ${MAX_EDAD_S / 60} min: se descarta`, decision: 'vencida' } };
  const uidObra = aliasTarjeta(modulo, uid);       // la tarjeta física se traduce al UID de la obra, igual que en /modulo/evento
  if (!tarjetaAsignada(modulo, uidObra)) return { status: 403, cuerpo: { error: 'tarjeta no asignada a este módulo', decision: 'sin_turno' } };
  const r = resolverTarjeta(uidObra);
  if (!r.ok) return { status: 403, cuerpo: { error: 'tarjeta no válida', decision: 'rechazada' } };
  const a = leerAudio(buf, tipo);
  if (!a.ok) return { status: a.status, cuerpo: { error: a.error } };

  const marcar = (decision) => escribirSeguro(clave(id), { decision, en: Date.now() }, { ttlDias: 1 });
  const s = await transcribir(pcmAWav(a.pcm), 'audio/wav');
  if (!s.ok || !s.texto) {
    log('aviso', `Módulo ${modulo}: consulta diferida sin transcribir (${s.motivo})`, { servicio: 'firmware', modulo });
    return { status: 503, cuerpo: { error: 'no se pudo transcribir; reintentar', motivo: s.motivo } };   // sin marcar: se puede reintentar
  }
  const ctx = r.ctx;
  log('info', `🎙️ (diferida, hace ${Math.round(edadS)} s) ${ctx.cargo_nombre}: «${s.texto}»`, { modulo });
  const res = await Promise.race([
    responder(ctx, s.texto, { canal: 'radio' }),
    new Promise((ok) => setTimeout(() => ok({ voz: 'No alcancé a buscarlo. Pregúntame de nuevo.', decision: 'en_curso' }), PLAZO_AGENTE_MS)),
  ]);
  const texto = String(res.voz || '').trim();
  let enviado = false;
  if (texto && ctx.telefono) {
    const antes = edadS >= 60 ? `Consulta de hace ${Math.round(edadS / 60)} min (sin red en el módulo). ` : 'Consulta sin red. ';
    enviado = !!(await whatsappEnviar({ para: ctx.telefono, texto: `Alertín · ${antes}${texto}` }).catch(() => null));
  }
  await marcar(res.decision || 'respondida');
  await registrarConsulta(modulo, { texto_oido: s.texto, texto_respuesta: texto, decision: res.decision || null, ms_audio: a.ms, ms_stt: s.ms || 0, ms_agente: 0, ms_tts: 0, ms_total: 0, diferida: true }).catch(() => null);
  return { status: 200, cuerpo: { ok: true, texto_oido: s.texto, texto_respuesta: texto, decision: res.decision || null, whatsapp: enviado } };
}
