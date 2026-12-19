import 'server-only';
import { normalizarModulos, origenAgente, type ModuloCintura } from './modulos-cintura';
import { normalizarChat, radioOficial, type MensajeChat } from './chat';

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

export type LecturaChat =
  | { estado: 'ok'; mensajes: MensajeChat[] }
  | { estado: 'sin_configurar' | 'sin_respuesta'; mensajes: [] };

/** Chat de la obra (GET {AGENTE}/firmware/api/conversaciones), filtrado por módulo. Solo lectura, token de monitor. */
export async function leerConversaciones(modulo: string | null, desde: string | null): Promise<LecturaChat> {
  const cfg = configAgente();
  if (!cfg) return { estado: 'sin_configurar', mensajes: [] };
  const q = new URLSearchParams();
  if (modulo) q.set('modulo', modulo);
  if (desde) q.set('desde', desde);
  try {
    const r = await fetch(`${cfg.origen}/firmware/api/conversaciones?${q.toString()}`, {
      headers: { 'x-alertin-token': cfg.token, accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) {
      console.warn(`[monitor] el agente respondió ${r.status} al leer conversaciones`);
      return { estado: 'sin_respuesta', mensajes: [] };
    }
    return { estado: 'ok', mensajes: normalizarChat(await r.json()) };
  } catch (e) {
    console.warn(`[monitor] sin respuesta del agente: ${e instanceof Error ? e.name : 'error'}`);
    return { estado: 'sin_respuesta', mensajes: [] };
  }
}

export type LecturaRadioOficial = {
  estado: 'ok' | 'sin_configurar' | 'sin_respuesta';
  modulo: string | null;
  radio: ModuloCintura | null;
  mensajes: MensajeChat[];
  ahora: number;
};

/** La Radio 1 del Monitor: qué módulo es (ALERTIN_RADIO_OFICIAL o el primero que reporta), su estado y su chat. */
export async function leerRadioOficial(desde: string | null = null): Promise<LecturaRadioOficial> {
  const lectura = await leerModulos();
  const modulo = radioOficial(process.env.ALERTIN_RADIO_OFICIAL, lectura.modulos);
  const radio = modulo ? lectura.modulos.find((m) => m.modulo === modulo) ?? null : null;
  if (lectura.estado !== 'ok' || !modulo) return { estado: lectura.estado, modulo, radio, mensajes: [], ahora: Date.now() };
  const chat = await leerConversaciones(modulo, desde);
  return { estado: chat.estado, modulo, radio, mensajes: chat.mensajes, ahora: Date.now() };
}
