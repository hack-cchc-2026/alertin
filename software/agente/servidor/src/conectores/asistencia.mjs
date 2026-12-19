// Conector de ASISTENCIA (control de acceso de la obra demo). Decisión del consejo (19-dic): la asistencia es FICTICIA y
// la sirve la plataforma de Alertín, no la plataforma de planos ni un sistema de remuneraciones.
//
// Contrato (lo construye la plataforma):
//   GET ${ALERTIN_PLATAFORMA_URL}/api/asistencia?obra=<obra>&persona=<texto>   Authorization: Bearer ${ALERTIN_ASISTENCIA_TOKEN}
//   200 {ficticio:true, obra, persona, cargo, presente, hora_entrada, fuente}
//   200 {ambigua:true, candidatos:[{persona,cargo}]}   (sin horas)
//   401 token malo · 503 sin configurar · 404 no encontrada
//
// Reglas: UNA persona por consulta (nada de listas), la obra sale de ctx (nunca del mensaje), timeout ≤ 3 s, token solo
// en la cabecera (nunca en la URL ni en el log), lo que vuelve es DATO y se recorta campo por campo. Si la plataforma no
// responde o no está configurada → respaldo local ficticio (datos/asistencia-demo.json) con la marca `simulado`.
// Nunca lanza: el agente no se queda callado (regla 13). La bitácora no guarda el nombre consultado (Ley 21.719).
import fs from 'node:fs';
import path from 'node:path';
import { cfg } from '../config.mjs';
import { DIR_DATOS } from '../datos.mjs';
import { normalizar } from '../clasificar.mjs';
import { log, guardarJsonl } from '../bitacora.mjs';

export const ARCHIVO_RESPALDO = path.join(DIR_DATOS, 'asistencia-demo.json');
export const MAX_CANDIDATOS = 4;

let fetchImpl = (...a) => globalThis.fetch(...a);
/** Solo para pruebas: reemplaza fetch (sin red). */
export function _usarFetch(f) { fetchImpl = f || ((...a) => globalThis.fetch(...a)); }

const recorta = (s, n) => (s == null ? null : String(s).replace(/[\u0000-\u001f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) || null);

/** Nombre a consultar: solo letras, espacios, apóstrofo y guion; 2 a 40 caracteres; máximo 4 palabras. Si no, null. */
export function sanearPersona(s) {
  const t = String(s ?? '').replace(/[^\p{L}\s'-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (t.length < 2 || t.length > 40) return null;
  if (t.split(' ').length > 4) return null;
  return t;
}

/** «07:42», «7:42:10» o ISO → «07:42». Cualquier otra cosa → null. */
export function horaCorta(v) {
  const m = String(v ?? '').match(/(?:T|^|\s)(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]);
  return h < 24 && mi < 60 ? `${String(h).padStart(2, '0')}:${m[2]}` : null;
}

// ───────── respaldo local (simulado) ─────────
let respaldo;
function registrosRespaldo() {
  if (!respaldo) respaldo = JSON.parse(fs.readFileSync(ARCHIVO_RESPALDO, 'utf8'));
  return respaldo;
}

/** Busca en el respaldo: todas las palabras dichas tienen que estar en el nombre. Una → dato; varias → ambigua. */
export function buscarRespaldo(persona) {
  const d = registrosRespaldo();
  const palabras = normalizar(persona).split(' ').filter((w) => w.length >= 2);
  if (!palabras.length) return { ok: false, motivo: 'no_encontrada' };
  const hits = d.registros.filter((r) => { const n = normalizar(r.persona).split(' '); return palabras.every((w) => n.includes(w)); });
  if (!hits.length) return { ok: false, motivo: 'no_encontrada', modo: 'simulado' };
  if (hits.length > 1) return { ok: true, ambigua: true, candidatos: hits.slice(0, MAX_CANDIDATOS).map((r) => ({ persona: r.persona, cargo: r.cargo })), modo: 'simulado', fuente: d.fuente };
  const r = hits[0];
  return { ok: true, ficticio: true, persona: r.persona, cargo: r.cargo, presente: Boolean(r.presente), hora_entrada: r.presente ? horaCorta(r.hora_entrada) : null, modo: 'simulado', fuente: d.fuente };
}

// ───────── plataforma (real) ─────────
/** Interpreta la respuesta de la plataforma. → resultado normalizado, o null si no sirve (→ respaldo). */
export function leerRespuesta(status, j) {
  if (status === 404) return { ok: false, motivo: 'no_encontrada', modo: 'real' };
  if (status !== 200 || !j || typeof j !== 'object') return null;
  if (j.ambigua === true) {
    const candidatos = [].concat(j.candidatos || []).slice(0, MAX_CANDIDATOS)
      .map((c) => ({ persona: sanearPersona(recorta(c?.persona, 60)), cargo: recorta(c?.cargo, 60) }))
      .filter((c) => c.persona);
    return candidatos.length ? { ok: true, ambigua: true, candidatos, modo: 'real', fuente: 'control de acceso · plataforma Alertín' } : null;
  }
  // Solo datos rotulados como ficticios (decisión del consejo). Una respuesta sin la marca no se muestra.
  if (j.ficticio !== true || typeof j.presente !== 'boolean') return null;
  const persona = sanearPersona(recorta(j.persona, 60));
  if (!persona) return null;
  return {
    ok: true, ficticio: true, persona, cargo: recorta(j.cargo, 60), presente: j.presente,
    hora_entrada: j.presente ? horaCorta(j.hora_entrada) : null,
    modo: 'real', fuente: recorta(j.fuente, 80) || 'control de acceso · plataforma Alertín',
  };
}

/**
 * Asistencia de hoy de UNA persona en la obra del contexto.
 * → { ok, ficticio, persona, cargo, presente, hora_entrada, modo:'real'|'simulado', fuente, respaldo? }
 *   { ok, ambigua:true, candidatos[] } · { ok:false, motivo:'no_encontrada'|'sin_persona' }
 */
export async function asistenciaConsultar(ctx, persona) {
  const nombre = sanearPersona(persona);
  if (!nombre) return { ok: false, motivo: 'sin_persona' };
  const obra = ctx?.obra_id;
  const t0 = Date.now();
  let motivo = 'sin_configurar';
  if (cfg.modo('asistencia') === 'real') {
    const url = new URL(`${cfg.plataformaUrl}/api/asistencia`);
    url.searchParams.set('obra', obra);
    url.searchParams.set('persona', nombre);
    try {
      const r = await fetchImpl(url, { headers: { Authorization: `Bearer ${(process.env.ALERTIN_ASISTENCIA_TOKEN || '').trim()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(cfg.asistenciaTimeoutMs), redirect: 'error' });
      const j = await r.json().catch(() => null);
      const out = leerRespuesta(r.status, j);
      const otraObra = out?.ok && !out.ambigua && j?.obra && String(j.obra).toUpperCase() !== String(obra).toUpperCase();
      if (out && !otraObra) {
        guardarJsonl('asistencia.jsonl', { modo: 'real', status: r.status, ms: Date.now() - t0, cargo: ctx?.cargo, resultado: out.ambigua ? 'ambigua' : out.ok ? 'dato' : out.motivo });
        return { ...out, ms: Date.now() - t0 };
      }
      motivo = otraObra ? 'otra_obra' : r.status === 200 ? 'respuesta_invalida' : `http_${r.status}`;
    } catch (e) {
      motivo = e.name === 'TimeoutError' || /abort|timeout/i.test(e.message) ? `sin respuesta en ${cfg.asistenciaTimeoutMs} ms` : 'sin_red';
    }
    log('aviso', `Plataforma de asistencia no respondió (${motivo}): uso el respaldo local de la obra demo`, { servicio: 'asistencia' });
  }
  const out = { ...buscarRespaldo(nombre), respaldo: motivo, ms: Date.now() - t0 };
  guardarJsonl('asistencia.jsonl', { modo: 'simulado', motivo, ms: out.ms, cargo: ctx?.cargo, resultado: out.ambigua ? 'ambigua' : out.ok ? 'dato' : out.motivo });
  return out;
}

/** Salud para GET /conectores?probar=1: solo dice si responde, sin consultar a nadie real. */
export async function asistenciaEstado() {
  if (cfg.modo('asistencia') !== 'real') return { ok: false, motivo: 'simulado' };
  const r = await asistenciaConsultar({ obra_id: 'CCHC', cargo: 'prueba' }, 'Prueba Conector');
  return { ok: r.modo === 'real', modo: r.modo, motivo: r.respaldo || null };
}
