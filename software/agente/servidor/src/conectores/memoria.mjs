// Memoria corta de conversación, solo en el proceso: la última lámina enviada a cada persona, por 30 minutos.
// Sirve para «anota en el eje C con el 4» sin repetir la lámina. Nada se guarda en disco ni sale del PC.
// La URL firmada de la plataforma BIM NO se guarda (vence a los 15 min): se pide de nuevo en cada envío.
const TTL_MS = 30 * 60 * 1000;
const MAX = 500;
const ultimas = new Map();

/** Clave por persona: su teléfono (WhatsApp) o, si no hay, su persona_id + obra. */
export const clavePersona = (ctx) => `${ctx?.obra_id || '?'}:${ctx?.telefono || ctx?.persona_id || '?'}`;

export function recordarLamina(ctx, lamina, ahora = Date.now()) {
  const { codigo, revision = null, piso = null, grilla = null, origen = 'local', titulo = null } = lamina || {};
  if (!codigo) return;
  ultimas.delete(clavePersona(ctx));
  ultimas.set(clavePersona(ctx), { codigo, revision, piso, grilla, origen, titulo, t: ahora });
  while (ultimas.size > MAX) ultimas.delete(ultimas.keys().next().value);
}

export function ultimaLamina(ctx, ahora = Date.now()) {
  const m = ultimas.get(clavePersona(ctx));
  if (!m) return null;
  if (ahora - m.t > TTL_MS) { ultimas.delete(clavePersona(ctx)); return null; }
  return m;
}

export const _olvidarTodo = () => ultimas.clear();
