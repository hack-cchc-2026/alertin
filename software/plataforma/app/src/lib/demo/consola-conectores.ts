// Datos de la página Conectores (/conectores-obra): los que la obra demo ya usa y el catálogo completo de la consola.
// TODO ES DE EJEMPLO: conectar, desconectar o cambiar un permiso solo cambia el estado en la pantalla.
// Reglas que se reflejan como permisos bloqueados (CLAUDE.md): el correo queda como borrador (6), el software de obra
// es de solo lectura (6) y el módulo nunca transmite por radio (9).
import catalogo from './catalogo-conectores.json';
import { CONECTORES_OBRA, ORGANIGRAMA } from './obra';

export type Capacidad = 'leer' | 'enviar' | 'borrador';
export const CAPACIDADES: { id: Capacidad; nombre: string }[] = [
  { id: 'leer', nombre: 'Leer' },
  { id: 'enviar', nombre: 'Enviar' },
  { id: 'borrador', nombre: 'Borrador' },
];

export type ItemCatalogo = { id: string; n: string; e: string; g: string; st: string; logo: string | null; off?: boolean };

// Los que no están en la consola (software de oficina y la plataforma de planos) van primero, en «Comunicación».
const PROPIOS: ItemCatalogo[] = [
  { id: 'whatsapp', n: 'WhatsApp', e: 'Meta', g: 'Comunicación', st: 'api', logo: '/logos/conectores/whatsapp.svg' },
  { id: 'gmail', n: 'Gmail', e: 'Google', g: 'Comunicación', st: 'api', logo: '/logos/conectores/gmail.svg' },
  { id: 'drive', n: 'Google Drive', e: 'Google', g: 'Comunicación', st: 'api', logo: '/logos/conectores/googledrive.svg' },
  { id: 'calendar', n: 'Google Calendar', e: 'Google', g: 'Comunicación', st: 'api', logo: '/logos/conectores/googlecalendar.svg' },
  { id: 'llamada', n: 'Llamada telefónica', e: 'Voz de Alertín', g: 'Comunicación', st: 'api', logo: null },
  { id: 'planos', n: 'Plataforma de planos', e: 'De la obra', g: 'BIM y planos', st: 'propio', logo: null },
];

export const CATALOGO: ItemCatalogo[] = [...PROPIOS, ...(catalogo as ItemCatalogo[])];
export const GRUPOS = ['Todos', 'Comunicación', 'Dispositivos', 'Obra', 'BIM y planos', 'Seguridad', 'Cámaras', 'Personas', 'Finanzas', 'Materiales', 'Inmobiliario', 'Agentes'];
export const ACCESO: Record<string, string> = { api: 'API pública', export: 'Exportación', acuerdo: 'Por acuerdo', propio: 'De Alertín' };
export const item = (id: string) => CATALOGO.find((c) => c.id === id);

// Permiso por persona en un conector en uso.
export type Uso = { nodo: string; caps: Capacidad[] };
export type EnUso = { id: string; caps: Capacidad[]; bloqueo: Partial<Record<Capacidad, string>>; usan: Uso[] };

const usanDe = (id: string) => CONECTORES_OBRA.find((c) => c.id === id)?.usan ?? [];
const con = (nodos: string[], f: (n: string) => Capacidad[]): Uso[] => nodos.map((nodo) => ({ nodo, caps: f(nodo) }));
const MANDO = ['AO', 'JT', 'OT'];

export const EN_USO: EnUso[] = [
  { id: 'whatsapp', caps: ['leer', 'enviar'], bloqueo: {}, usan: con(usanDe('whatsapp'), () => ['leer', 'enviar']) },
  { id: 'llamada', caps: ['leer', 'enviar'], bloqueo: { leer: 'Montos y datos personales nunca por llamada' },
    usan: con(ORGANIGRAMA.filter((n) => n.software.includes('llamada')).map((n) => n.id), () => ['enviar']) },
  { id: 'radio-alertin', caps: ['leer', 'enviar'], bloqueo: { enviar: 'El módulo nunca transmite por radio' },
    usan: con(ORGANIGRAMA.filter((n) => n.radio).map((n) => n.id), () => ['leer']) },
  { id: 'planos', caps: ['leer', 'enviar', 'borrador'], bloqueo: { borrador: 'Solo lectura del software de obra' },
    usan: con(usanDe('bim'), (n) => (MANDO.includes(n) ? ['leer', 'enviar'] : ['leer'])) },
  { id: 'drive', caps: ['leer', 'borrador'], bloqueo: {}, usan: con(usanDe('drive'), (n) => (n === 'AO' || n === 'OT' ? ['leer', 'borrador'] : ['leer'])) },
  { id: 'gmail', caps: ['leer', 'enviar', 'borrador'], bloqueo: { enviar: 'El correo lo envía una persona' },
    usan: con(usanDe('gmail'), (n) => (n === 'ITOI' ? ['leer'] : ['leer', 'borrador'])) },
  { id: 'calendar', caps: ['leer', 'borrador'], bloqueo: {}, usan: con(usanDe('calendar'), (n) => (MANDO.includes(n) ? ['leer', 'borrador'] : ['leer'])) },
];
