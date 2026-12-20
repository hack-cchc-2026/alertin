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
