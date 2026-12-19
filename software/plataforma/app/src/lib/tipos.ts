// Tipos de las filas que la app lee (espejo de backend/supabase/migrations/0001_esquema.sql).

export type Obra = { id: string; nombre: string; detalle: string | null; estado: 'activa' | 'pasada'; pausada: boolean };

export type EventoModulo = {
  id: string;
  obra_id: string;
  dispositivo_id: string | null;
  tipo: 'hola' | 'tarjeta' | 'boton' | 'estado' | 'error' | 'audio_fin';
  payload: Record<string, unknown>;
  uid: string | null;
  membresia_id: string | null;
  cargo: string | null;
  permitido: boolean | null;
  creado_en: string;
};

export type Consulta = {
  id: string;
  obra_id: string;
  membresia_id: string | null;
  canal: 'radio' | 'whatsapp' | 'app';
  boton: 'consulta' | 'reporte' | null;
  texto: string;
  respuesta: string | null;
  cargo: string | null;
  tipo_dato: string | null;
  clase: string | null;
  herramienta: string | null;
  permitido: boolean;
  decision: 'respondida' | 'denegada' | 'solo_whatsapp' | 'sin_fuente' | 'revocado_o_pausado';
  fuente: string | null;
  modelo: string | null;
  tokens_entrada: number | null;
  tokens_salida: number | null;
  costo_usd: number | string | null;
  latencia_ms: number | null;
  creado_en: string;
};

export type AlertaCanal = {
  id: string;
  obra_id: string;
  canal: string;
  transcripcion: string;
  gravedad: 'baja' | 'media' | 'alta' | 'critica';
  lugar: string | null;
  estado: 'abierta' | 'confirmada' | 'descartada';
  fuente: string;
  creado_en: string;
};

export type Accion = {
  id: string;
  obra_id: string;
  tipo: 'whatsapp' | 'llamada' | 'borrador_correo';
  estado: 'pendiente' | 'enviada' | 'contestada' | 'borrador_listo' | 'fallida';
  destino: string;
  resumen: string;
  fuente: string | null;
  creado_en: string;
};

export type Propuesta = {
  id: string;
  obra_id: string;
  tipo: 'avance' | 'compra' | 'conocimiento' | 'alerta' | 'especialista' | 'permiso_conector';
  creada_por: string | null;
  texto: string;
  fuente: string | null;
  aprueba_cargo: string;
  estado: 'propuesta' | 'aprobada' | 'rechazada';
  aprobada_por: string | null;
  decidido_en: string | null;
  creado_en: string;
};

// membresía → nombre y cargo, para mostrar «Capataz · Luis Paredes» en el monitor.
export type Persona = { membresia_id: string; nombre: string; cargo: string };

export const CARGOS: Record<string, string> = {
  MAN: 'Mandante', ITO: 'ITO', PRY: 'Proyectista', GP: 'Gerente de proyecto', AO: 'Administrador de obra',
  OT: 'Oficina técnica', JT: 'Jefe de terreno', PR: 'Prevencionista', CAL: 'Calidad', ADM: 'Administrativo',
  BOD: 'Bodeguero', CAP: 'Capataz', MAE: 'Maestro', SUB: 'Subcontrato', PRA: 'Practicante',
};

export const NIVEL_CARGO: Record<string, string> = {
  MAN: 'N1', GP: 'N1', ITO: 'N2', AO: 'N2', PRY: 'N3', OT: 'N3', JT: 'N3', PR: 'N3', CAL: 'N3', ADM: 'N3',
  BOD: 'N4', CAP: 'N4', PRA: 'N4', MAE: 'N5', SUB: 'N5',
};

export const DECISION: Record<Consulta['decision'], string> = {
  respondida: 'Respondida',
  denegada: 'Denegada por cargo',
  solo_whatsapp: 'Solo por WhatsApp',
  sin_fuente: 'Sin fuente',
  revocado_o_pausado: 'No entregada (revocado o pausado)',
};

export const ACCION: Record<Accion['tipo'], string> = {
  whatsapp: 'WhatsApp',
  llamada: 'Llamada',
  borrador_correo: 'Borrador de correo',
};

export const TIPO_PROPUESTA: Record<Propuesta['tipo'], string> = {
  avance: 'Avance', compra: 'Compra', conocimiento: 'Lo que enseñó un maestro', alerta: 'Alerta',
  especialista: 'Especialista nuevo', permiso_conector: 'Permiso de conector',
};

export function hora(iso: string) {
  return new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'America/Santiago' });
}
