// Datos de EJEMPLO, ficticios, para cuando Supabase no está configurado. Son los mismos de backend/supabase/seed.sql.
// La app los rotula siempre como «ejemplo»: nunca se presentan como datos reales.
import type { Accion, AlertaCanal, Consulta, EventoModulo, Obra, Persona, Propuesta } from './tipos';

const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

export const obrasEjemplo: Obra[] = [
  { id: 'A', nombre: 'Edificio Las Acacias', detalle: 'Ñuñoa · 14 pisos · obra gruesa (ficticio)', estado: 'activa', pausada: false },
];

export const personasEjemplo: Persona[] = [
  { membresia_id: 'M-A01', nombre: 'Camila Rojas', cargo: 'AO' },
  { membresia_id: 'M-A02', nombre: 'Tomás Vera', cargo: 'OT' },
  { membresia_id: 'M-A03', nombre: 'Andrés Soto', cargo: 'JT' },
  { membresia_id: 'M-A04', nombre: 'Luis Paredes', cargo: 'CAP' },
  { membresia_id: 'M-A05', nombre: 'Rosa Díaz', cargo: 'MAE' },
  { membresia_id: 'M-A07', nombre: 'Jorge Muñoz', cargo: 'BOD' },
  { membresia_id: 'M-A08', nombre: 'Daniela Pizarro', cargo: 'PR' },
  { membresia_id: 'M-A09', nombre: 'Martina Leiva', cargo: 'PRA' },
];

// Tarjetas para el botón «Simular tarjeta» del modo ejemplo (UID → membresía). 049901 está revocada.
export const tarjetasEjemplo: { uid: string; membresia_id: string | null; permitido: boolean }[] = [
  { uid: '04C35A', membresia_id: 'M-A04', permitido: true },
  { uid: '04A17F', membresia_id: 'M-A01', permitido: true },
  { uid: '04D49C', membresia_id: 'M-A05', permitido: true },
  { uid: '049901', membresia_id: null, permitido: false },
  { uid: '04F209', membresia_id: 'M-A09', permitido: true },
];

export const eventosEjemplo = (): EventoModulo[] => [
  { id: 'e6', obra_id: 'A', dispositivo_id: 'RAD-2', tipo: 'boton', payload: { boton: 'consulta', estado: 'apretado' }, uid: null, membresia_id: 'M-A01', cargo: 'AO', permitido: null, creado_en: hace(5) },
  { id: 'e5', obra_id: 'A', dispositivo_id: 'RAD-2', tipo: 'tarjeta', payload: { uid: '04A17F' }, uid: '04A17F', membresia_id: 'M-A01', cargo: 'AO', permitido: true, creado_en: hace(6) },
  { id: 'e4', obra_id: 'A', dispositivo_id: 'RAD-4', tipo: 'audio_fin', payload: {}, uid: null, membresia_id: 'M-A04', cargo: 'CAP', permitido: null, creado_en: hace(11) },
  { id: 'e3', obra_id: 'A', dispositivo_id: 'RAD-4', tipo: 'boton', payload: { boton: 'consulta', estado: 'apretado' }, uid: null, membresia_id: 'M-A04', cargo: 'CAP', permitido: null, creado_en: hace(11) },
  { id: 'e2', obra_id: 'A', dispositivo_id: 'RAD-4', tipo: 'tarjeta', payload: { uid: '04C35A' }, uid: '04C35A', membresia_id: 'M-A04', cargo: 'CAP', permitido: true, creado_en: hace(12) },
  { id: 'e1', obra_id: 'A', dispositivo_id: 'RAD-4', tipo: 'hola', payload: { modulo: 'RAD-4', version: '0.1', bateria_mv: 4010 }, uid: null, membresia_id: null, cargo: null, permitido: null, creado_en: hace(13) },
];

export const consultasEjemplo = (): Consulta[] => [
  { id: 'c3', obra_id: 'A', membresia_id: 'M-A01', canal: 'radio', boton: 'consulta', texto: '¿Cuánto cuesta el fierro del piso 8?', respuesta: 'Te lo mando al WhatsApp.', cargo: 'AO', tipo_dato: 'costo_directo', clase: 'C4', herramienta: 'bim_costo_partida', permitido: true, decision: 'solo_whatsapp', fuente: 'Presupuesto rev 4, partida 3.2 · ficticio', modelo: 'ejemplo', tokens_entrada: 950, tokens_salida: 30, costo_usd: 0.0011, latencia_ms: 2100, creado_en: hace(5) },
  { id: 'c2', obra_id: 'A', membresia_id: 'M-A04', canal: 'radio', boton: 'consulta', texto: '¿Cuánto cuesta el fierro del piso 8?', respuesta: 'Eso no lo manejo para tu cargo. Pregúntale a la oficina técnica o el administrador de obra.', cargo: 'CAP', tipo_dato: 'costo_directo', clase: 'C4', herramienta: null, permitido: false, decision: 'denegada', fuente: 'Matriz v1, fila 2', modelo: null, tokens_entrada: 0, tokens_salida: 0, costo_usd: 0, latencia_ms: 180, creado_en: hace(9) },
  { id: 'c1', obra_id: 'A', membresia_id: 'M-A04', canal: 'radio', boton: 'consulta', texto: 'Mándame el detalle de la viga del eje B piso 8', respuesta: 'V-B8 25x60, lámina E-08 rev C. Te la mando al WhatsApp.', cargo: 'CAP', tipo_dato: 'planos_vigentes', clase: 'C2', herramienta: 'bim_lamina', permitido: true, decision: 'respondida', fuente: 'Lámina E-08 rev C (2-dic) · ficticio', modelo: 'ejemplo', tokens_entrada: 812, tokens_salida: 41, costo_usd: 0.0012, latencia_ms: 2300, creado_en: hace(11) },
];

export const alertasEjemplo = (): AlertaCanal[] => [
  { id: 'a1', obra_id: 'A', canal: 'Canal 2 · terreno', transcripcion: 'están fumando en la zona de acopio', gravedad: 'alta', lugar: 'Zona de acopio', estado: 'abierta', fuente: 'oyente de canal', creado_en: hace(3) },
];

export const accionesEjemplo = (): Accion[] => [
  { id: 'x4', obra_id: 'A', tipo: 'llamada', estado: 'contestada', destino: 'administrador de obra', resumen: 'Llamada: reportan fumando en la zona de acopio', fuente: 'Oyente de canal, Canal 2', creado_en: hace(3) },
  { id: 'x3', obra_id: 'A', tipo: 'borrador_correo', estado: 'borrador_listo', destino: 'proveedor de hormigón (borrador para oficina técnica)', resumen: 'El camión de las 11:00 se atrasó: correo listo para revisar y enviar', fuente: 'Programa de hormigonado 17-dic · ficticio', creado_en: hace(4) },
  { id: 'x2', obra_id: 'A', tipo: 'whatsapp', estado: 'enviada', destino: 'administrador de obra', resumen: 'Costo partida 3.2 piso 8 (monto solo por WhatsApp)', fuente: 'Presupuesto rev 4 · ficticio', creado_en: hace(5) },
  { id: 'x1', obra_id: 'A', tipo: 'whatsapp', estado: 'enviada', destino: 'capataz (quien preguntó)', resumen: 'Lámina E-08 rev C con el detalle de la V-B8', fuente: 'Lámina E-08 rev C · ficticio', creado_en: hace(10) },
];

export const propuestasEjemplo = (): Propuesta[] => [
  { id: 'p3', obra_id: 'A', tipo: 'compra', creada_por: 'M-A03', texto: 'Pedir 1 t de fierro Ø22 para la V-B8 (stock en 0)', fuente: 'Bodega, conteo manual 11-dic · ficticio', aprueba_cargo: 'AO', estado: 'propuesta', aprobada_por: null, decidido_en: null, creado_en: hace(2) },
  { id: 'p2', obra_id: 'A', tipo: 'conocimiento', creada_por: 'M-A05', texto: 'Los separadores de 25 mm están en la bodega B3, caja azul de la repisa de abajo', fuente: 'Lo enseñó Rosa Díaz (maestra) · ficticio', aprueba_cargo: 'JT', estado: 'propuesta', aprobada_por: null, decidido_en: null, creado_en: hace(7) },
  { id: 'p1', obra_id: 'A', tipo: 'avance', creada_por: 'M-A04', texto: 'Moldaje piso 8 eje D al 100 %', fuente: 'Reporte por radio (1 fuente) · ficticio', aprueba_cargo: 'JT', estado: 'propuesta', aprobada_por: null, decidido_en: null, creado_en: hace(8) },
];
