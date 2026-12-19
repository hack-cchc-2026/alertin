// Juego de roles de la DEMO. Es una simulación de vista, NO control de acceso: en la versión real los permisos los
// decide la base (RLS) con la sesión de cada persona. Aquí solo cambia qué menú y qué datos de ejemplo se muestran.

export type RolDemo = 'AO' | 'JT' | 'PR' | 'CAP' | 'GRU';
export type Seccion =
  | 'monitor' | 'organigrama' | 'comunicaciones' | 'dispositivos' | 'asistencia' | 'automatizaciones' | 'conectores'
  | 'franja' | 'bitacora' | 'propuestas';

export const COOKIE_ROL = 'alertin_demo_rol';

export const ROLES: { id: RolDemo; nombre: string; nodo: string }[] = [
  { id: 'AO', nombre: 'Administrador de obra', nodo: 'AO' },
  { id: 'JT', nombre: 'Jefe de terreno', nodo: 'JT' },
  { id: 'PR', nombre: 'Prevención de riesgos', nodo: 'PR' },
  { id: 'CAP', nombre: 'Capataz', nodo: 'CAP1' },
  { id: 'GRU', nombre: 'Operador de grúa', nodo: 'GRU' },
];

const VE: Record<RolDemo, Seccion[]> = {
  AO: ['monitor', 'organigrama', 'comunicaciones', 'dispositivos', 'asistencia', 'automatizaciones', 'conectores', 'franja', 'bitacora', 'propuestas'],
  JT: ['monitor', 'organigrama', 'comunicaciones', 'dispositivos', 'asistencia', 'automatizaciones', 'conectores', 'franja', 'bitacora', 'propuestas'],
  PR: ['monitor', 'organigrama', 'dispositivos', 'asistencia', 'automatizaciones', 'franja'],
  // Capataz y grúa: solo su canal, sin asistencia ajena ni el monitor (el uso de tarjetas es dato personal).
  CAP: ['organigrama', 'comunicaciones', 'automatizaciones'],
  GRU: ['organigrama', 'comunicaciones', 'automatizaciones'],
};

export const esRol = (x: unknown): x is RolDemo => typeof x === 'string' && ROLES.some((r) => r.id === x);
export const rolValido = (x: unknown): RolDemo => (esRol(x) ? x : 'AO');
export const puedeVer = (rol: RolDemo, s: Seccion) => VE[rol].includes(s);
export const nombreRol = (rol: RolDemo) => ROLES.find((r) => r.id === rol)!.nombre;
export const nodoDeRol = (rol: RolDemo) => ROLES.find((r) => r.id === rol)!.nodo;

// Comunicaciones completas (todos los canales y el resumen cada 2 h) solo para mando.
export const veTodoElCanal = (rol: RolDemo) => rol === 'AO' || rol === 'JT';

// `volver` solo acepta rutas internas: evita redirigir a otro sitio (//x, /\x, http:…).
export function rutaInterna(x: unknown): string {
  if (typeof x !== 'string' || !x.startsWith('/') || x.startsWith('//') || x.includes('\\') || x.length > 200) return '/';
  return x;
}

export const SECCIONES: { id: Seccion; ruta: string; nombre: string; principal: boolean }[] = [
  { id: 'monitor', ruta: '/', nombre: 'Monitor', principal: true },
  { id: 'organigrama', ruta: '/organigrama', nombre: 'Organigrama', principal: true },
  { id: 'comunicaciones', ruta: '/comunicaciones', nombre: 'Comunicaciones', principal: true },
  { id: 'dispositivos', ruta: '/dispositivos', nombre: 'Dispositivos', principal: true },
  { id: 'asistencia', ruta: '/asistencia', nombre: 'Asistencia', principal: true },
  { id: 'automatizaciones', ruta: '/automatizaciones', nombre: 'Automatizaciones', principal: true },
  { id: 'conectores', ruta: '/conectores-obra', nombre: 'Conectores', principal: true },
  { id: 'franja', ruta: '/franja', nombre: 'Franja', principal: false },
  { id: 'bitacora', ruta: '/bitacora', nombre: 'Bitácora', principal: false },
  { id: 'propuestas', ruta: '/propuestas', nombre: 'Propuestas', principal: false },
];
