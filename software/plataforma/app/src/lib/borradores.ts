// Propuestas vistas como «borrador listo»: lo que Alertín dejó preparado para que una persona lo apruebe.
// Alertín propone; una persona decide. El correo SIEMPRE queda como borrador en Gmail: lo envía una persona.
// Los de ejemplo son FICTICIOS y coherentes con la demo (caso 6: correo a Fabián por la faena del S-1).
import { nodo, type Area } from './demo/obra';
import { CARGOS, type Persona, type Propuesta } from './tipos';

export type CanalBorrador = 'gmail' | 'whatsapp' | 'alertin';
export type EstadoBorrador = 'pendiente' | 'aprobada' | 'rechazada';

export type Borrador = {
  id: string;
  canal: CanalBorrador;
  tipo: Propuesta['tipo'] | 'correo' | 'mensaje';
  estado: EstadoBorrador;
  creado_en: string;
  pidio: { nombre: string; cargo: string; area: Area; foto?: string; via: 'radio' | 'whatsapp' | 'alertin' };
  para: { nombre: string; detalle: string } | null;
  asunto: string | null;
  cuerpo: string;
  adjunto: string | null;
  fuente: string;
  aprueba_cargo: string;
  decidio: string | null;
  propuestaId: string | null; // solo en modo real: el id de public.propuestas
};

const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

const persona = (id: string, via: Borrador['pidio']['via']): Borrador['pidio'] => {
  const n = nodo(id);
  if (!n) return { nombre: 'Alertín', cargo: 'Agente', area: 'mando', via };
  return { nombre: n.nombre, cargo: n.cargo, area: n.area, foto: n.foto, via };
};

const OBRA = 'Obra Sede CChC (demo)';
const PIE = '—\nBorrador preparado por Alertín con datos FICTICIOS del Hack 2026 CChC. Lo revisa y lo envía una persona.';

export const borradoresEjemplo = (): Borrador[] => [
  {
    id: 'b-fabian', canal: 'gmail', tipo: 'correo', estado: 'pendiente', creado_en: hace(3),
    pidio: persona('JT', 'radio'),
    para: { nombre: 'Fabián Morales', detalle: 'Contratista de terminaciones S-1 · fabian@terminaciones.example' },
    asunto: `Instrucción de detención de faena · S-1 · ${OBRA}`,
    cuerpo: [
      'Estimado Fabián:',
      '',
      `Junto con saludar, le informamos desde ${OBRA} que debe detener la faena de terminaciones del S-1 hasta recibir la lámina S01 actualizada.`,
      '',
      'La lámina S01 tiene una anotación nueva de oficina técnica sobre ese sector. Apenas se publique la revisión se la enviamos y coordinamos con el jefe de terreno la reanudación.',
      '',
      'Le pedimos confirmar la recepción de esta instrucción.',
      '',
      'Saludos cordiales,',
      `Martín · Jefe de terreno · ${OBRA}`,
      '',
      PIE,
    ].join('\n'),
    adjunto: 'Lámina S01 · anotación.pdf',
    fuente: 'Radio, canal 2 · lámina S01 con anotación (ficticio)',
    aprueba_cargo: 'AO', decidio: null, propuestaId: null,
  },
  {
    id: 'b-fabian-wa', canal: 'whatsapp', tipo: 'mensaje', estado: 'pendiente', creado_en: hace(3),
    pidio: persona('JT', 'radio'),
    para: { nombre: 'Fabián Morales', detalle: 'Contratista de terminaciones S-1' },
    asunto: null,
    cuerpo: 'Fabián, detén la faena de terminaciones del S-1 hasta recibir la lámina S01 actualizada. Te la mando apenas esté. Martín, jefe de terreno.',
    adjunto: null,
    fuente: 'Radio, canal 2 (ficticio)',
    aprueba_cargo: 'AO', decidio: null, propuestaId: null,
  },
  {
    id: 'b-hormigon', canal: 'gmail', tipo: 'correo', estado: 'pendiente', creado_en: hace(26),
    pidio: persona('OT', 'radio'),
    para: { nombre: 'Despacho de hormigón', detalle: 'Hormigones Ejemplo (ficticio) · despacho@hormigon.example' },
    asunto: `Atraso del despacho de las 11:00 · ${OBRA}`,
    cuerpo: [
      'Estimado equipo de despacho:',
      '',
      `Le escribimos desde ${OBRA} para informar que el camión programado para las 11:00 no ha llegado. Le pedimos confirmar la nueva hora de llegada y si el atraso afecta los despachos siguientes del día.`,
      '',
      'Saludos,',
      `Tomás Vera · Oficina técnica · ${OBRA}`,
      '',
      PIE,
    ].join('\n'),
    adjunto: null,
    fuente: 'Programa de hormigonado 19-dic (ficticio)',
    aprueba_cargo: 'AO', decidio: null, propuestaId: null,
  },
  {
    id: 'p3', canal: 'alertin', tipo: 'compra', estado: 'pendiente', creado_en: hace(34),
    pidio: persona('JT', 'radio'), para: null, asunto: 'Pedido de compra',
    cuerpo: 'Pedir 1 t de fierro Ø22 para la V-B8 (stock en 0).', adjunto: null,
    fuente: 'Bodega, conteo manual 11-dic (ficticio)', aprueba_cargo: 'AO', decidio: null, propuestaId: null,
  },
  {
    id: 'p2', canal: 'alertin', tipo: 'conocimiento', estado: 'pendiente', creado_en: hace(48),
    pidio: persona('MAE', 'radio'), para: null, asunto: 'Dato para la obra',
    cuerpo: 'Los separadores de 25 mm están en la bodega B3, caja azul de la repisa de abajo.', adjunto: null,
    fuente: 'Lo enseñó Rosa Díaz, maestra (ficticio)', aprueba_cargo: 'JT', decidio: null, propuestaId: null,
  },
  {
    id: 'p1', canal: 'alertin', tipo: 'avance', estado: 'pendiente', creado_en: hace(61),
    pidio: persona('CAP2', 'radio'), para: null, asunto: 'Reporte de avance',
    cuerpo: 'Moldaje piso 8 eje D al 100 %.', adjunto: null,
    fuente: 'Reporte por radio, 1 fuente (ficticio)', aprueba_cargo: 'JT', decidio: null, propuestaId: null,
  },
  {
    id: 'b-fierro', canal: 'gmail', tipo: 'correo', estado: 'aprobada', creado_en: hace(230),
    pidio: persona('OT', 'radio'),
    para: { nombre: 'Proveedor de fierro', detalle: 'Aceros Ejemplo (ficticio) · ventas@acero.example' },
    asunto: `Entrega de fierro Ø16 a las 13:00 · ${OBRA}`,
    cuerpo: [
      'Estimados:',
      '',
      `Confirmamos la entrega de 4,2 t de fierro Ø16 hoy a las 13:00 en el acopio norte de ${OBRA}.`,
      '',
      'Saludos,',
      `Tomás Vera · Oficina técnica · ${OBRA}`,
      '',
      PIE,
    ].join('\n'),
    adjunto: null,
    fuente: 'Programa de obra (ficticio)', aprueba_cargo: 'AO', decidio: 'Rodrigo Requena', propuestaId: null,
  },
];

// Modo real: cada fila de public.propuestas se muestra como borrador de Alertín. La decisión la toma la base.
const ESTADO: Record<Propuesta['estado'], EstadoBorrador> = { propuesta: 'pendiente', aprobada: 'aprobada', rechazada: 'rechazada' };
const TITULO: Record<Propuesta['tipo'], string> = {
  avance: 'Reporte de avance', compra: 'Pedido de compra', conocimiento: 'Dato para la obra', alerta: 'Alerta',
  especialista: 'Especialista nuevo', permiso_conector: 'Permiso de conector',
};

export function desdePropuestas(propuestas: Propuesta[], personas: Persona[]): Borrador[] {
  const quien = (id: string | null) => personas.find((p) => p.membresia_id === id);
  return propuestas.map((p) => {
    const autor = quien(p.creada_por);
    return {
      id: p.id, canal: 'alertin', tipo: p.tipo, estado: ESTADO[p.estado], creado_en: p.creado_en,
      pidio: { nombre: autor?.nombre ?? 'Alertín', cargo: autor ? CARGOS[autor.cargo] ?? autor.cargo : 'Agente', area: 'terreno', via: 'radio' },
      para: null, asunto: TITULO[p.tipo], cuerpo: p.texto, adjunto: null, fuente: p.fuente ?? 'sin fuente',
      aprueba_cargo: p.aprueba_cargo, decidio: quien(p.aprobada_por)?.nombre ?? null, propuestaId: p.id,
    };
  });
}

const primer = (s: string) => s.trim().split(/\s+/)[0];

// La línea de la tarjeta: «Te preparé un borrador para Fabián».
export function frase(b: Borrador): string {
  if (b.canal === 'gmail') return `Te preparé un borrador para ${b.para ? primer(b.para.nombre) : 'un contacto'}`;
  if (b.canal === 'whatsapp') return `Te preparé un WhatsApp para ${b.para ? primer(b.para.nombre) : 'un contacto'}`;
  if (b.tipo === 'compra') return 'Te preparé un pedido de compra';
  if (b.tipo === 'avance') return 'Te preparé un reporte de avance';
  if (b.tipo === 'conocimiento') return 'Guardé un dato para la obra';
  return `Te preparé: ${b.asunto ?? 'una propuesta'}`;
}
