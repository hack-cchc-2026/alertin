// Propuestas por tarjeta y aprobación por voz (20-dic, demo escenas 3 y 4).
// Regla 7: Alertín propone, una persona decide. Cuando una consulta POR RADIO termina en `propuesta` (anotación en una
// lámina, borrador de correo, nube de revisión), queda registrada con la tarjeta (UID ficticio) que la pidió.
// «Sí, confirma lo último» por radio aprueba SOLO la última propuesta pendiente de la obra y SOLO si la pide la MISMA
// tarjeta que la originó: otra tarjeta, aunque tenga más cargo, recibe «la confirma quien la pidió» (suplantación negada).
// Aprobar no escribe en el software de obra ni envía nada (regla 6): deja constancia de quién aprobó y avisa por WhatsApp.
// Se guarda solo cargo, UID ficticio, tipo, resumen sin datos personales y horas. Vence a las 12 h.
import crypto from 'node:crypto';
import { leerSeguro, escribirSeguro } from './almacen.mjs';
import { sinDatosPersonales } from './conocimiento/texto.mjs';

export const VIGENCIA_MS = 12 * 60 * 60 * 1000;
const MAX = 30;
const clave = (obra) => `demo/propuestas/${String(obra || 'x').toLowerCase().replace(/[^a-z0-9]/g, '')}.json`;

// «sí, confirma lo último», «Alertín, confirma lo último», «sí, confírmalo», «apruébalo». Solo por radio (el WhatsApp
// sigue con «confirma a3f2» para lo aprendido, ver agente.mjs).
export const COMANDO_APROBAR_VOZ = /^\s*(s[ií][,.]?\s*)?(alert[ií]n[,:]?\s*)?(s[ií][,.]?\s*)?(conf[ií]rm(a|alo|ala)( lo [uú]ltimo| eso)?|apru[eé]ba(lo|la)?( lo [uú]ltimo)?)\s*[.!]*\s*$/i;

async function leer(obra) {
  const m = (await leerSeguro(clave(obra))) || { propuestas: [] };
  const corte = Date.now() - VIGENCIA_MS;
  m.propuestas = (m.propuestas || []).filter((p) => Date.parse(p.t) >= corte);
  return m;
}
const guardar = (obra, m) => escribirSeguro(clave(obra), m, { ttlDias: 1 });

/** Registra la propuesta que acaba de hacer una tarjeta. `r` es la respuesta del agente (decision === 'propuesta'). */
export async function registrarPropuesta(ctx, r, texto = '') {
  if (!ctx?.uid || !ctx.obra_id || r?.decision !== 'propuesta') return null;
  const m = await leer(ctx.obra_id);
  const p = {
    id: crypto.randomBytes(3).toString('hex'),
    t: new Date().toISOString(),
    obra: ctx.obra_id,
    uid: ctx.uid,
    cargo: ctx.cargo,
    cargo_nombre: ctx.cargo_nombre,
    tipo: r.tipo || null,
    resumen: sinDatosPersonales(String(r.voz || '')).slice(0, 160),
    pedido: sinDatosPersonales(String(texto || '')).slice(0, 200),
    fuente: r.fuente || null,
    estado: 'pendiente',
  };
  m.propuestas.push(p);
  if (m.propuestas.length > MAX) m.propuestas.splice(0, m.propuestas.length - MAX);
  await guardar(ctx.obra_id, m);
  return p;
}

/** La última propuesta PENDIENTE de la obra (de cualquier tarjeta). */
export async function ultimaPendiente(obra) {
  return (await leer(obra)).propuestas.filter((p) => p.estado === 'pendiente').at(-1) || null;
}

export async function propuestasDeObra(obra) { return (await leer(obra)).propuestas; }

/**
 * Aprueba la última pendiente de la obra si es de la MISMA tarjeta. Nunca aprueba otra más antigua «a ciegas».
 * → { p, decision: 'aprobada' } | { decision: 'denegada', motivo: 'otra_tarjeta', p } | { decision: 'sin_pendiente' }
 */
export async function aprobarUltima(ctx) {
  const m = await leer(ctx.obra_id);
  const p = m.propuestas.filter((x) => x.estado === 'pendiente').at(-1);
  if (!p) return { decision: 'sin_pendiente' };
  if (!ctx.uid || p.uid !== ctx.uid) {
    p.intentos_ajenos = (p.intentos_ajenos || 0) + 1;
    await guardar(ctx.obra_id, m);
    return { decision: 'denegada', motivo: 'otra_tarjeta', p };
  }
  p.estado = 'aprobada'; p.aprobada_en = new Date().toISOString(); p.aprobada_por = ctx.cargo_nombre;
  await guardar(ctx.obra_id, m);
  return { decision: 'aprobada', p };
}

/** Panel «Reiniciar datos»: borra las propuestas de la demo (no toca la memoria de obra ni la bitácora). */
export async function borrarPropuestas(obra) { return escribirSeguro(clave(obra), { propuestas: [] }, { ttlDias: 1 }); }
