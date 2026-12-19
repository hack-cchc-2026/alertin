// Utilidades de texto compartidas por el conocimiento y la memoria (sin red, sin dependencias).
export const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const VACIAS = new Set('a al algo algun alguna alguno ante con como cual cuando de del desde donde el ella en entre era es esa ese eso esta este esto estos fue ha hay la las le les lo los mas me mi muy nada ni no nos o para pero por que se si sin sobre son su sus te tiene tu un una uno unos y ya yo the of and to is in'.split(' '));
export function tokens(s) {
  return normalizar(s).split(/[^a-z0-9ñ]+/).filter((t) => t.length > 1 && !VACIAS.has(t)).map((t) => (t.length > 4 ? t.replace(/(es|s)$/, '') : t));
}
/** Saca teléfonos y correos reales (los ficticios del repo usan +56 9 5555 y *.example). */
export function sinDatosPersonales(t) {
  return String(t || '')
    .replace(/\+?56\s?9\s?(?!5555)\d{4}\s?\d{4}/g, '[teléfono omitido]')
    .replace(/[\w.+-]+@(?![\w-]+\.example\b)[\w-]+(\.[\w-]+)+/g, '[correo omitido]');
}

/**
 * Fragmento con datos de asistencia (quién vino, a qué hora marcó): NUNCA entra al índice ni al modelo de la conversación
 * libre. La asistencia solo sale por la pasarela (fila 20), de a una persona. Incluye «persona + hora de llegada».
 */
export const CON_ASISTENCIA = /\b(asistencia|control de acceso|marc[oó] entrada|registra entrada|dotaci[oó]n)\b|\b(lleg[oó]|entr[oó]|vino|marc[oó])\b[^\n]{0,60}\b\d{1,2}:\d{2}\b|\b\d{1,2}:\d{2}\b[^\n]{0,40}\b(control de acceso|entrada)\b/i;
