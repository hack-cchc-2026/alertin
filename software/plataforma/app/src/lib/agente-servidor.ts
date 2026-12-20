import 'server-only';
import { normalizarModulos, origenAgente, type ModuloCintura } from './modulos-cintura';

// Lectura, desde el servidor, de los módulos de cintura que reportan al servidor del agente.
// Variables SOLO de servidor (nunca NEXT_PUBLIC_): ALERTIN_AGENTE_URL y ALERTIN_MONITOR_TOKEN (solo lectura).
// Nunca registra el token ni la URL con el token: si algo falla, el log dice solo el motivo.

export type ConfigAgente = { origen: string; token: string } | null;

export function configAgente(): ConfigAgente {
  const origen = origenAgente(process.env.ALERTIN_AGENTE_URL);
  const token = (process.env.ALERTIN_MONITOR_TOKEN ?? '').trim();
  if (!origen || token.length < 16) return null;
  return { origen, token };
}

export type LecturaModulos =
  | { estado: 'ok'; modulos: ModuloCintura[]; ahora: number }
  | { estado: 'sin_configurar' | 'sin_respuesta'; modulos: []; ahora: number };

export async function leerModulos(): Promise<LecturaModulos> {
  const cfg = configAgente();
  const ahora = Date.now();
  if (!cfg) return { estado: 'sin_configurar', modulos: [], ahora };
  try {
    const r = await fetch(`${cfg.origen}/firmware/api/modulos`, {
      headers: { 'x-alertin-token': cfg.token, accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) {
      console.warn(`[dispositivos] el agente respondió ${r.status} al listar módulos`);
      return { estado: 'sin_respuesta', modulos: [], ahora };
    }
    return { estado: 'ok', modulos: normalizarModulos(await r.json()), ahora: Date.now() };
  } catch (e) {
    console.warn(`[dispositivos] sin respuesta del agente: ${e instanceof Error ? e.name : 'error'}`);
    return { estado: 'sin_respuesta', modulos: [], ahora };
  }
}

/** Quién está activo ahora (organigrama en verde). Sin configurar o sin respuesta: lista vacía (el organigrama queda como antes). */
export async function leerActivosAgente(): Promise<unknown> {
  const cfg = configAgente();
  if (!cfg) return null;
  try {
    const r = await fetch(`${cfg.origen}/firmware/api/activos`, {
      headers: { 'x-alertin-token': cfg.token, accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) { console.warn(`[organigrama] el agente respondió ${r.status} a activos`); return null; }
    return await r.json();
  } catch (e) {
    console.warn(`[organigrama] sin respuesta del agente: ${e instanceof Error ? e.name : 'error'}`);
    return null;
  }
}

/** GET genérico al agente con el token del monitor. null si no hay config o no responde (nunca lanza). */
async function leerAgente(ruta: string, ms = 2500): Promise<{ status: number; json: unknown } | null> {
  const cfg = configAgente();
  if (!cfg) return null;
  try {
    const r = await fetch(`${cfg.origen}${ruta}`, {
      headers: { 'x-alertin-token': cfg.token, accept: 'application/json' }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(ms),
    });
    if (!r.ok) { console.warn(`[agente] ${ruta.split('?')[0]} respondió ${r.status}`); return { status: r.status, json: null }; }
    return { status: r.status, json: await r.json() };
  } catch (e) {
    console.warn(`[agente] ${ruta.split('?')[0]} sin respuesta: ${e instanceof Error ? e.name : 'error'}`);
    return null;
  }
}

/** Eventos del contrato (GET /eventos, CONTRATO-EVENTOS.md §3). `estado` dice por qué viene vacío. */
export async function leerEventosAgente(desde: string | null): Promise<{ estado: 'ok' | 'sin_configurar' | 'sin_respuesta' | 'sin_endpoint'; json: unknown }> {
  if (!configAgente()) return { estado: 'sin_configurar', json: null };
  const q = new URLSearchParams({ limite: '100' });
  if (desde) q.set('desde', desde);
  const r = await leerAgente(`/eventos?${q}`);
  if (!r) return { estado: 'sin_respuesta', json: null };
  if (r.status === 404 || r.status === 403 || r.status === 401) return { estado: 'sin_endpoint', json: null };
  return { estado: r.json ? 'ok' : 'sin_respuesta', json: r.json };
}

// La salud cambia lento y /monitor.json hace sondas externas: se guarda 25 s por instancia.
let saludCache: { t: number; json: unknown } | null = null;
export async function leerSaludAgente(): Promise<unknown> {
  if (saludCache && Date.now() - saludCache.t < 25_000) return saludCache.json;
  const r = await leerAgente('/monitor.json', 8000);
  const json = r?.json ?? null;
  if (json) saludCache = { t: Date.now(), json };
  return json;
}
