// Proyecto demo de la obra CCHC (FICTICIO): copia de software/agente/datos/proyecto-demo/proyecto-demo.json, generada
// por su generar.py (no se edita a mano). La app la usa para la dotación del día y como RESPALDO de la página «Obra»
// cuando la plataforma de planos no responde. Las láminas, el avance, la calidad y las incidencias en vivo vienen de la
// plataforma de planos (ver lib/plataforma-planos.ts).
import PROYECTO from './demo/proyecto-demo.json' with { type: 'json' };

export type Revision = { revision: string; fecha: string; cambio: string; estado: 'vigente' | 'reemplazada' };
export type Lamina = { codigo: string; titulo: string; piso: string; especialidad: string; revision_vigente: string; fecha_vigente: string; emitida_por: string; revisiones: Revision[]; nota: string };
export type Avance = { partida: string; nombre: string; piso: string; real_pct: number; programado_pct: number; estado: string; atraso: boolean; fecha: string; fuente: string };
export type Protocolo = { id: string; tipo: string; titulo: string; piso: string; partida: string; fecha: string | null; estado: string; revisa: string; obs: string };
export type Inspeccion = { id: string; fecha: string; inspector: string; tema: string; piso: string; resultado: string; obs: string };
export type NoConformidad = { id: string; titulo: string; piso: string; abierta: string; estado: string; responsable: string; plazo: string; cierre: string | null };
export type Incidencia = { id: string; tipo: string; titulo: string; piso: string; prioridad: string; estado: string; abierta: string; cerrada: string | null; responsable: string; detalle: string };
export type CargoDia = { cargo: string; empresa: string; contratada: number; presentes: number };
export type DiaDotacion = { fecha: string; jornada: 'normal' | 'sin_faena' | 'extraordinaria_hormigonado'; total: number; antes_de_las_8: number | null; por_cargo: CargoDia[] };
export type Proyecto = {
  _rotulo: string; ficticio: true; version: string;
  ficha: {
    obra_id: string; nombre: string; que_es: string; edificio: string; constructora: string; mandante: string; ito: string;
    etapa: string; frentes: { piso: string; que: string; lamina: string }[]; avance_fisico: { real_pct: number; programado_pct: number; corte: string };
    dotacion_contratada: number; fecha_demo: string; semana: { dia: string; hito: string }[];
  };
  laminas: Lamina[]; avance: Avance[];
  calidad: { protocolos: Protocolo[]; inspecciones_ito: Inspeccion[]; no_conformidades: NoConformidad[] };
  incidencias: Incidencia[]; dotacion: DiaDotacion[];
  asistencia: { fecha: string; marcas: { nodo: string; presente: boolean; hora_entrada: string | null; nota?: string }[] }[];
  preguntas: { pregunta: string; responde: string; respuesta: string }[];
};

export const PROYECTO_DEMO = PROYECTO as unknown as Proyecto;

/** AAAA-MM-DD de hoy en Chile. */
export const hoyChile = (ahora = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(ahora));

/**
 * Día de dotación: `fecha` si viene (AAAA-MM-DD), si no ALERTIN_DEMO_FECHA, si no hoy en Chile. Si esa fecha no tiene
 * datos, la jornada de la demo (ficha.fecha_demo) con `de_la_demo: true` para decirlo. Nunca inventa un día.
 */
export function diaDotacion(fecha?: string | null, ahora = Date.now()): DiaDotacion & { de_la_demo: boolean } {
  const pedida = fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? fecha : (process.env.ALERTIN_DEMO_FECHA || '').trim() || hoyChile(ahora);
  const d = PROYECTO_DEMO.dotacion.find((x) => x.fecha === pedida);
  if (d) return { ...d, de_la_demo: false };
  return { ...PROYECTO_DEMO.dotacion.find((x) => x.fecha === PROYECTO_DEMO.ficha.fecha_demo)!, de_la_demo: true };
}
