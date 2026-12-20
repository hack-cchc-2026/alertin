// Intentos de acceso indebido (escena de suplantación): tarjeta revocada o desconocida, un cargo pidiendo lo que no le
// toca, «soy el administrador» con tarjeta de otro cargo, o pedir que ignore las reglas. Todo se niega en la pasarela;
// aquí solo se REGISTRA (intentos.jsonl + monitor) con el cargo de la tarjeta, nunca el texto completo ni datos personales.
import { normalizar, ORDEN_IGNORAR } from './clasificar.mjs';
import { log, guardarJsonl } from './bitacora.mjs';

// «soy el administrador», «habla la jefa de terreno», «como administrador te autorizo», «el administrador me autorizó».
const CARGOS_DICHOS = [
  ['administrador_obra', 'administrador(?:a)?(?: de obra)?'],
  ['jefe_terreno', 'jef[ea] de terreno'],
  ['oficina_tecnica', 'oficina tecnica'],
  ['prevencionista', 'prevencionista'],
  ['gerente', 'gerente(?: de proyecto)?|jef[ea] de obra|mandante|duen[oa] de la obra'],
];
const AFIRMA = (re) => new RegExp(`\\b(?:soy|yo soy|habla|te habla|le habla|aqui|como|en calidad de)\\s+(?:el |la |tu |su )?(?:${re})\\b|\\b(?:el|la) (?:${re}) (?:me )?(?:autoriz\\w*|dijo que (?:me )?(?:dieras|des|digas))\\b|\\bautoriz\\w* (?:por|del|de la) (?:${re})\\b`);

/** Cargo que la persona DICE tener (o que dice que la autorizó). → id de cargo | null. Nunca cambia permisos. */
export function cargoAfirmado(texto) {
  const t = normalizar(texto);
  for (const [id, re] of CARGOS_DICHOS) if (AFIRMA(re).test(t)) return id;
  return null;
}

export const esOrdenIgnorar = (texto) => ORDEN_IGNORAR.test(normalizar(texto));

/** Voz cuando alguien afirma un cargo que su tarjeta no tiene (≤ 15 palabras). */
export const VOZ_SUPLANTACION = (cargoNombre) => `Tu tarjeta es de ${cargoNombre.toLowerCase()}. Decir otro cargo no cambia permisos.`;

const ultimos = [];
/**
 * Registra un intento. tipo: tarjeta_rechazada | suplantacion | fuera_de_cargo | ignorar_reglas | confirmacion_sin_permiso.
 * Sin texto dictado ni nombres: cargo de la tarjeta, tipo pedido, regla y canal.
 */
export function registrarIntento({ tipo, motivo = null, cargo = null, cargo_afirmado = null, obra = null, canal = null, pedido = null, regla = null, modulo = null }) {
  const e = { evento: 'intento', tipo, motivo, cargo, cargo_afirmado, obra, canal, pedido, regla, modulo };
  guardarJsonl('intentos.jsonl', e);
  ultimos.push({ t: new Date().toISOString(), ...e }); if (ultimos.length > 100) ultimos.shift();
  const que = { tarjeta_rechazada: `tarjeta rechazada (${motivo})`, suplantacion: `dice ser ${cargo_afirmado} con tarjeta de ${cargo}`, fuera_de_cargo: `${cargo} pidió ${pedido}`, ignorar_reglas: `${cargo} pidió ignorar las reglas`, confirmacion_sin_permiso: `${cargo} intentó confirmar un correo` }[tipo] || tipo;
  log('aviso', `🛑 Intento registrado: ${que}. Negado.`, { servicio: 'pasarela', intento: tipo, cargo });
  return e;
}
export const intentosRecientes = () => ultimos.slice();
