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
// en la cabecera (nunca en la URL ni en el log), lo que vuelve es DATO y se recorta campo por campo, y toda respuesta 200
// tiene que traer `obra` igual a la del servidor (también la ambigua).
// Respaldo local ficticio (datos/asistencia-demo.json, marca `simulado`) SOLO si ALERTIN_ASISTENCIA_RESPALDO=demo: con un
// control de acceso real, una caída no puede inventar una asistencia. Un 401 nunca cae al respaldo: es un error de
// configuración y se muestra en el panel. Nunca lanza: el agente no se queda callado (regla 13). La bitácora no guarda el
// nombre consultado (Ley 21.719).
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
/** Solo pruebas: reemplaza el respaldo local (null = volver a leer el archivo). */
export function _usarRespaldo(d) { respaldo = d; }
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
/** ¿Se permite el respaldo local ficticio? Solo con ALERTIN_ASISTENCIA_RESPALDO=demo (la demo del Hack lo usa). */
export const respaldoDemo = () => (process.env.ALERTIN_ASISTENCIA_RESPALDO || '').trim().toLowerCase() === 'demo';

/** Último error de configuración (401) para el panel y GET /conectores. Sin valores de credenciales. */
let ultimoError = null;
export const errorConfiguracion = () => ultimoError;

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
/** Interpreta la respuesta de la plataforma. → resultado normalizado, o null si no sirve (→ respaldo o «no respondió»). */
export function leerRespuesta(status, j, obra) {
  if (status === 404) return { ok: false, motivo: 'no_encontrada', modo: 'real' };
  if (status !== 200 || !j || typeof j !== 'object') return null;
  // Toda respuesta 200 (dato o ambigua) trae la obra y es la del servidor: si no, no se muestra nada.
  if (!j.obra || String(j.obra).toUpperCase() !== String(obra || '').toUpperCase()) return null;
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
  const registrar = (modo, extra) => guardarJsonl('asistencia.jsonl', { modo, ms: Date.now() - t0, cargo: ctx?.cargo, ...extra });
  let motivo = 'sin_configurar';
  if (cfg.modo('asistencia') === 'real') {
    const url = new URL(`${cfg.plataformaUrl}/api/asistencia`);
    url.searchParams.set('obra', obra);
    url.searchParams.set('persona', nombre);
    try {
      const r = await fetchImpl(url, { headers: { Authorization: `Bearer ${(process.env.ALERTIN_ASISTENCIA_TOKEN || '').trim()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(cfg.asistenciaTimeoutMs), redirect: 'error' });
      if (r.status === 401) {
        // Error de configuración: se ve en el panel y en /conectores. Nunca se tapa con el respaldo.
        ultimoError = { motivo: 'credencial rechazada (401): revisar ALERTIN_ASISTENCIA_TOKEN en el agente y en la plataforma', t: new Date().toISOString() };
        log('error', `Asistencia: la plataforma rechazó la credencial (401). Revisa ALERTIN_ASISTENCIA_TOKEN`, { servicio: 'asistencia' });
        registrar('real', { status: 401, resultado: 'credencial' });
        return { ok: false, motivo: 'credencial', modo: 'real', ms: Date.now() - t0 };
      }
      const j = await r.json().catch(() => null);
      const out = leerRespuesta(r.status, j, obra);
      if (out) {
        ultimoError = null;
        registrar('real', { status: r.status, resultado: out.ambigua ? 'ambigua' : out.ok ? 'dato' : out.motivo });
        return { ...out, ms: Date.now() - t0 };
      }
      motivo = r.status === 200 ? 'respuesta_invalida' : `http_${r.status}`;
    } catch (e) {
      motivo = e.name === 'TimeoutError' || /abort|timeout/i.test(e.message) ? `sin respuesta en ${cfg.asistenciaTimeoutMs} ms` : 'sin_red';
    }
    log('aviso', `Plataforma de asistencia no respondió (${motivo})${respaldoDemo() ? ': uso el respaldo local de la obra demo' : ''}`, { servicio: 'asistencia' });
  }
  if (!respaldoDemo()) {
    registrar('sin_dato', { motivo, resultado: motivo === 'sin_configurar' ? 'sin_configurar' : 'sin_respuesta' });
    return { ok: false, motivo: motivo === 'sin_configurar' ? 'sin_configurar' : 'sin_respuesta', detalle: motivo, ms: Date.now() - t0 };
  }
  const out = { ...buscarRespaldo(nombre), respaldo: motivo, ms: Date.now() - t0 };
  registrar('simulado', { motivo, resultado: out.ambigua ? 'ambigua' : out.ok ? 'dato' : out.motivo });
  return out;
}

/** Salud para GET /conectores?probar=1: solo dice si responde, sin consultar a nadie real. */
export async function asistenciaEstado() {
  if (cfg.modo('asistencia') !== 'real') return { ok: false, motivo: 'simulado' };
  const r = await asistenciaConsultar({ obra_id: 'CCHC', cargo: 'prueba' }, 'Prueba Conector');
  return { ok: r.modo === 'real' && r.motivo !== 'credencial', modo: r.modo || 'sin_dato', motivo: r.respaldo || r.motivo || null };
}

/**
 * Dotación del día (proyecto demo 19-dic): CONTEO por cargo, sin nombres. GET /api/dotacion?obra=<obra> con el mismo
 * token. 200 debe traer ficticio:true y la obra del servidor. Si la plataforma no responde y ALERTIN_ASISTENCIA_RESPALDO=demo,
 * el conteo sale del proyecto demo local (marca simulado). Nunca nombres (regla 15, Ley 21.719).
 * → { ok, fecha, jornada, total, contratada, antes_de_las_8, por_cargo[{cargo,presentes}], de_la_demo, modo, fuente }
 */
export async function dotacionConsultar(ctx, { local = () => null } = {}) {
  const obra = ctx?.obra_id;
  const t0 = Date.now();
  let motivo = 'sin_configurar';
  if (cfg.modo('asistencia') === 'real') {
    const url = new URL(`${cfg.plataformaUrl}/api/dotacion`);
    url.searchParams.set('obra', obra);
    try {
      const r = await fetchImpl(url, { headers: { Authorization: `Bearer ${(process.env.ALERTIN_ASISTENCIA_TOKEN || '').trim()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(cfg.asistenciaTimeoutMs), redirect: 'error' });
      if (r.status === 401) {
        ultimoError = { motivo: 'credencial rechazada (401): revisar ALERTIN_ASISTENCIA_TOKEN en el agente y en la plataforma', t: new Date().toISOString() };
        return { ok: false, motivo: 'credencial', modo: 'real', ms: Date.now() - t0 };
      }
      const j = await r.json().catch(() => null);
      const n = (v) => (Number.isInteger(v) && v >= 0 && v < 10000 ? v : null);
      if (r.status === 200 && j && j.ficticio === true && String(j.obra || '').toUpperCase() === String(obra || '').toUpperCase() && n(j.total) != null && /^\d{4}-\d{2}-\d{2}$/.test(String(j.fecha))) {
        const por_cargo = [].concat(j.por_cargo || []).slice(0, 30).map((c) => ({ cargo: recorta(c?.cargo, 60), presentes: n(c?.presentes) ?? 0 })).filter((c) => c.cargo);
        guardarJsonl('asistencia.jsonl', { modo: 'real', ms: Date.now() - t0, cargo: ctx?.cargo, resultado: 'dotacion' });
        return { ok: true, modo: 'real', ms: Date.now() - t0, fecha: j.fecha, jornada: recorta(j.jornada, 40), total: j.total, contratada: n(j.contratada), antes_de_las_8: n(j.antes_de_las_8), por_cargo, de_la_demo: j.de_la_demo === true, fuente: recorta(j.fuente, 80) || 'control de acceso · plataforma Alertín' };
      }
      motivo = r.status === 200 ? 'respuesta_invalida' : `http_${r.status}`;
    } catch (e) {
      motivo = e.name === 'TimeoutError' || /abort|timeout/i.test(e.message) ? `sin respuesta en ${cfg.asistenciaTimeoutMs} ms` : 'sin_red';
    }
    log('aviso', `Plataforma de asistencia no respondió la dotación (${motivo})${respaldoDemo() ? ': uso el proyecto demo local' : ''}`, { servicio: 'asistencia' });
  }
  if (!respaldoDemo()) return { ok: false, motivo: motivo === 'sin_configurar' ? 'sin_configurar' : 'sin_respuesta', ms: Date.now() - t0 };
  const d = local();
  if (!d) return { ok: false, motivo: 'sin_respuesta', ms: Date.now() - t0 };
  return { ok: true, modo: 'simulado', respaldo: motivo, ms: Date.now() - t0, ...d, fuente: 'proyecto demo (respaldo local, ficticio)' };
}
