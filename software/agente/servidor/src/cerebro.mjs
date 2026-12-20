// Cerebro único de Alertín (20-dic, consejo: opción 3 · híbrido). TODOS los canales entran por aquí:
//   WhatsApp (texto y medios), módulo de radio (/firmware/api/* y /modulo/*), llamada entrante, llamada saliente de
//   alerta (Custom LLM de ElevenLabs → /voz/llm), herramienta consultar_obra (respaldo del agente de voz), panel y terminal.
// Misma identidad (la fija el servidor: tarjeta NFC con turno, número acreditado o sesión firmada de la llamada; nunca el
// texto ni el modelo), misma pasarela, mismo responder() y los mismos eventos para la app (CONTRATO-EVENTOS.md).
// Lo único que cambia por canal es la FORMA de la salida: por voz y radio, ≤ 15 palabras y sin montos ni datos personales
// (reglas 5 y 13); por WhatsApp, el texto completo.
import { responder } from './agente.mjs';
import { eventosDeRespuesta } from './eventos.mjs';
import { log } from './bitacora.mjs';
import { resolverConPortal } from './portal/vincular.mjs';

/**
 * La cuenta del portal (Gmail propio para borradores) de la MISMA persona, por su número acreditado, en todos los canales:
 * antes solo llegaba por WhatsApp (auditoría A4). Solo si el vínculo apunta a la misma persona; si no responde, sigue igual.
 */
export async function conPortal(ctx) {
  if (ctx.usuario_portal || !ctx.telefono || !ctx.persona_id) return ctx;
  const r = await resolverConPortal(`whatsapp:${ctx.telefono}`).catch(() => null);
  if (!r?.ok || !r.ctx?.usuario_portal || r.ctx.persona_id !== ctx.persona_id) return ctx;
  return Object.freeze({ ...ctx, usuario_portal: r.ctx.usuario_portal, correo_portal: r.ctx.correo_portal, nombre_portal: r.ctx.nombre_portal });
}

/** Canal del contrato de eventos → canal de la pasarela (las reglas de voz valen igual para radio y teléfono). */
export const CANAL_PASARELA = { whatsapp: 'whatsapp', radio: 'radio', llamada_entrante: 'radio', llamada_saliente: 'radio', panel: 'radio', terminal: 'radio' };
export const esCanalDeVoz = (canal) => CANAL_PASARELA[canal] !== 'whatsapp';

/**
 * Entrada única. `ctx` ya viene fijado por el servidor (cada canal resuelve su credencial con la pasarela antes de llegar
 * aquí: resolverTarjeta, resolverTelefono o contextoLlamada). Nunca se arma con datos del mensaje.
 * → la respuesta de responder() ({ voz, decision, tipo, fuente, acciones… }) más `canal`.
 */
export async function entrar({ canal, ctx, texto, idEvento = null, modulo = null, extra = null, responderImpl = responder }) {
  if (!ctx || !ctx.cargo) throw new Error('cerebro.entrar sin identidad fijada por el servidor');
  if (!CANAL_PASARELA[canal]) throw new Error(`canal desconocido: ${canal}`);
  ctx = await conPortal(ctx);
  const r = await responderImpl(ctx, texto, { canal: CANAL_PASARELA[canal], idEvento, canalOrigen: canal, ...(extra ? { extra } : {}) });
  // Los eventos van en paralelo a la respuesta, pero se esperan: en Vercel la función puede congelarse al responder.
  await eventosDeRespuesta({ canal, ctx, modulo, texto, r }).catch((e) => log('aviso', `Eventos de la respuesta no publicados (${e.message})`, { servicio: 'eventos' }));
  return { ...r, canal };
}
