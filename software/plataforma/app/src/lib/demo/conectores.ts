// Conectores que se muestran con logo en el organigrama y en el perfil de cada persona, y los permisos de cada cargo
// en cada uno (ver · crear · aprobar). Datos de ejemplo de la obra demo.
// Qué significa cada permiso para Alertín (no escribe solo en el software de obra, ver CLAUDE.md reglas 6 y 7):
//   ver     → puede consultarlo (por radio o WhatsApp)
//   crear   → Alertín le deja un borrador o una propuesta
//   aprobar → puede dar el «sí» que convierte una propuesta en acción
// La plataforma de planos no lleva marca: es «la plataforma de planos de la obra».

export type ConectorId = 'whatsapp' | 'drive' | 'gmail' | 'calendar' | 'project' | 'iconstruye' | 'calidad' | 'bim';
export type Accion = 'ver' | 'crear' | 'aprobar';
export type Permiso = Record<Accion, boolean>;

export const ACCIONES: { id: Accion; nombre: string; ayuda: string }[] = [
  { id: 'ver', nombre: 'Ver', ayuda: 'Puede consultarlo' },
  { id: 'crear', nombre: 'Crear', ayuda: 'Alertín le deja un borrador o propuesta' },
  { id: 'aprobar', nombre: 'Aprobar', ayuda: 'Da el «sí» a una propuesta' },
];

export const CONECTORES: { id: ConectorId; nombre: string; logo: string | null }[] = [
  { id: 'whatsapp', nombre: 'WhatsApp', logo: '/logos/conectores/whatsapp.svg' },
  { id: 'drive', nombre: 'Google Drive', logo: '/logos/conectores/googledrive.svg' },
  { id: 'gmail', nombre: 'Gmail', logo: '/logos/conectores/gmail.svg' },
  { id: 'calendar', nombre: 'Google Calendar', logo: '/logos/conectores/googlecalendar.svg' },
  { id: 'project', nombre: 'Microsoft Project', logo: '/logos/conectores/ms-project.png' },
  { id: 'iconstruye', nombre: 'IConstruye', logo: '/logos/conectores/iconstruye.png' },
  { id: 'calidad', nombre: 'Calidad Cloud', logo: '/logos/conectores/calidad-cloud.png' },
  { id: 'bim', nombre: 'Plataforma de planos de la obra', logo: null },
];

export const conector = (id: ConectorId) => CONECTORES.find((c) => c.id === id)!;

// Para qué lo usa Alertín en la obra demo (texto de la pantalla de conectores).
export const PARA: Record<ConectorId, string> = {
  whatsapp: 'Respuestas, planos, resúmenes y alertas a quien aceptó en el onboarding',
  drive: 'Protocolos, especificaciones y actas de la carpeta de la obra',
  gmail: 'Borradores a proveedores e inspección: los envía una persona',
  calendar: 'Programa de hormigonado, visitas e inspecciones',
  project: 'Carta Gantt de la obra: avance y próximas partidas',
  iconstruye: 'Pedidos, órdenes de compra y recepciones de materiales',
  calidad: 'Protocolos de calidad y no conformidades',
  bim: 'Planos vigentes, revisiones y anotaciones',
};

// v = ver · c = crear · a = aprobar
const P: Record<string, Partial<Record<ConectorId, string>>> = {
  AO: { whatsapp: 'vca', drive: 'vca', gmail: 'vca', calendar: 'vca', project: 'vca', iconstruye: 'vca', calidad: 'va', bim: 'va' },
  ITOI: { whatsapp: 'vc', drive: 'v', gmail: 'vc', calidad: 'vca', bim: 'vc' },
  JT: { whatsapp: 'vca', drive: 'vc', gmail: 'vc', calendar: 'vca', project: 'vc', iconstruye: 'vc', calidad: 'vc', bim: 'vc' },
  CAL: { whatsapp: 'vc', drive: 'vc', calidad: 'vca', bim: 'v' },
  OT: { drive: 'vca', gmail: 'vc', calendar: 'vc', project: 'vca', iconstruye: 'vc', bim: 'vca' },
  PRA: { drive: 'v', project: 'v', bim: 'v' },
  PR: { whatsapp: 'vc', drive: 'vc', calendar: 'v', calidad: 'v' },
  JO: { whatsapp: 'vc', calendar: 'vc', project: 'v', iconstruye: 'v', bim: 'v' },
  BOD: { whatsapp: 'vc', iconstruye: 'vc' },
  CAP1: { whatsapp: 'vc', bim: 'v' },
  CAP2: { whatsapp: 'vc', bim: 'v' },
  CAP3: { whatsapp: 'vc', calendar: 'v', bim: 'v' },
  MAE: { whatsapp: 'vc', bim: 'v' },
  GRU: { whatsapp: 'vc', calendar: 'v' },
  RIG: { whatsapp: 'vc' },
};

export type PermisosPersona = Partial<Record<ConectorId, Permiso>>;

export function permisosDe(nodo: string): PermisosPersona {
  const fila = P[nodo] ?? {};
  const out: PermisosPersona = {};
  for (const c of CONECTORES) {
    const s = fila[c.id];
    if (s) out[c.id] = { ver: s.includes('v'), crear: s.includes('c'), aprobar: s.includes('a') };
  }
  return out;
}

export const conectoresDe = (nodo: string) => CONECTORES.filter((c) => P[nodo]?.[c.id]);

// Quiénes tienen cada acción en un conector (ids del organigrama, en su orden).
export const quienes = (c: ConectorId, a: Accion) => Object.keys(P).filter((id) => P[id][c]?.includes(a[0]));
