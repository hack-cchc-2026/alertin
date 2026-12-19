// Funciones PURAS del módulo de cintura: sin React, sin red, sin reloj propio. Se prueban con `npm test` (modulo.test.ts).
// Solo importa tipos (se borran al compilar), así Node las corre directo sin Next.
import type { EstadoModulo, EventoModulo } from './tipos';

// Más de 15 s sin señal = «sin señal». El módulo manda estado cada 5 s: son 3 latidos perdidos.
export const LIMITE_SIN_SENAL_MS = 15_000;
// Meta de la demo: la tarjeta tiene que responder en menos de 1 s (regla 13: acuse en < 1 s).
export const META_LATENCIA_MS = 1_000;
export const LATENCIA_LENTA_MS = 2_000;
// Cuántos hechos recuerda la pantalla.
export const MAX_EVENTOS = 40;

export const NOMBRE_MAQUINA: Record<string, string> = {
  arranque: 'Arrancando',
  reposo: 'En reposo',
  'con tarjeta': 'Con tarjeta',
  captando: 'Escuchando',
  'esperando respuesta': 'Esperando respuesta',
  hablando: 'Hablando',
  error: 'Con falla',
  desconocida: 'Desconocido',
};

export const NOMBRE_PIEZA: Record<string, string> = {
  nfc: 'lector de tarjetas',
  mic: 'micrófono',
  dac: 'parlante',
  wifi: 'wifi',
  sd: 'tarjeta SD',
  enlace: 'enlace con el PC',
  bateria: 'batería',
  otra: 'otra pieza',
};

export const nombreMaquina = (m: string | null | undefined) => (m ? NOMBRE_MAQUINA[m] ?? m : 'Sin datos');
export const nombrePieza = (p: string) => NOMBRE_PIEZA[p] ?? p;

const texto = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/** 640 → «0,64 s». Coma decimal chilena. */
export function segundos(ms: number): string {
  return `${(ms / 1000).toFixed(2).replace('.', ',')} s`;
}

/** Una línea para la bitácora del módulo. Solo dice lo que el módulo reportó: no inventa que algo «se envió» o «funciona». */
export function describirEvento(e: Pick<EventoModulo, 'tipo' | 'payload' | 'uid' | 'permitido'>): string {
  const p = e.payload ?? {};
  switch (e.tipo) {
    case 'hola': {
      const v = texto(p.version);
      return `Módulo encendido${v ? ` · v${v}` : ''}`;
    }
    case 'tarjeta':
      return e.permitido === false ? `Tarjeta ${e.uid ?? ''} · no válida`.replace('  ', ' ') : `Tarjeta ${e.uid ?? ''}`.trim();
    case 'boton':
      return `${texto(p.boton).toUpperCase() || 'BOTÓN'} ${p.estado === 'suelto' ? 'suelto' : 'apretado'}`;
    case 'audio_fin': {
      const motivo = texto(p.motivo);
      const dur = typeof p.duracion_ms === 'number' ? segundos(p.duracion_ms) : '';
      return `Fin de la captura${[motivo, dur].filter(Boolean).length ? ` · ${[motivo, dur].filter(Boolean).join(' · ')}` : ''}`;
    }
    case 'error': {
      const detalle = texto(p.detalle);
      return `Falla en ${nombrePieza(texto(p.pieza) || 'otra')}${detalle ? `: ${detalle}` : ''}`;
    }
  }
}

export type ConexionModulo = { estado: 'en_linea' | 'sin_senal'; haceMs: number | null };

/** «Conectado» se calcula, no se guarda: si el cable se suelta nadie escribe «desconectado». `ahora` en ms, lo pone quien llama. */
export function conexionModulo(vistoEn: string | null | undefined, ahora: number): ConexionModulo {
  const t = vistoEn ? Date.parse(vistoEn) : NaN;
  if (Number.isNaN(t)) return { estado: 'sin_senal', haceMs: null };
  const hace = Math.max(0, ahora - t); // un reloj adelantado no da tiempos negativos
  return { estado: hace > LIMITE_SIN_SENAL_MS ? 'sin_senal' : 'en_linea', haceMs: hace };
}

/** «hace 4 s», «hace 2 min», «hace 3 h». */
export function haceCuanto(ms: number | null): string {
  if (ms === null) return 'sin datos';
  const s = Math.round(ms / 1000);
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  return `hace ${Math.floor(s / 3600)} h`;
}

export type SemaforoLatencia = { nivel: 'ok' | 'lento' | 'muy_lento' | 'sin_medir'; texto: string };

/** Tarjeta → rol en pantalla. Meta < 1 s. Sin dato dice «sin medir», nunca «0». */
export function semaforoLatencia(ms: number | null | undefined): SemaforoLatencia {
  if (ms === null || ms === undefined) return { nivel: 'sin_medir', texto: 'sin medir' };
  if (ms < META_LATENCIA_MS) return { nivel: 'ok', texto: segundos(ms) };
  if (ms < LATENCIA_LENTA_MS) return { nivel: 'lento', texto: segundos(ms) };
  return { nivel: 'muy_lento', texto: segundos(ms) };
}

export type Falla = { pieza: string; nombre: string; detalle: string; en: string };

/** Última falla de cada pieza, la más nueva primero. Vacío = «sin fallas reportadas» (no «todo funciona»). */
export function fallasDe(e: Pick<EstadoModulo, 'fallas'>): Falla[] {
  return Object.entries(e.fallas ?? {})
    .map(([pieza, f]) => ({ pieza, nombre: nombrePieza(pieza), detalle: f?.detalle ?? '', en: f?.en ?? '' }))
    .sort((a, b) => Date.parse(b.en || '0') - Date.parse(a.en || '0'));
}

/** Suma un hecho al principio, sin repetir (el mismo id puede llegar por Realtime y por la recarga) y sin pasar el tope. */
export function agregarEvento(xs: EventoModulo[], e: EventoModulo, max = MAX_EVENTOS): EventoModulo[] {
  return [e, ...xs.filter((x) => x.id !== e.id)].slice(0, max);
}

/** La última tarjeta de una lista ordenada de la más nueva a la más vieja. */
export const ultimaTarjeta = (xs: EventoModulo[]) => xs.find((e) => e.tipo === 'tarjeta') ?? null;

/** Reemplaza la fila de ese módulo. Una fila más vieja que la que ya hay no la pisa (Realtime puede llegar desordenado). */
export function aplicarEstado(xs: EstadoModulo[], fila: EstadoModulo): EstadoModulo[] {
  const actual = xs.find((x) => x.obra_id === fila.obra_id && x.dispositivo_id === fila.dispositivo_id);
  if (actual && Date.parse(fila.visto_en) < Date.parse(actual.visto_en)) return xs;
  const resto = xs.filter((x) => x !== actual);
  return [...resto, fila].sort((a, b) => a.dispositivo_id.localeCompare(b.dispositivo_id));
}
