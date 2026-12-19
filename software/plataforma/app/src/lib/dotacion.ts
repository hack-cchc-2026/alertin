// Dotación del día por cargo: GET /api/dotacion?obra=CCHC[&fecha=AAAA-MM-DD] con el mismo token que la asistencia.
// Solo CONTEOS por cargo (sin nombres, sin RUT, sin rankings): responde «¿cuánta gente hay hoy?». Datos FICTICIOS.
import { tokenCorrecto, type Respuesta } from './asistencia.ts';
import { diaDotacion } from './proyecto.ts';

export const FUENTE_DOTACION = 'control de acceso · conteo por cargo (datos de ejemplo)';
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const diaSemana = (f: string) => DIAS[new Date(`${f}T12:00:00Z`).getUTCDay()];

export function responderDotacion(params: URLSearchParams, autorizacion: string | null, tokenServidor: string | undefined, ahora = Date.now()): Respuesta {
  if (!tokenServidor) return { status: 503, body: { error: 'dotación no configurada en este servidor' } };
  if (!tokenCorrecto(autorizacion, tokenServidor)) return { status: 401, body: { error: 'no autorizado' } };
  const obra = params.get('obra') ?? '';
  if (obra !== 'CCHC') return { status: 404, body: { ficticio: true, error: 'obra no encontrada' } };
  const fecha = params.get('fecha');
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { status: 400, body: { ficticio: true, error: 'fecha debe ser AAAA-MM-DD' } };
  const d = diaDotacion(fecha, ahora);
  const por_cargo = d.por_cargo.filter((c) => c.presentes > 0).map(({ cargo, presentes, contratada }) => ({ cargo, presentes, contratada }));
  const contratada = d.por_cargo.reduce((s, c) => s + c.contratada, 0);
  return {
    status: 200,
    body: {
      ficticio: true, obra, fecha: d.fecha, dia: diaSemana(d.fecha), de_la_demo: d.de_la_demo, jornada: d.jornada,
      total: d.total, contratada, antes_de_las_8: d.antes_de_las_8, por_cargo, fuente: FUENTE_DOTACION,
    },
  };
}
