// Datos de EJEMPLO, ficticios, para cuando Supabase no está configurado. Son los mismos de backend/supabase/seed.sql.
// La app los rotula siempre como «ejemplo»: nunca se presentan como datos reales.
import type { Accion, AlertaCanal, Consulta, EstadoModulo, EventoModulo, Obra, Persona, Propuesta } from './tipos';

const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

export const obrasEjemplo: Obra[] = [
  { id: 'CCHC', nombre: 'Obra Sede CChC (demo)', detalle: 'Apoquindo 6750 · 22 pisos + 9 subterráneos · datos de obra ficticios', estado: 'activa', pausada: false },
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

// Tarjetas para el botón «Simular tarjeta» del modo ejemplo. El UID va enmascarado como en la base (nunca el completo).
// ****01 es una tarjeta revocada.
export const tarjetasEjemplo: { uid: string; membresia_id: string | null; permitido: boolean }[] = [
  { uid: '****5A', membresia_id: 'M-A04', permitido: true },
  { uid: '****7F', membresia_id: 'M-A01', permitido: true },
  { uid: '****9C', membresia_id: 'M-A05', permitido: true },
  { uid: '****01', membresia_id: null, permitido: false },
  { uid: '****09', membresia_id: 'M-A09', permitido: true },
];

// Hechos del módulo con el formato del protocolo v1: sin `estado` (ese vive en estadosEjemplo) y sin batería (la placa no la mide).
const evento = (id: string, dispositivo: string, tipo: EventoModulo['tipo'], payload: Record<string, unknown>, min: number, resto: Partial<EventoModulo> = {}): EventoModulo => ({
  id, obra_id: 'A', dispositivo_id: dispositivo, tipo, payload, uid: null, membresia_id: null, cargo: null, permitido: null,
  ocurrido_en: hace(min), creado_en: hace(min), ...resto,
});

export const eventosEjemplo = (): EventoModulo[] => [
  evento('e6', 'RAD-2', 'boton', { modulo: 'RAD-2', boton: 'consulta', estado: 'apretado' }, 5, { membresia_id: 'M-A01', cargo: 'AO' }),
  evento('e5', 'RAD-2', 'tarjeta', { modulo: 'RAD-2' }, 6, { uid: '****7F', membresia_id: 'M-A01', cargo: 'AO', permitido: true }),
  evento('e4', 'RAD-4', 'audio_fin', { modulo: 'RAD-4', motivo: 'soltó', duracion_ms: 2400 }, 11, { membresia_id: 'M-A04', cargo: 'CAP' }),
  evento('e3', 'RAD-4', 'boton', { modulo: 'RAD-4', boton: 'consulta', estado: 'apretado' }, 11, { membresia_id: 'M-A04', cargo: 'CAP' }),
  evento('e2', 'RAD-4', 'tarjeta', { modulo: 'RAD-4' }, 12, { uid: '****5A', membresia_id: 'M-A04', cargo: 'CAP', permitido: true }),
  evento('e1', 'RAD-4', 'hola', { modulo: 'RAD-4', version: '0.1.0' }, 13),
];

// La pizarra de ejemplo: una fila por módulo. RAD-4 tiene una falla vieja para ver cómo se muestran.
export const estadosEjemplo = (): EstadoModulo[] => [
  { obra_id: 'A', dispositivo_id: 'RAD-2', maquina: 'reposo', version: '0.1.0', heap: 181000, uptime_s: 420, wifi_rssi: -61, bateria_mv: null,
    latencia_tarjeta_ms: 640, capturas: 1, fallas: {}, visto_en: new Date().toISOString(), ocurrido_en: new Date().toISOString() },
  { obra_id: 'A', dispositivo_id: 'RAD-4', maquina: 'reposo', version: '0.1.0', heap: 182500, uptime_s: 840, wifi_rssi: -70, bateria_mv: null,
    latencia_tarjeta_ms: 1250, capturas: 2, fallas: { enlace: { detalle: 'el PC no respondió en 8 s', en: hace(9) } },
    visto_en: new Date().toISOString(), ocurrido_en: new Date().toISOString() },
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
