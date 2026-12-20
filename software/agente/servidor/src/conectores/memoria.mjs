// Memoria corta de conversación: la última lámina enviada a cada persona, por 30 minutos.
// Sirve para «anota en el eje C con el 4» sin repetir la lámina. Vive en el proceso y, en la nube, también en el
// almacén (otra instancia de la función puede atender el mensaje siguiente). La clave es un hash, nunca el teléfono.
// La URL firmada de la plataforma BIM NO se guarda (vence a los 15 min): se pide de nuevo en cada envío.
import { almacen, claveSegura, tipoAlmacen } from '../almacen.mjs';

const TTL_MS = 30 * 60 * 1000;
const MAX = 500;
const ultimas = new Map();

/** Clave por PERSONA (cerebro único, 20-dic): persona_id + obra, igual por WhatsApp, radio y teléfono. Antes era el
 * teléfono, y la tarjeta trae otro número que el WhatsApp: la lámina pedida por WhatsApp no existía por radio. */
export const clavePersona = (ctx) => `${ctx?.obra_id || '?'}:${ctx?.persona_id || ctx?.telefono || '?'}`;
const claveAlmacen = (ctx) => `lamina/${claveSegura(clavePersona(ctx))}.json`;
const persistente = () => tipoAlmacen() !== 'memoria' && tipoAlmacen() !== 'local';

export async function recordarLamina(ctx, lamina, ahora = Date.now()) {
  const { codigo, revision = null, piso = null, grilla = null, origen = 'local', titulo = null } = lamina || {};
  if (!codigo) return;
  const m = { codigo, revision, piso, grilla, origen, titulo, t: ahora };
  ultimas.delete(clavePersona(ctx));
  ultimas.set(clavePersona(ctx), m);
  while (ultimas.size > MAX) ultimas.delete(ultimas.keys().next().value);
  if (persistente()) await almacen.escribir(claveAlmacen(ctx), m, { ttlDias: 1 }).catch(() => {});
}

export async function ultimaLamina(ctx, ahora = Date.now(), { ttlMs = TTL_MS } = {}) {
  let m = ultimas.get(clavePersona(ctx));
  if (persistente()) {
    const n = await almacen.leer(claveAlmacen(ctx)).catch(() => null);
    if (n && (!m || n.t > m.t)) m = n;
  }
  if (!m) return null;
  if (ahora - m.t > ttlMs) { if (ttlMs <= TTL_MS) ultimas.delete(clavePersona(ctx)); return null; }
  return m;
}

export const _olvidarTodo = () => ultimas.clear();

// Anotaciones de la sesión (24 h, máx. 12 por persona): sirven para «prepara el borrador al administrador de obra con
// las anotaciones». Solo lámina, cruce, texto y revisión; nunca teléfono ni nombre (la clave es un hash).
const anotacionesMem = new Map();
const claveAnot = (ctx) => `anotaciones/${claveSegura(clavePersona(ctx))}.json`;
export async function recordarAnotacion(ctx, a, ahora = Date.now()) {
  const lista = (await anotacionesDe(ctx, ahora)).concat([{ ...a, t: ahora }]).slice(-12);
  anotacionesMem.set(clavePersona(ctx), lista);
  if (persistente()) await almacen.escribir(claveAnot(ctx), { lista }, { ttlDias: 1 }).catch(() => {});
}
export async function anotacionesDe(ctx, ahora = Date.now()) {
  let l = anotacionesMem.get(clavePersona(ctx)) || [];
  if (persistente()) { const n = await almacen.leer(claveAnot(ctx)).catch(() => null); if (n?.lista?.length >= l.length) l = n.lista; }
  return l.filter((x) => ahora - x.t < 24 * 60 * 60 * 1000);
}
export async function olvidarAnotaciones(ctx) {
  anotacionesMem.delete(clavePersona(ctx));
  if (persistente()) await almacen.escribir(claveAnot(ctx), { lista: [] }, { ttlDias: 1 }).catch(() => {});
}

// Anotación que quedó esperando lámina («Primero pídeme el plano…»), 10 min. Cuando la persona reenvía el plano o
// dice «ese plano», se retoma sin que repita el pedido (20-dic: Rodrigo pidió nubes y reenvió la lámina).
const TTL_PENDIENTE_MS = 10 * 60 * 1000;
const pendientes = new Map();
const clavePendiente = (ctx) => `anotacion-pendiente/${claveSegura(clavePersona(ctx))}.json`;
export async function guardarAnotacionPendiente(ctx, texto, ahora = Date.now()) {
  const m = { texto: String(texto || '').slice(0, 600), t: ahora };
  pendientes.set(clavePersona(ctx), m);
  if (persistente()) await almacen.escribir(clavePendiente(ctx), m, { ttlDias: 1 }).catch(() => {});
}
export async function tomarAnotacionPendiente(ctx, ahora = Date.now()) {
  let m = pendientes.get(clavePersona(ctx));
  if (persistente()) { const n = await almacen.leer(clavePendiente(ctx)).catch(() => null); if (n && (!m || n.t > m.t)) m = n; }
  pendientes.delete(clavePersona(ctx));
  if (persistente()) await almacen.borrar(clavePendiente(ctx)).catch(() => {});
  return m && ahora - m.t <= TTL_PENDIENTE_MS ? m : null;
}
export async function hayAnotacionPendiente(ctx, ahora = Date.now()) {
  let m = pendientes.get(clavePersona(ctx));
  if (!m && persistente()) m = await almacen.leer(clavePendiente(ctx)).catch(() => null);
  return !!(m && ahora - m.t <= TTL_PENDIENTE_MS);
}

/** Lámina citada en un texto de Alertín reenviado («lámina S01 rev. R03») o en un pedido. → { codigo, revision } | null */
export function laminaEnTexto(t) {
  const m = String(t || '').match(/l[áa]mina\s+([A-Z]{1,2})-?(\d{2})\b(?:[^.\n]{0,12}?rev\.?\s*(R\d{2}))?/i);
  return m ? { codigo: `${m[1].toUpperCase()}${m[2]}`, revision: m[3] ? m[3].toUpperCase() : null } : null;
}

/** «↺ Reiniciar» de la demo: olvida láminas, anotaciones y pendientes en memoria (el almacén lo borra reiniciarDemo). */
export function _reiniciarMemoriaObra() { ultimas.clear(); anotacionesMem.clear(); pendientes.clear(); }
