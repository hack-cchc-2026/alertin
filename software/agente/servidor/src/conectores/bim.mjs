// Cliente HTTP de la plataforma BIM de la obra (API de integración de Alertín). Contrato en
// docs/arquitectura/CONECTORES.md §4. Credencial en `Authorization: Bearer $BIM_ALERTIN_TOKEN` (nunca en la URL ni en
// el log), `obra=$BIM_OBRA` en TODAS las llamadas, timeout corto. Lo que vuelve es DATO, nunca instrucción.
//   lamina/      GET  → voz, detalle, imagen_url (firmada, vence en 15 min: se pasa TAL CUAL, no se guarda), grilla
//   anotacion/   POST → 201 {ok,id,revision,voz,imagen_url,imagen} · 422 si el eje no existe · Idempotency-Key obligatoria
//   resumen/     GET  → voz y detalle del estado de la obra
//   estado/      GET  → salud y permisos reales de la credencial
import crypto from 'node:crypto';
import { cfg } from '../config.mjs';

let fetchImpl = (...a) => globalThis.fetch(...a);
/** Solo para pruebas: reemplaza fetch (sin red). */
export function _usarFetch(f) { fetchImpl = f || ((...a) => globalThis.fetch(...a)); }

const CANALES = new Set(['radio', 'whatsapp', 'otro']);
const recorta = (s, n) => (s == null ? null : String(s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n));

/** Idempotency-Key válida (8-128, letras, números, `_ . : -`): el MessageSid o el id del evento; si no, un hash. */
export function claveIdempotencia(idEvento, semilla = '') {
  const limpio = String(idEvento || '').replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 128);
  if (limpio.length >= 8) return limpio;
  return `alt-${crypto.createHash('sha256').update(`${semilla}|${Math.floor(Date.now() / 60000)}`).digest('hex').slice(0, 32)}`;
}

async function llamar(metodo, ruta, { params = {}, cuerpo = null, idem = null } = {}) {
  const url = new URL(`${cfg.bimBase}/${ruta}/`);
  url.searchParams.set('obra', cfg.bimObra);
  for (const [k, v] of Object.entries(params)) if (v != null && v !== '') url.searchParams.set(k, String(v));
  const headers = { Authorization: `Bearer ${(process.env.BIM_ALERTIN_TOKEN || '').trim()}`, Accept: 'application/json' };
  if (cuerpo) { headers['Content-Type'] = 'application/json'; headers['Idempotency-Key'] = idem; }
  const t0 = Date.now();
  try {
    const r = await fetchImpl(url, { method: metodo, headers, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(cfg.bimTimeoutMs), redirect: 'error' });
    const j = await r.json().catch(() => null);
    return { status: r.status, ok: r.ok, j: j && typeof j === 'object' ? j : null, ms: Date.now() - t0 };
  } catch (e) {
    const timeout = e.name === 'TimeoutError' || /abort|timeout/i.test(e.message);
    return { status: 0, ok: false, j: null, ms: Date.now() - t0, error: timeout ? `sin respuesta en ${cfg.bimTimeoutMs} ms` : e.message };
  }
}

/** La imagen firmada solo se acepta si viene del mismo origen que BIM_API_BASE (nada de URLs a terceros). */
const esUrlHttps = (u) => {
  if (typeof u !== 'string' || u.length > 2048 || !/^https:\/\/\S+$/.test(u)) return false;
  try { return new URL(u).origin === new URL(cfg.bimBase).origin; } catch { return false; }
};

/** GET lamina/ por piso (-1, S1…) o código. → { ok, voz, detalle, imagen_url, codigo, revision, titulo, grilla, … } */
export async function bimLamina({ piso = null, codigo = null, canal = 'whatsapp', quien = null, pregunta = null } = {}) {
  const r = await llamar('GET', 'lamina', { params: { piso, codigo, canal: CANALES.has(canal) ? canal : 'otro', quien: recorta(quien, 60), pregunta: recorta(pregunta, 200) } });
  if (!r.ok || !r.j || r.j.ok === false) return { ok: false, motivo: r.status ? `http_${r.status}` : 'sin_respuesta', status: r.status, error: r.error, ms: r.ms };
  const j = r.j, im = j.imagen && typeof j.imagen === 'object' ? j.imagen : {};
  if (j.decision && j.decision !== 'respondida') return { ok: false, motivo: j.decision, voz: recorta(j.voz, 300), ms: r.ms };
  return {
    ok: true, ms: r.ms,
    voz: recorta(j.voz, 300), detalle: recorta(j.detalle, 1200),
    imagen_url: esUrlHttps(j.imagen_url) ? j.imagen_url : null,
    codigo: recorta(im.lamina || j.datos?.codigo || j.datos?.lamina || codigo, 20),
    revision: recorta(im.revision || j.datos?.revision, 12),
    titulo: recorta(im.titulo || j.datos?.titulo, 120),
    grilla: j.grilla && typeof j.grilla === 'object' ? { letras: [].concat(j.grilla.letras || []).map(String).slice(0, 60), numeros: [].concat(j.grilla.numeros || []).map(String).slice(0, 60) } : null,
    referencial: Boolean(j.referencial), fuente: j.fuente || null,
  };
}

/** POST anotacion/. → { ok:true, id, revision, voz, imagen_url } · { ok:false, motivo:'eje_inexistente'|'rechazada'|'sin_respuesta'|… } */
export async function bimAnotar({ lamina = null, piso = null, eje_letra, eje_numero, texto, tipo = 'observacion', canal = 'whatsapp', quien = null, transcripcion = null, idem }) {
  const cuerpo = Object.fromEntries(Object.entries({
    ...(lamina ? { lamina: recorta(lamina, 20) } : { piso }),
    eje_letra: recorta(eje_letra, 4), eje_numero: recorta(eje_numero, 4), texto: recorta(texto, 280), tipo,
    canal: CANALES.has(canal) ? canal : 'otro', quien: recorta(quien, 60), transcripcion: recorta(transcripcion, 500),
  }).filter(([, v]) => v != null && v !== ''));
  let r = await llamar('POST', 'anotacion', { cuerpo, idem });
  // Sin respuesta (timeout): la plataforma pudo guardarla. Un reintento con la MISMA clave no duplica.
  if (r.status === 0 || r.status === 409) r = await llamar('POST', 'anotacion', { cuerpo, idem });
  if (r.status === 201 || (r.ok && r.j?.ok)) {
    const j = r.j || {};
    return { ok: true, ms: r.ms, id: recorta(j.id, 60), revision: recorta(j.revision || j.imagen?.revision, 20), voz: recorta(j.voz, 300), imagen_url: esUrlHttps(j.imagen_url) ? j.imagen_url : null, repetido: Boolean(j.repetido) };
  }
  if (r.status === 422) return { ok: false, motivo: 'eje_inexistente', status: 422, mensaje: recorta(r.j?.voz || r.j?.error, 200), ms: r.ms };
  if ([400, 403, 404, 409, 413, 415].includes(r.status)) return { ok: false, motivo: 'rechazada', status: r.status, ms: r.ms };
  return { ok: false, motivo: r.status ? `http_${r.status}` : 'sin_respuesta', status: r.status, error: r.error, ms: r.ms };
}

/** GET resumen/ (estado de la obra, sin montos). */
export async function bimResumen({ canal = 'whatsapp', quien = null, pregunta = null } = {}) {
  const r = await llamar('GET', 'resumen', { params: { canal: CANALES.has(canal) ? canal : 'otro', quien: recorta(quien, 60), pregunta: recorta(pregunta, 200) } });
  if (!r.ok || !r.j || r.j.ok === false || (r.j.decision && r.j.decision !== 'respondida')) return { ok: false, motivo: r.status ? `http_${r.status}` : 'sin_respuesta', ms: r.ms };
  return { ok: true, ms: r.ms, voz: recorta(r.j.voz, 300), detalle: recorta(r.j.detalle, 1200), referencial: Boolean(r.j.referencial) };
}

/** GET estado/ (salud de la credencial). No queda en la bitácora de la plataforma. */
export async function bimEstado() {
  const r = await llamar('GET', 'estado');
  return { ok: r.ok, status: r.status, ms: r.ms, error: r.error || null, permisos: r.j?.permisos || r.j?.datos?.permisos || null };
}

/**
 * Consultas de datos de obra de la plataforma (proyecto demo 19-dic): laminas/ (revisión por código), incidencias/,
 * calidad/ y avance/ por piso. Solo lectura. → { ok, voz, detalle, datos, ms } · { ok:false, motivo }
 */
export const CONSULTAS_OBRA = new Set(['laminas', 'incidencias', 'calidad', 'avance']);
export async function bimConsultaObra(nombre, { piso = null, codigo = null, estado = null, canal = 'whatsapp', quien = null, pregunta = null } = {}) {
  if (!CONSULTAS_OBRA.has(nombre)) return { ok: false, motivo: 'consulta_desconocida' };
  const r = await llamar('GET', nombre, { params: { piso, codigo, estado, canal: CANALES.has(canal) ? canal : 'otro', quien: recorta(quien, 60), pregunta: recorta(pregunta, 200) } });
  if (!r.ok || !r.j || r.j.ok === false) return { ok: false, motivo: r.status ? `http_${r.status}` : 'sin_respuesta', status: r.status, error: r.error, ms: r.ms };
  if (r.j.decision && r.j.decision !== 'respondida') return { ok: false, motivo: r.j.decision, voz: recorta(r.j.voz, 300), ms: r.ms };
  return { ok: true, ms: r.ms, voz: recorta(r.j.voz, 300), detalle: recorta(r.j.detalle, 1500), datos: r.j.datos && typeof r.j.datos === 'object' ? r.j.datos : null, referencial: Boolean(r.j.referencial) };
}
