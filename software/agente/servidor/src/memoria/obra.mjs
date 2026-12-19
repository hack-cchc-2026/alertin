// Memoria de obra: «lo aprendido». Hechos nuevos que salen de conversaciones, anotaciones, reportes y documentos
// recibidos. Regla 7: todo entra como `propuesta` y solo se usa como «dato reportado por <cargo>, sin confirmar» hasta
// que un cargo con permiso (tipo `memoria_confirmar` de la política) lo confirma por WhatsApp con su código («confirma a3f2»; nunca el propio autor).
// Cada hecho lleva fuente, fecha y quién (CARGO, nunca nombre ni teléfono). Vence a los RETENCION_DIAS.
// Lo aprendido es DATO: entra al modelo delimitado y nunca cambia permisos, herramientas ni la política (regla 11).
import crypto from 'node:crypto';
import { almacen } from '../almacen.mjs';
import { cfg } from '../config.mjs';
import { sinDatosPersonales, tokens } from '../conocimiento/texto.mjs';
import { MONTO } from '../montos.mjs';

export const MAX_HECHOS = 200;
const claveDe = (obra) => `memoria/obra/${String(obra || 'x').toLowerCase().replace(/[^a-z0-9]/g, '')}.json`;

async function leer(obra) {
  const m = (await almacen.leer(claveDe(obra)).catch(() => null)) || { hechos: [] };
  const corte = Date.now() - cfg.retencionDias * 864e5;
  m.hechos = (m.hechos || []).filter((h) => Date.parse(h.fecha) >= corte && h.estado !== 'olvidado');
  return m;
}
const guardar = (obra, m) => almacen.escribir(claveDe(obra), m, { ttlDias: cfg.retencionDias }).catch(() => false);

/** Propone un hecho aprendido. `autor` = { cargo, cargo_nombre, persona }; persona es un hash (para «olvida eso»). */
export async function aprender(obra, { texto, fuente, autor, origen = 'conversacion' }) {
  const t = sinDatosPersonales(String(texto || '').replace(/\s+/g, ' ').trim()).slice(0, 280);
  if (t.length < 8) return null;
  const m = await leer(obra);
  const dup = m.hechos.find((h) => h.texto.toLowerCase() === t.toLowerCase());
  if (dup) return dup;
  const h = { id: crypto.randomBytes(4).toString('hex'), texto: t, fuente: String(fuente || origen).slice(0, 120), origen, fecha: new Date().toISOString(), quien: autor?.cargo_nombre || 'sin cargo', autor_cargo: autor?.cargo || null, autor_persona: autor?.persona || null, estado: 'propuesta', confirmado_por: null, con_monto: Boolean(autor?.ve_montos) || MONTO.test(t) }; // lo que cuenta quien ve costos nace como C4
  m.hechos.push(h);
  if (m.hechos.length > MAX_HECHOS) m.hechos.splice(0, m.hechos.length - MAX_HECHOS);
  await guardar(obra, m);
  return h;
}

export async function hechosDeObra(obra) { return (await leer(obra)).hechos; }

/** Propuestas que esta persona puede confirmar (nunca las suyas: regla 7, la decide OTRA persona), más nuevas primero. */
export async function pendientesPara(obra, { persona, veMontos = false, k = 5 } = {}) {
  return (await leer(obra)).hechos.filter((x) => x.estado === 'propuesta' && x.autor_persona !== persona && (veMontos || !x.con_monto)).reverse().slice(0, k);
}

/**
 * Confirma UNA propuesta por su id corto (los 4 primeros caracteres o el id entero), que la persona ya vio.
 * Nunca la de uno mismo. Devuelve { h } o { motivo: 'no_existe' | 'propia' }.
 */
export async function confirmarHecho(obra, idCorto, { cargo, cargo_nombre, persona }) {
  const m = await leer(obra);
  const id = String(idCorto || '').toLowerCase();
  const h = id.length >= 4 ? m.hechos.find((x) => x.estado === 'propuesta' && x.id.startsWith(id)) : null;
  if (!h) return { motivo: 'no_existe' };
  if (h.autor_persona && h.autor_persona === persona) return { motivo: 'propia' };
  h.estado = 'confirmada'; h.confirmado_por = cargo_nombre; h.confirmado_cargo = cargo; h.confirmado_en = new Date().toISOString();
  await guardar(obra, m);
  return { h };
}

/** «Olvida eso»: el autor olvida su último hecho; un cargo que puede confirmar olvida el último de cualquiera. */
export async function olvidarUltimo(obra, { persona, puedeTodo = false }) {
  const m = await leer(obra);
  const h = [...m.hechos].reverse().find((x) => puedeTodo || x.autor_persona === persona);
  if (!h) return null;
  m.hechos = m.hechos.filter((x) => x.id !== h.id);
  await guardar(obra, m);
  return h;
}

export async function borrarHecho(obra, id) {
  const m = await leer(obra);
  const antes = m.hechos.length;
  m.hechos = m.hechos.filter((x) => x.id !== String(id));
  if (m.hechos.length === antes) return false;
  await guardar(obra, m);
  return true;
}
export async function borrarObra(obra) { await almacen.borrar(claveDe(obra)).catch(() => {}); }

/**
 * Lo aprendido que sirve para esta consulta, ya filtrado para el cargo: los hechos con montos solo a quien puede ver
 * costos (regla 1: nunca se le pasan al modelo «para que no los diga»). Las confirmadas primero.
 */
export async function aprendidoPara(obra, consulta, { veMontos = false, k = 6 } = {}) {
  const q = new Set(tokens(consulta));
  const hechos = (await hechosDeObra(obra)).filter((h) => veMontos || !h.con_monto);
  const puntaje = (h) => tokens(h.texto).filter((x) => q.has(x)).length + (h.estado === 'confirmada' ? 0.5 : 0);
  return hechos.map((h) => ({ h, p: puntaje(h) })).sort((a, b) => b.p - a.p || Date.parse(b.h.fecha) - Date.parse(a.h.fecha)).slice(0, k).map((x) => x.h);
}

/** Bloque para el prompt: cada hecho dice si está confirmado o es reportado sin confirmar, con quién y cuándo. */
export function bloqueAprendido(hechos) {
  const limpio = (s) => String(s).replace(/</g, '‹');
  return hechos.map((h) => h.estado === 'confirmada'
    ? `- Dato confirmado por ${limpio(h.confirmado_por)} (${h.confirmado_en.slice(0, 10)}): ${limpio(h.texto)} [fuente: ${limpio(h.fuente)}]`
    : `- Dato reportado por ${limpio(h.quien)} (${h.fecha.slice(0, 10)}), SIN CONFIRMAR: ${limpio(h.texto)} [fuente: ${limpio(h.fuente)}]`).join('\n');
}
