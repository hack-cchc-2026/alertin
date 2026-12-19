// Funciones PURAS para los módulos de cintura que reportan al servidor del agente (GET {AGENTE}/firmware/api/modulos).
// Sin red ni reloj propio: se prueban con `npm test` (modulos-cintura.test.ts). La lectura con red está en agente-servidor.ts.
import { haceCuanto } from './modulo.ts';

export type ModuloCintura = {
  modulo: string;
  enLinea: boolean;
  ultimaSenal: number | null; // ms epoch
  versionFirmware: string | null;
  estadoVersion: 'al_dia' | 'desactualizada' | 'sin_dato';
  wifiRssi: number | null;
  maquina: string | null;
};

/** ID de módulo válido: mayúsculas, dígitos y guion, 1 a 16 caracteres (RAD-2). */
export const ID_MODULO = /^[A-Z0-9-]{1,16}$/;
export const esIdModulo = (x: unknown): x is string => typeof x === 'string' && ID_MODULO.test(x);

/** Solo el origen de una URL https (o http en localhost para desarrollo). Cualquier otra cosa: null. */
export function origenAgente(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
    return u.origin;
  } catch {
    return null;
  }
}

function fecha(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v < 1e12 ? v * 1000 : v; // acepta segundos o ms
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

function estadoVersion(v: unknown): ModuloCintura['estadoVersion'] {
  const s = typeof v === 'string' ? v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]+/g, '_') : '';
  if (s === 'al_dia' || s === 'ok' || s === 'actual' || s === 'vigente') return 'al_dia';
  if (s.startsWith('desactualizad') || s === 'atrasado' || s === 'atrasada' || s === 'antigua' || s === 'vieja' || s === 'pendiente') return 'desactualizada';
  return 'sin_dato';
}

const textoCorto = (v: unknown, max = 40) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

/** Respuesta del agente → lista limpia. Acepta el arreglo directo o { modulos: [...] }. Lo que no calza se descarta. */
export function normalizarModulos(json: unknown): ModuloCintura[] {
  const lista = Array.isArray(json) ? json : json && typeof json === 'object' && Array.isArray((json as { modulos?: unknown }).modulos) ? (json as { modulos: unknown[] }).modulos : [];
  const vistos = new Set<string>();
  const out: ModuloCintura[] = [];
  for (const x of lista.slice(0, 200)) {
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    if (!esIdModulo(r.modulo) || vistos.has(r.modulo)) continue;
    vistos.add(r.modulo);
    const rssi = typeof r.wifi_rssi === 'number' && Number.isFinite(r.wifi_rssi) ? Math.round(r.wifi_rssi) : null;
    out.push({
      modulo: r.modulo,
      enLinea: r.en_linea === true,
      ultimaSenal: fecha(r.ultima_senal),
      versionFirmware: textoCorto(r.version_firmware, 24),
      estadoVersion: estadoVersion(r.estado_version),
      wifiRssi: rssi,
      maquina: textoCorto(r.maquina),
    });
  }
  // En línea primero, después por ID.
  return out.sort((a, b) => Number(b.enLinea) - Number(a.enLinea) || a.modulo.localeCompare(b.modulo));
}

/** «hace 3 s» o «sin señal todavía». */
export const ultimaSenalTexto = (m: Pick<ModuloCintura, 'ultimaSenal'>, ahora: number) =>
  m.ultimaSenal === null ? 'sin señal todavía' : haceCuanto(Math.max(0, ahora - m.ultimaSenal));

/** Señal wifi en palabras (umbral habitual de ESP32). */
export function wifiTexto(rssi: number | null): { nivel: 'buena' | 'media' | 'debil' | 'sin_dato'; texto: string } {
  if (rssi === null) return { nivel: 'sin_dato', texto: 'sin dato' };
  if (rssi >= -60) return { nivel: 'buena', texto: `buena · ${rssi} dBm` };
  if (rssi >= -72) return { nivel: 'media', texto: `media · ${rssi} dBm` };
  return { nivel: 'debil', texto: `débil · ${rssi} dBm` };
}

/** URLs del monitor incrustable. El token es de SOLO LECTURA (el agente rechaza toda escritura con él). */
export function urlMonitor(origen: string, modulo: string, token: string): string {
  const q = new URLSearchParams({ vista: 'monitor', modulo, token });
  return `${origen}/firmware?${q.toString()}`;
}
export function urlEsquema(origen: string, token: string): string {
  const q = new URLSearchParams({ vista: 'monitor', token });
  return `${origen}/firmware/esquema?${q.toString()}`;
}
