// Juego de roles de la DEMO. Es una simulación de vista, NO control de acceso: en la versión real los permisos los
// decide la base (RLS) con la sesión de cada persona. Aquí solo cambia qué menú y qué datos de ejemplo se muestran.

export type RolDemo = 'AO' | 'JT' | 'PR' | 'CAP' | 'GRU';
export type Seccion =
  | 'monitor' | 'organigrama' | 'comunicaciones' | 'dispositivos' | 'asistencia' | 'automatizaciones' | 'conectores'
  | 'franja' | 'bitacora' | 'propuestas' | 'obra';

export const COOKIE_ROL = 'alertin_demo_rol';

export const ROLES: { id: RolDemo; nombre: string; nodo: string }[] = [
  { id: 'AO', nombre: 'Administrador de obra', nodo: 'AO' },
  { id: 'JT', nombre: 'Jefe de terreno', nodo: 'JT' },
  { id: 'PR', nombre: 'Prevención de riesgos', nodo: 'PR' },
  { id: 'CAP', nombre: 'Capataz', nodo: 'CAP1' },
  { id: 'GRU', nombre: 'Operador de grúa', nodo: 'GRU' },
];

const VE: Record<RolDemo, Seccion[]> = {
  AO: ['obra', 'monitor', 'organigrama', 'comunicaciones', 'dispositivos', 'asistencia', 'automatizaciones', 'conectores', 'franja', 'bitacora', 'propuestas'],
  JT: ['obra', 'monitor', 'organigrama', 'comunicaciones', 'dispositivos', 'asistencia', 'automatizaciones', 'conectores', 'franja', 'bitacora', 'propuestas'],
  PR: ['obra', 'monitor', 'organigrama', 'dispositivos', 'asistencia', 'automatizaciones', 'franja'],
  // Capataz y grúa: solo su canal, sin asistencia ajena ni el monitor (el uso de tarjetas es dato personal).
  CAP: ['obra', 'organigrama', 'comunicaciones', 'automatizaciones'],
  GRU: ['obra', 'organigrama', 'comunicaciones', 'automatizaciones'],
};

export const esRol = (x: unknown): x is RolDemo => typeof x === 'string' && ROLES.some((r) => r.id === x);
export const rolValido = (x: unknown): RolDemo => (esRol(x) ? x : 'AO');
export const puedeVer = (rol: RolDemo, s: Seccion) => VE[rol].includes(s);
export const nombreRol = (rol: RolDemo) => ROLES.find((r) => r.id === rol)!.nombre;
export const nodoDeRol = (rol: RolDemo) => ROLES.find((r) => r.id === rol)!.nodo;

// Comunicaciones completas (todos los canales y el resumen cada 2 h) solo para mando.
export const veTodoElCanal = (rol: RolDemo) => rol === 'AO' || rol === 'JT';

// `volver` solo acepta rutas internas: evita redirigir a otro sitio (//x, /\x, /%09/x, http:…).
// Rechaza caracteres de control (el parser de URL los descarta y convierte «/\t/x» en «//x») y valida por origen.
const BASE = 'http://alertin.invalid';
export function rutaInterna(x: unknown): string {
  if (typeof x !== 'string' || x.length > 200 || !x.startsWith('/')) return '/';
  if (/[\u0000-\u001f\u007f\\]/.test(x) || x.startsWith('//')) return '/';
  try {
    const u = new URL(x, BASE);
    if (u.origin !== BASE) return '/';
    const r = u.pathname + u.search;
    return r.startsWith('//') ? '/' : r;
  } catch {
    return '/';
  }
}

// Decisión de Rodrigo (20-dic): la app muestra SOLO tres módulos. El resto de las rutas sigue existiendo (otros enlaces y
// pruebas las usan), pero sale de la navegación: `menu: false`.
export const SECCIONES: { id: Seccion; ruta: string; nombre: string; menu: boolean }[] = [
  { id: 'monitor', ruta: '/', nombre: 'Resumen', menu: true },
  { id: 'organigrama', ruta: '/organigrama', nombre: 'Organigrama', menu: true },
  { id: 'conectores', ruta: '/conectores-obra', nombre: 'Conectores', menu: true },
  { id: 'obra', ruta: '/obra', nombre: 'Obra', menu: false },
  { id: 'comunicaciones', ruta: '/comunicaciones', nombre: 'Comunicaciones', menu: false },
  { id: 'dispositivos', ruta: '/dispositivos', nombre: 'Dispositivos', menu: false },
  { id: 'asistencia', ruta: '/asistencia', nombre: 'Asistencia', menu: false },
  { id: 'automatizaciones', ruta: '/automatizaciones', nombre: 'Automatizaciones', menu: false },
  { id: 'franja', ruta: '/franja', nombre: 'Franja', menu: false },
  { id: 'bitacora', ruta: '/bitacora', nombre: 'Bitácora', menu: false },
  { id: 'propuestas', ruta: '/propuestas', nombre: 'Propuestas', menu: false },
];
