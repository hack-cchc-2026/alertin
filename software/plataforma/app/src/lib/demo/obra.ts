// Obra de demo «Sede CChC» (obra CCHC): organigrama, radios, comunicaciones, automatizaciones, conectores y asistencia.
// TODO ES FICTICIO Y ROTULADO («datos de ejemplo»): personas inventadas, sin RUT ni teléfonos, con retrato ilustrado.
// Excepción: el administrador de obra, el jefe de terreno y el operador de grúa son integrantes del equipo Alertín
// (nombre real y foto autorizada por cada uno). Sus datos de obra siguen siendo ficticios.
// Los nombres de AO, OT, JT, capataz de enfierradura, bodega y prevención son los mismos de backend/supabase/seed.sql.
// Solo RAD-2 y RAD-4 existen como placa física del Hack (RAD-4: el capataz haitiano de la demo 4); el resto son de ejemplo.

export const OBRA_DEMO = { id: 'CCHC', nombre: 'Obra Sede CChC (demo)', detalle: 'Apoquindo 6750 · 22 pisos + 9 subterráneos · datos de obra ficticios' } as const;

export type Software = 'whatsapp' | 'gmail' | 'drive' | 'calendar' | 'project' | 'iconstruye' | 'calidad' | 'bim' | 'asistencia' | 'llamada';

export const SOFTWARE: Record<Software, string> = {
  whatsapp: 'WhatsApp',
  gmail: 'Gmail',
  drive: 'Drive',
  calendar: 'Calendar',
  project: 'Microsoft Project',
  iconstruye: 'IConstruye',
  calidad: 'Calidad Cloud',
  bim: 'Plataforma de planos',
  asistencia: 'Asistencia',
  llamada: 'Llamada',
};

export type Area = 'mando' | 'terreno' | 'tecnica' | 'calidad' | 'inspeccion' | 'prevencion' | 'bodega' | 'partida' | 'grua';

export type Radio = { id: string; estado: 'en_linea' | 'sin_senal'; senalHaceMin: number; placaHack: boolean; tarjeta: string };

export type Interaccion = { hora: string; tipo: 'radio' | 'whatsapp' | 'llamada' | 'correo' | 'plano' | 'alerta' | 'asistencia'; texto: string };

export type NodoObra = {
  id: string;
  nombre: string;
  cargo: string;
  foto?: string;                   // solo integrantes del equipo con foto autorizada
  equipo?: boolean;                // integrante del equipo Alertín (nombre real); el resto es ficticio
  sigla: string;
  area: Area;
  depende: string | null;          // a quién reporta (línea del organigrama)
  lateral?: boolean;                // ITO: inspección, fuera de la línea de mando
  radio: Radio | null;
  canales: string[];
  software: Software[];
  rol: string;                      // permisos en una línea
  puede: string[];                  // qué puede consultar o hacer Alertín por esta persona
  noPuede: string[];
  interacciones: Interaccion[];
};

export const CANALES = {
  mando: 'Canal 1 · Mando',
  terreno: 'Canal 2 · Terreno',
  grua: 'Canal 3 · Grúa',
  prevencion: 'Canal 4 · Prevención',
} as const;

export const ORGANIGRAMA: NodoObra[] = [
  {
    id: 'AO', nombre: 'Rodrigo Requena', cargo: 'Administrador de obra', foto: '/equipo/rodrigo-requena.webp', equipo: true, sigla: 'AO', area: 'mando', depende: null,
    radio: { id: 'RAD-2', estado: 'en_linea', senalHaceMin: 0, placaHack: true, tarjeta: '****1D' },
    canales: [CANALES.mando, CANALES.terreno, CANALES.prevencion], software: ['whatsapp', 'gmail', 'drive', 'calendar', 'bim', 'asistencia', 'llamada'],
    rol: 'Ve toda la obra · aprueba compras y avances',
    puede: ['Costos y presupuesto (monto solo por WhatsApp)', 'Resumen de comunicaciones cada 2 h', 'Asistencia de toda la obra', 'Aprobar propuestas de compra', 'Recibir llamadas de alerta de seguridad'],
    noPuede: ['Escuchar audio de la radio: solo tramos transcritos'],
    interacciones: [
      { hora: '14:00', tipo: 'whatsapp', texto: 'Recibió el resumen de 12:00 a 14:00' },
      { hora: '11:47', tipo: 'llamada', texto: 'Llamada de alerta: fumando en bodega S-1 (contestada)' },
      { hora: '10:05', tipo: 'whatsapp', texto: 'Costo partida 3.2 losa piso 8 (monto por WhatsApp)' },
    ],
  },
  {
    id: 'ITOI', nombre: 'Francisca Morales', cargo: 'ITO interno', sigla: 'ITO', area: 'inspeccion', depende: 'AO', lateral: true,
    radio: { id: 'RAD-12', estado: 'en_linea', senalHaceMin: 2, placaHack: false, tarjeta: '****C4' },
    canales: [CANALES.mando, CANALES.terreno], software: ['whatsapp', 'gmail', 'bim'],
    rol: 'Inspección técnica de la constructora',
    puede: ['Planos vigentes y anotaciones', 'Protocolos de calidad', 'Avisar a capataces de observaciones'],
    noPuede: ['Costos y presupuesto'],
    interacciones: [{ hora: '09:55', tipo: 'radio', texto: 'Visto bueno a enfierradura losa piso 8 eje C' }],
  },
  {
    id: 'JT', nombre: 'Martín', cargo: 'Jefe de terreno', foto: '/equipo/martin.webp', equipo: true, sigla: 'JT', area: 'terreno', depende: 'AO',
    radio: { id: 'RAD-3', estado: 'en_linea', senalHaceMin: 0, placaHack: false, tarjeta: '****12' },
    canales: [CANALES.mando, CANALES.terreno, CANALES.grua, CANALES.prevencion], software: ['whatsapp', 'gmail', 'drive', 'calendar', 'bim', 'asistencia', 'llamada'],
    rol: 'Ve terreno completo · decide avances',
    puede: ['Comunicaciones de todos los canales', 'Asistencia de la obra', 'Planos y anotaciones', 'Programa de hormigonado (Calendar)'],
    noPuede: ['Montos del presupuesto (los ve el administrador)'],
    interacciones: [
      { hora: '12:20', tipo: 'plano', texto: 'Recibió lámina E-08 rev C' },
      { hora: '08:15', tipo: 'radio', texto: 'Confirmó camión de hormigón para las 10:30' },
    ],
  },
  {
    id: 'CAL', nombre: 'Valentina Núñez', cargo: 'Jefa de calidad', sigla: 'CAL', area: 'calidad', depende: 'AO',
    radio: { id: 'RAD-5', estado: 'en_linea', senalHaceMin: 4, placaHack: false, tarjeta: '****5E' },
    canales: [CANALES.terreno], software: ['whatsapp', 'drive', 'bim'],
    rol: 'Protocolos y no conformidades',
    puede: ['Planos vigentes y anotaciones', 'Protocolos de calidad (Drive)'],
    noPuede: ['Costos', 'Asistencia de personas'],
    interacciones: [{ hora: '10:12', tipo: 'whatsapp', texto: 'Protocolo de hormigonado losa piso 8 enviado' }],
  },
  {
    id: 'OT', nombre: 'Tomás Vera', cargo: 'Oficina técnica', sigla: 'OT', area: 'tecnica', depende: 'AO',
    radio: { id: 'RAD-6', estado: 'en_linea', senalHaceMin: 1, placaHack: false, tarjeta: '****6A' },
    canales: [CANALES.mando, CANALES.terreno], software: ['gmail', 'drive', 'calendar', 'bim'],
    rol: 'Planos, revisiones y proveedores',
    puede: ['Subir planos y anotaciones a la plataforma de planos', 'Borradores de correo a proveedores', 'Cubicaciones'],
    noPuede: ['Enviar correos sin revisión humana'],
    interacciones: [
      { hora: '12:18', tipo: 'plano', texto: 'Publicó lámina E-08 rev C (losa piso 8)' },
      { hora: '08:50', tipo: 'correo', texto: 'Borrador al proveedor de fierro: entrega 13:00' },
    ],
  },
  {
    id: 'PR', nombre: 'Daniela Pizarro', cargo: 'Prevención de riesgos', sigla: 'PR', area: 'prevencion', depende: 'JT',
    radio: { id: 'RAD-7', estado: 'en_linea', senalHaceMin: 0, placaHack: false, tarjeta: '****7B' },
    canales: [CANALES.prevencion, CANALES.terreno, CANALES.grua], software: ['whatsapp', 'drive', 'asistencia', 'llamada'],
    rol: 'Alertas de seguridad · detiene faenas',
    puede: ['Recibir alertas por palabra clave', 'Asistencia (quién está en obra)', 'Viento y estado de grúa'],
    noPuede: ['Costos'],
    interacciones: [
      { hora: '11:46', tipo: 'alerta', texto: 'Alerta: «fumando en bodega S-1»' },
      { hora: '13:05', tipo: 'alerta', texto: 'Alerta de Vicente: viento y carga pendulando en la grúa' },
    ],
  },
  {
    id: 'JO', nombre: 'Hernán Castillo', cargo: 'Jefe de obra', sigla: 'JO', area: 'terreno', depende: 'JT',
    radio: { id: 'RAD-8', estado: 'en_linea', senalHaceMin: 0, placaHack: false, tarjeta: '****8C' },
    canales: [CANALES.terreno, CANALES.grua], software: ['whatsapp', 'calendar', 'bim'],
    rol: 'Coordina partidas y cuadrillas',
    puede: ['Planos vigentes', 'Programa del día', 'Avisos a capataces'],
    noPuede: ['Costos', 'Asistencia de otras áreas'],
    interacciones: [{ hora: '10:28', tipo: 'radio', texto: '«Bomba en posición, partimos hormigonado losa piso 8»' }],
  },
  {
    id: 'BOD', nombre: 'Jorge Muñoz', cargo: 'Bodeguero', sigla: 'BOD', area: 'bodega', depende: 'JT',
    radio: { id: 'RAD-9', estado: 'sin_senal', senalHaceMin: 960, placaHack: false, tarjeta: '****9D' },
    canales: [CANALES.terreno], software: ['whatsapp'],
    rol: 'Stock y recepción de materiales',
    puede: ['Stock de bodega', 'Proponer compras (las aprueba el administrador)'],
    noPuede: ['Costos', 'Planos de especialidades'],
    interacciones: [{ hora: '13:24', tipo: 'asistencia', texto: 'Consulta de asistencia: sin marca de entrada hoy' }],
  },
  {
    id: 'CAP1', nombre: 'Luis Paredes', cargo: 'Capataz de enfierradura', sigla: 'CAP', area: 'partida', depende: 'JO',
    radio: { id: 'RAD-11', estado: 'en_linea', senalHaceMin: 0, placaHack: false, tarjeta: '****5A' },
    canales: [CANALES.terreno], software: ['whatsapp', 'bim'],
    rol: 'Su partida · planos de enfierradura',
    puede: ['Detalle de planos de su partida', 'Recibir plano nuevo por WhatsApp'],
    noPuede: ['Costos', 'Asistencia de otras personas', 'Comunicaciones de otros canales'],
    interacciones: [
      { hora: '12:21', tipo: 'plano', texto: 'Recibió lámina E-08 rev C por WhatsApp' },
      { hora: '09:12', tipo: 'radio', texto: '«¿Qué diámetro va en la viga V-B8?»' },
    ],
  },
  {
    id: 'CAP2', nombre: 'Pedro Soto', cargo: 'Capataz de moldaje', sigla: 'CAP', area: 'partida', depende: 'JO',
    radio: { id: 'RAD-10', estado: 'en_linea', senalHaceMin: 2, placaHack: false, tarjeta: '****A1' },
    canales: [CANALES.terreno], software: ['whatsapp'],
    rol: 'Su partida · planos de moldaje',
    puede: ['Detalle de planos de su partida'],
    noPuede: ['Costos', 'Asistencia de otras personas'],
    interacciones: [{ hora: '08:40', tipo: 'radio', texto: '«Moldaje muro eje 4 listo para revisión»' }],
  },
  {
    id: 'CAP3', nombre: 'Marcela Tapia', cargo: 'Capataz de hormigón', sigla: 'CAP', area: 'partida', depende: 'JO',
    radio: { id: 'RAD-13', estado: 'en_linea', senalHaceMin: 1, placaHack: false, tarjeta: '****D7' },
    canales: [CANALES.terreno], software: ['whatsapp', 'calendar'],
    rol: 'Su partida · programa de hormigonado',
    puede: ['Programa de hormigonado', 'Detalle de planos de su partida'],
    noPuede: ['Costos', 'Asistencia de otras personas'],
    interacciones: [{ hora: '10:31', tipo: 'radio', texto: '«Primer camión descargando, losa piso 8 eje A»' }],
  },
  {
    id: 'GRU', nombre: 'Vicente', cargo: 'Operador de grúa', foto: '/equipo/vicente.webp', equipo: true, sigla: 'GRU', area: 'grua', depende: 'JO',
    radio: { id: 'RAD-14', estado: 'en_linea', senalHaceMin: 0, placaHack: false, tarjeta: '****95' },
    canales: [CANALES.grua], software: ['whatsapp', 'llamada'],
    rol: 'Canal de grúa · avisos de viento',
    puede: ['Viento en la torre', 'Programa de izajes'],
    noPuede: ['Costos', 'Asistencia', 'Otros canales'],
    interacciones: [{ hora: '13:05', tipo: 'alerta', texto: 'Reportó con su tarjeta: «hay viento, la carga está pendulando»' }],
  },
  {
    // Demo 4 (guion v5.2, 20-dic): capataz haitiano de moldaje, FICTICIO. Alertín le avisa en creole haitiano por su radio.
    id: 'CAPH', nombre: 'Jean Pierre Louis', cargo: 'Capataz de moldaje', sigla: 'CAP', area: 'partida', depende: 'JT',
    radio: { id: 'RAD-4', estado: 'en_linea', senalHaceMin: 0, placaHack: true, tarjeta: '****B1' },
    canales: [CANALES.terreno], software: ['whatsapp'],
    rol: 'Moldaje de losas · avisos en creole',
    puede: ['Recibir avisos de mando en creole haitiano por su radio', 'Reportar seguridad (siempre pasa)'],
    noPuede: ['Costos', 'Asistencia de otras personas', 'Dar órdenes a otras partidas'],
    interacciones: [{ hora: '13:07', tipo: 'radio', texto: 'Aviso en creole: se detiene el izaje hasta que baje el viento' }],
  },
  {
    id: 'RIG', nombre: 'José Bravo', cargo: 'Rigger', sigla: 'RIG', area: 'grua', depende: 'JO',
    radio: { id: 'RAD-15', estado: 'en_linea', senalHaceMin: 3, placaHack: false, tarjeta: '****F0' },
    canales: [CANALES.grua], software: ['whatsapp'],
    rol: 'Canal de grúa · señalero',
    puede: ['Viento en la torre', 'Programa de izajes'],
    noPuede: ['Costos', 'Asistencia', 'Otros canales'],
    interacciones: [{ hora: '13:06', tipo: 'radio', texto: '«Carga en piso, detenemos izaje»' }],
  },
  {
    id: 'MAE', nombre: 'Rosa Díaz', cargo: 'Maestra de enfierradura', sigla: 'MAE', area: 'partida', depende: 'CAP1', lateral: true,
    radio: { id: 'RAD-17', estado: 'en_linea', senalHaceMin: 1, placaHack: false, tarjeta: '****9C' },
    canales: [CANALES.terreno, CANALES.prevencion], software: ['whatsapp'],
    rol: 'Cuadrilla de enfierradura',
    puede: ['Detalle de planos de su partida', 'Reportar seguridad (siempre pasa)'],
    noPuede: ['Costos', 'Asistencia de otras personas', 'Comunicaciones de otros canales'],
    interacciones: [{ hora: '11:46', tipo: 'radio', texto: 'Reportó «fumando en bodega S-1» por el canal de prevención' }],
  },
  {
    id: 'PRA', nombre: 'Javiera Leiva', cargo: 'Practicante', sigla: 'PRA', area: 'tecnica', depende: 'OT', lateral: true,
    radio: { id: 'RAD-18', estado: 'en_linea', senalHaceMin: 5, placaHack: false, tarjeta: '****09' },
    canales: [CANALES.terreno], software: ['drive', 'bim'],
    rol: 'Apoyo a oficina técnica',
    puede: ['Planos vigentes', 'Protocolos (Drive)'],
    noPuede: ['Costos', 'Asistencia de personas'],
    interacciones: [{ hora: '12:30', tipo: 'plano', texto: 'Revisó anotaciones de la lámina E-08 rev C' }],
  },
];

export const nodo = (id: string) => ORGANIGRAMA.find((n) => n.id === id);

// ── Dispositivos ──
export type Dispositivo = { id: string; tipo: string; asignado: string | null; estado: 'en_linea' | 'sin_senal' | 'sin_asignar'; senalHaceMin: number | null; bateria: string; placaHack: boolean };

export const DISPOSITIVOS: Dispositivo[] = [
  ...ORGANIGRAMA.filter((n) => n.radio).map((n) => ({
    id: n.radio!.id, tipo: n.radio!.placaHack ? 'Radio + módulo Alertín (placa del Hack)' : 'Radio + módulo Alertín (ejemplo)',
    asignado: n.id, estado: n.radio!.estado, senalHaceMin: n.radio!.senalHaceMin, bateria: 'sin medir', placaHack: n.radio!.placaHack,
  })),
  { id: 'RAD-16', tipo: 'Radio + módulo Alertín (ejemplo)', asignado: null, estado: 'sin_asignar', senalHaceMin: null, bateria: 'sin medir', placaHack: false },
];

// ── Comunicaciones de hoy ──
export type Comunicacion = { id: string; hora: string; tipo: 'radio' | 'whatsapp' | 'llamada' | 'correo' | 'plano'; canal: string; de: string; para?: string; texto: string };

export const COMUNICACIONES: Comunicacion[] = [
  { id: 'k1', hora: '08:05', tipo: 'radio', canal: CANALES.terreno, de: 'JT', texto: 'Hormigonado losa piso 8 confirmado para las 10:30, 42 m³.' },
  { id: 'k2', hora: '08:15', tipo: 'radio', canal: CANALES.mando, de: 'JT', texto: 'Camión de hormigón confirmado con el proveedor.' },
  { id: 'k3', hora: '08:50', tipo: 'correo', canal: 'Gmail · obra', de: 'OT', para: 'Proveedor de fierro', texto: 'Borrador: entrega de fierro Ø16 a las 13:00 (revisado y enviado por oficina técnica).' },
  { id: 'k4', hora: '09:12', tipo: 'radio', canal: CANALES.terreno, de: 'CAP1', texto: '¿Qué diámetro va en la viga V-B8? → Alertín: Ø22, lámina E-08 rev B.' },
  { id: 'k5', hora: '09:55', tipo: 'radio', canal: CANALES.terreno, de: 'ITOI', texto: 'Visto bueno a enfierradura losa piso 8 eje C.' },
  { id: 'k6', hora: '10:28', tipo: 'radio', canal: CANALES.terreno, de: 'JO', texto: 'Bomba en posición, partimos hormigonado losa piso 8.' },
  { id: 'k7', hora: '10:31', tipo: 'radio', canal: CANALES.terreno, de: 'CAP3', texto: 'Primer camión descargando, losa piso 8 eje A.' },
  { id: 'k8', hora: '11:46', tipo: 'radio', canal: CANALES.prevencion, de: 'MAE', texto: 'Hay gente fumando en la bodega S-1, al lado de los solventes.' },
  { id: 'k9', hora: '11:47', tipo: 'llamada', canal: 'Llamada de Alertín', de: 'Alertín', para: 'AO', texto: 'Llamada de alerta: fumando en bodega S-1. Contestada, 38 s.' },
  { id: 'k10', hora: '12:18', tipo: 'plano', canal: 'Plataforma de planos de la obra', de: 'OT', texto: 'Lámina E-08 rev C publicada con 2 anotaciones (traslapo eje B).' },
  { id: 'k11', hora: '12:21', tipo: 'whatsapp', canal: 'WhatsApp', de: 'Alertín', para: 'CAP1', texto: 'Plano nuevo de tu partida: E-08 rev C. Cambió el traslapo del eje B.' },
  { id: 'k12', hora: '13:02', tipo: 'radio', canal: CANALES.terreno, de: 'JO', texto: 'Llegó el fierro Ø16, 4,2 t, descargando en acopio norte.' },
  { id: 'k13', hora: '13:05', tipo: 'radio', canal: CANALES.grua, de: 'Alertín', texto: 'Vicente reporta viento y carga pendulando. Avisé al jefe de terreno y a prevención.' },
  { id: 'k14', hora: '13:06', tipo: 'radio', canal: CANALES.grua, de: 'RIG', texto: 'Carga en piso, detenemos izaje.' },
  { id: 'k15', hora: '13:40', tipo: 'radio', canal: CANALES.grua, de: 'GRU', texto: 'Ya no pendula, ¿retomamos? → Jefe de obra: retomen.' },
];

export const RESUMENES = [
  { hora: '08:00', rango: '06:00 a 08:00', puntos: ['Ingreso normal de cuadrillas: 38 personas por torniquete.', 'Bodeguero sin marca de entrada: recepción de materiales la cubre el jefe de obra.', 'Sin alertas de seguridad.'] },
  { hora: '10:00', rango: '08:00 a 10:00', puntos: ['Hormigonado losa piso 8 confirmado para 10:30 (42 m³).', 'ITO interno da visto bueno a enfierradura eje C.', 'Oficina técnica coordinó entrega de fierro para las 13:00.'] },
  { hora: '12:00', rango: '10:00 a 12:00', puntos: ['Hormigonado losa piso 8 en curso: eje A completo, eje B en proceso.', '⚠ 11:46 reportan fumando en bodega S-1: llamada al administrador, prevención acudió y detuvo la situación.', 'Sin atrasos de camiones.'] },
  { hora: '14:00', rango: '12:00 a 14:00', puntos: ['Nueva revisión C de lámina E-08, enviada al capataz de enfierradura.', 'Recepción de 4,2 t de fierro Ø16.', '⚠ 13:05 Vicente reportó viento y carga pendulando: izaje detenido 35 min, se retomó a las 13:40.'] },
];

// ── Registro de acciones del agente ──
export type TipoRegistro = 'llamada' | 'mensaje' | 'plano' | 'alerta' | 'asistencia' | 'correo' | 'resumen';
export type Registro = { id: string; hora: string; tipo: TipoRegistro; detalle: string; destino: string; fuente: string; estado: string };

export const TIPO_REGISTRO: Record<TipoRegistro, string> = {
  llamada: 'Llamada', mensaje: 'Mensaje', plano: 'Plano', alerta: 'Alerta', asistencia: 'Asistencia', correo: 'Correo', resumen: 'Resumen',
};

export const REGISTRO: Registro[] = [
  { id: 'r14', hora: '14:00', tipo: 'resumen', detalle: 'Resumen 12:00-14:00 por WhatsApp', destino: 'Administrador de obra', fuente: 'Radio y mensajes del tramo', estado: 'enviado' },
  { id: 'r13', hora: '13:22', tipo: 'asistencia', detalle: '«¿Llegó el capataz de moldaje?» → sí, 07:42', destino: 'Jefe de terreno', fuente: 'Control de acceso (datos de ejemplo)', estado: 'respondida' },
  { id: 'r12', hora: '13:05', tipo: 'alerta', detalle: 'Viento y carga pendulando (reporte del operador)', destino: 'Jefe de terreno + prevención', fuente: 'Módulo de Vicente (tarjeta + botón)', estado: 'avisada' },
  { id: 'r11', hora: '12:21', tipo: 'plano', detalle: 'Lámina E-08 rev C por WhatsApp', destino: 'Capataz de enfierradura', fuente: 'Plataforma de planos de la obra', estado: 'entregado' },
  { id: 'r10', hora: '12:00', tipo: 'resumen', detalle: 'Resumen 10:00-12:00 por WhatsApp', destino: 'Administrador de obra', fuente: 'Radio y mensajes del tramo', estado: 'enviado' },
  { id: 'r9', hora: '11:47', tipo: 'llamada', detalle: 'Llamada de alerta «fumando en bodega S-1»', destino: 'Administrador de obra', fuente: 'Oyente del canal 4', estado: 'contestada' },
  { id: 'r8', hora: '11:46', tipo: 'alerta', detalle: 'Palabra clave «fumando» en canal de prevención', destino: 'Prevención de riesgos', fuente: 'Oyente del canal 4', estado: 'avisada' },
  { id: 'r7', hora: '10:05', tipo: 'mensaje', detalle: 'Costo partida 3.2 losa piso 8 (monto solo por WhatsApp)', destino: 'Administrador de obra', fuente: 'Presupuesto rev 4 (ejemplo)', estado: 'enviado' },
  { id: 'r6', hora: '10:00', tipo: 'resumen', detalle: 'Resumen 08:00-10:00 por WhatsApp', destino: 'Administrador de obra', fuente: 'Radio y mensajes del tramo', estado: 'enviado' },
  { id: 'r5', hora: '09:12', tipo: 'mensaje', detalle: 'Viga V-B8: Ø22 (respuesta por radio)', destino: 'Capataz de enfierradura', fuente: 'Lámina E-08 rev B', estado: 'respondida' },
  { id: 'r4', hora: '08:50', tipo: 'correo', detalle: 'Borrador al proveedor de fierro (lo envía una persona)', destino: 'Oficina técnica', fuente: 'Programa de obra (ejemplo)', estado: 'borrador listo' },
  { id: 'r3', hora: '08:00', tipo: 'resumen', detalle: 'Resumen 06:00-08:00 por WhatsApp', destino: 'Administrador de obra', fuente: 'Radio y mensajes del tramo', estado: 'enviado' },
];

// ── Automatizaciones ──
export type Automatizacion = { id: string; nombre: string; cuando: string; hace: string; destino: string; activa: boolean; ultima: string; veces: number; roles: string[] };

export const AUTOMATIZACIONES: Automatizacion[] = [
  { id: 'au1', nombre: 'Resumen cada 2 horas', cuando: 'A las 08, 10, 12, 14, 16 y 18 h', hace: 'Resume radio, WhatsApp, llamadas y planos del tramo', destino: 'Administrador de obra por WhatsApp', activa: true, ultima: '14:00', veces: 4, roles: ['AO', 'JT'] },
  { id: 'au2', nombre: 'Alerta de seguridad por palabra clave', cuando: '«fumando», «caída», «accidente», «sin arnés» en el canal de prevención', hace: 'Avisa a prevención y llama a el administrador', destino: 'Prevención + llamada al administrador', activa: true, ultima: '11:46', veces: 1, roles: ['AO', 'JT', 'PR'] },
  { id: 'au3', nombre: 'Reporte de viento del operador', cuando: 'El operador de grúa reporta viento con su tarjeta y el botón', hace: 'Llamada al jefe de terreno y aviso a prevención', destino: 'Operador de grúa, rigger y prevención', activa: true, ultima: '13:05', veces: 1, roles: ['AO', 'JT', 'PR', 'GRU'] },
  { id: 'au4', nombre: 'Plano nuevo a la partida', cuando: 'Revisión nueva de una lámina en la plataforma de planos', hace: 'Envía la lámina y qué cambió al capataz de la partida', destino: 'Capataz de la partida por WhatsApp', activa: true, ultima: '12:21', veces: 2, roles: ['AO', 'JT', 'CAP'] },
  { id: 'au5', nombre: 'Atraso de camión de hormigón', cuando: 'Camión 20 min atrasado según el programa', hace: 'Deja un borrador de correo al proveedor', destino: 'Oficina técnica (borrador, lo envía una persona)', activa: false, ultima: 'ayer 11:10', veces: 0, roles: ['AO', 'JT'] },
];

// ── Conectores de la obra ──
export type ConectorObra = { id: Software; nombre: string; estado: 'conectado (ejemplo)' | 'demo'; para: string; usan: string[]; permisos: string[] };

export const CONECTORES_OBRA: ConectorObra[] = [
  { id: 'drive', nombre: 'Google Drive', estado: 'conectado (ejemplo)', para: 'Protocolos, especificaciones y actas', usan: ['AO', 'JT', 'OT', 'CAL', 'PR'], permisos: ['Leer la carpeta de la obra', 'No borra ni comparte archivos'] },
  { id: 'gmail', nombre: 'Gmail', estado: 'conectado (ejemplo)', para: 'Borradores a proveedores e inspección', usan: ['AO', 'JT', 'OT', 'ITOI'], permisos: ['Crear borradores', 'Nunca envía solo: lo envía una persona'] },
  { id: 'calendar', nombre: 'Google Calendar', estado: 'conectado (ejemplo)', para: 'Programa de hormigonado, visitas e inspecciones', usan: ['AO', 'JT', 'OT', 'JO', 'CAP3'], permisos: ['Leer el calendario de la obra', 'Proponer eventos (los confirma una persona)'] },
  { id: 'bim', nombre: 'Plataforma de planos de la obra', estado: 'conectado (ejemplo)', para: 'Planos vigentes, revisiones y anotaciones', usan: ['AO', 'JT', 'OT', 'CAL', 'ITOI', 'JO', 'CAP1'], permisos: ['Leer láminas vigentes y su revisión', 'Leer anotaciones', 'Avisar revisiones nuevas'] },
  { id: 'asistencia', nombre: 'Asistencia (control de acceso)', estado: 'demo', para: '¿Llegó tal persona? ¿A qué hora?', usan: ['AO', 'JT', 'PR'], permisos: ['Una persona por consulta', 'Sin RUT ni rankings', 'Solo cargos autorizados'] },
  { id: 'whatsapp', nombre: 'WhatsApp de Alertín', estado: 'conectado (ejemplo)', para: 'Respuestas, planos, resúmenes y alertas', usan: ['AO', 'JT', 'PR', 'CAL', 'ITOI', 'JO', 'BOD', 'CAP1', 'CAP2', 'CAP3', 'GRU', 'RIG'], permisos: ['Escribe solo a quien aceptó en el onboarding', 'Llama solo para alertas de seguridad'] },
];

// ── Asistencia de hoy (control de acceso por tarjeta en torniquete) ──
export type MarcaAsistencia = { nodo: string; presente: boolean; hora_entrada: string | null; nota?: string };

export const ASISTENCIA_HOY: MarcaAsistencia[] = [
  { nodo: 'AO', presente: true, hora_entrada: '07:42' },
  { nodo: 'ITOI', presente: true, hora_entrada: '08:05' },
  { nodo: 'JT', presente: true, hora_entrada: '07:15' },
  { nodo: 'CAL', presente: true, hora_entrada: '08:12' },
  { nodo: 'OT', presente: true, hora_entrada: '08:20' },
  { nodo: 'PR', presente: true, hora_entrada: '07:25' },
  { nodo: 'JO', presente: true, hora_entrada: '07:18' },
  { nodo: 'BOD', presente: false, hora_entrada: null, nota: 'Sin marca hoy' },
  { nodo: 'CAP1', presente: true, hora_entrada: '07:38' },
  { nodo: 'MAE', presente: true, hora_entrada: '07:51' },
  { nodo: 'CAP2', presente: true, hora_entrada: '07:42' },
  { nodo: 'PRA', presente: true, hora_entrada: '08:30' },
  { nodo: 'CAP3', presente: true, hora_entrada: '07:49' },
  { nodo: 'GRU', presente: true, hora_entrada: '07:40' },
  { nodo: 'RIG', presente: false, hora_entrada: null, nota: 'Sin marca hoy' },
];

export const FUENTE_ASISTENCIA = 'control de acceso (datos de ejemplo)';
