// Consulta de asistencia que usa el agente de WhatsApp: GET /api/asistencia?obra=CCHC&persona=<texto>
// Datos de EJEMPLO (ficticios). Una persona por consulta: nunca lista a todos ni ordena personas.
import { createHash, timingSafeEqual } from 'node:crypto';
import { ASISTENCIA_HOY, FUENTE_ASISTENCIA, OBRA_DEMO, ORGANIGRAMA } from './demo/obra.ts';

export type Respuesta = { status: number; body: Record<string, unknown> };

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

// Comparación en tiempo constante: se comparan los hashes (mismo largo) para no filtrar el largo del token.
export function tokenCorrecto(cabecera: string | null, esperado: string): boolean {
  if (!cabecera?.startsWith('Bearer ')) return false;
  const a = createHash('sha256').update(cabecera.slice(7)).digest();
  const b = createHash('sha256').update(esperado).digest();
  return timingSafeEqual(a, b);
}

export type Busqueda =
  | { tipo: 'una'; nodo: string }
  | { tipo: 'varias'; nodos: string[] }
  | { tipo: 'ninguna' };

// Coincide si TODAS las palabras de la consulta aparecen en «nombre + cargo». Sin puntajes: no hay ranking.
export function buscarPersona(texto: string): Busqueda {
  const palabras = normalizar(texto).split(' ').filter((p) => p.length >= 2);
  if (!palabras.length) return { tipo: 'ninguna' };
  const hits = ORGANIGRAMA.filter((n) => {
    const heno = normalizar(`${n.nombre} ${n.cargo}`);
    return palabras.every((p) => heno.includes(p));
  }).map((n) => n.id);
  if (hits.length === 0) return { tipo: 'ninguna' };
  if (hits.length === 1) return { tipo: 'una', nodo: hits[0] };
  return { tipo: 'varias', nodos: hits };
}

export function responderAsistencia(params: URLSearchParams, autorizacion: string | null, tokenServidor: string | undefined): Respuesta {
  if (!tokenServidor) return { status: 503, body: { error: 'asistencia no configurada en este servidor' } };
  if (!tokenCorrecto(autorizacion, tokenServidor)) return { status: 401, body: { error: 'no autorizado' } };

  const obra = params.get('obra') ?? '';
  const persona = (params.get('persona') ?? '').slice(0, 80);
  if (obra !== OBRA_DEMO.id) return { status: 404, body: { ficticio: true, error: 'obra no encontrada' } };
  if (normalizar(persona).length < 3) return { status: 400, body: { ficticio: true, error: 'indica el nombre o el cargo de una persona' } };

  const b = buscarPersona(persona);
  if (b.tipo === 'ninguna') return { status: 404, body: { ficticio: true, obra, encontrada: false, fuente: FUENTE_ASISTENCIA } };
  if (b.tipo === 'varias') {
    // Candidatos sin horas ni presencia, en el orden del organigrama (no es un ranking). Que pregunte de nuevo más preciso.
    const candidatos = b.nodos.slice(0, 5).map((id) => {
      const n = ORGANIGRAMA.find((x) => x.id === id)!;
      return { persona: n.nombre, cargo: n.cargo.charAt(0).toLowerCase() + n.cargo.slice(1) };
    });
    return { status: 200, body: { ficticio: true, obra, ambigua: true, candidatos, fuente: FUENTE_ASISTENCIA } };
  }
  const n = ORGANIGRAMA.find((x) => x.id === b.nodo)!;
  const m = ASISTENCIA_HOY.find((x) => x.nodo === b.nodo);
  return {
    status: 200,
    body: {
      ficticio: true,
      obra,
      persona: n.nombre,
      cargo: n.cargo.charAt(0).toLowerCase() + n.cargo.slice(1),
      presente: m?.presente ?? false,
      hora_entrada: m?.hora_entrada ?? null,
      fuente: FUENTE_ASISTENCIA,
    },
  };
}
