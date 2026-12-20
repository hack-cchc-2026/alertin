// «¿Quién es el jefe de terreno?» / «¿quién es Martín?» / «¿quién es el administrador de obra?» (cerebro único, 20-dic).
// Responde SOLO desde el directorio de la obra (membresías activas, nombre de pila y cargo): ni teléfono, ni correo,
// ni nombres ficticios de documentos. Igual por WhatsApp, radio y llamada; sin modelo.
import { buscarDestinatario } from './enviar-plano.mjs';

const PREGUNTA = /^\s*(?:alert[ií]n[,:]?\s*)?¿?\s*qui[eé]n\s+es\s+(?:el|la)?\s*(.+?)\s*(?:de\s+(?:la|esta)\s+obra)?\s*\??\s*$/i;

/** → { tipo, decision, voz, fuente } | null */
export function quienEs(ctx, texto) {
  const m = String(texto || '').match(PREGUNTA);
  if (!m) return null;
  const quien = m[1].replace(/\s+(ac[aá]|aqu[ií]|hoy)$/i, '').trim();
  if (!quien || quien.split(/\s+/).length > 5) return null;
  const p = buscarDestinatario(ctx.obra_id, quien);
  if (!p) return null;
  return {
    tipo: 'directorio', decision: 'respondida', motor: 'reglas', acciones: [],
    voz: p.persona_id === ctx.persona_id ? `Eres tú, ${p.cargo_nombre.toLowerCase()}.` : `${p.nombre} es ${p.cargo_nombre.toLowerCase()} de la obra.`,
    fuente: 'directorio de la obra',
  };
}
