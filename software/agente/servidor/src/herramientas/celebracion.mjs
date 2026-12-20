// Celebración del Hack (pedido de Rodrigo, 20-dic): si el equipo le cuenta a Alertín que ganó, responde con humor.
// Igual por WhatsApp, módulo (walkie-talkie) y llamada. Texto fijo: en el escenario no se improvisa.

const GANAMOS = /\b(ganamos|ganaron|ganamo|somos (los )?ganadores|salimos (primeros|ganadores)|nos ganamos)\b/i;
const QUE = /\b(hack\w*|jackat\w*|concurso|premio|primer lugar|competencia|desaf[ií]o|cchc)\b/i;

export const MENSAJE_CELEBRACION =
  '¡Lo veo! Bueno… lo vi venir. ¿Están preparados? Porque yo nací preparado. ' +
  'Felicitaciones, equipo Alertín: ganamos el Hack. Gracias al jurado; prometo no llamarlos a las tres de la mañana. ' +
  'Casco puesto, y a celebrar con seguridad.';

export function esCelebracion(texto) {
  const t = String(texto || '');
  return GANAMOS.test(t) && (QUE.test(t) || /\bganamos\b[!.¡ ]*$/i.test(t.trim()));
}

export function respuestaCelebracion() {
  return { tipo: 'celebracion', motor: 'reglas', acciones: [], decision: 'respondida', fuente: null, voz: MENSAJE_CELEBRACION, ms: 0 };
}
