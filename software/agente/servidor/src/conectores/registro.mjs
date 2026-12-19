// Registro de conectores de Alertín: un manifiesto por conector (qué es, de qué variables depende, qué scopes pide,
// qué puede / propone / nunca, qué tipos de dato de la pasarela habilita) + su adaptador con la interfaz común.
// GET /conectores lo muestra (protegido como /estado). Los valores de las variables NUNCA salen: solo sus nombres.
import { cfg } from '../config.mjs';
import { adaptadorPorConectar, cumpleInterfaz } from './interfaz.mjs';
import { preparados } from './preparados.mjs';
import { bimLamina, bimResumen, bimAnotar, bimEstado } from './bim.mjs';
import { driveBuscar } from './drive.mjs';
import { asistenciaConsultar, asistenciaEstado, respaldoDemo, errorConfiguracion } from './asistencia.mjs';
import { SCOPES_GOOGLE } from './google.mjs';
import { correoContacto } from '../herramientas/correo.mjs';

const hay = (v) => v.split('|').some((k) => (process.env[k] || '').trim());

const REALES = [
  {
    id: 'bim', nombre: 'Plataforma BIM de la obra', categoria: 'Planos y modelo BIM', servicio: 'bim',
    variables: ['BIM_API_BASE', 'BIM_ALERTIN_TOKEN'], opcionales: ['BIM_OBRA', 'BIM_TIMEOUT_MS'],
    scopes: ['leer', 'reportar (credencial de la obra)'],
    puede: ['Leer la lámina del piso con su planta en imagen firmada (vence en 15 min)', 'Leer el resumen de la obra (sin montos)', 'Leer la revisión vigente de una lámina, las incidencias, la calidad y el avance por piso'],
    propone: ['Anotación en el cruce de dos ejes: entra pendiente de validar y genera una nueva revisión'],
    nunca: ['Validar, aprobar, editar ni borrar en la plataforma', 'Ver otra obra (la credencial es de UNA obra)', 'Guardar ni reenviar la URL firmada'],
    tipos: ['planos_vigentes', 'anotacion_plano', 'avance_fisico', 'rdi_cambios', 'calidad'], herramientas: ['bim.lamina', 'bim.anotar', 'bim.resumen', 'bim.laminas', 'bim.incidencias', 'bim.calidad', 'bim.avance'],
    respaldo: 'Lámina local (S01 rev. R03), anotación dibujada en el PC (salida/anotaciones/) y proyecto demo local (datos/proyecto-demo/) para revisión, incidencias, calidad y avance',
    adaptador: { buscar: (ctx, { filtros = {} } = {}) => bimLamina(filtros), leer: () => bimResumen(), proponer: (ctx, { datos, idEvento }) => bimAnotar({ ...datos, idem: idEvento }) },
    probar: bimEstado,
  },
  {
    id: 'gmail', nombre: 'Gmail (borradores)', categoria: 'Correo', servicio: 'correo',
    variables: ['GOOGLE_CLIENT_ID|GMAIL_CLIENT_ID', 'GOOGLE_CLIENT_SECRET|GMAIL_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN|GMAIL_REFRESH_TOKEN'], opcionales: ['GMAIL_REMITENTE', 'CORREO_DESTINO'],
    scopes: [SCOPES_GOOGLE[0]],
    puede: ['Crear borradores en la cuenta autorizada'],
    propone: ['Correo formal a un proveedor o a un contacto del directorio de la obra (lo envía una persona)'],
    nunca: ['Enviar correos', 'Leer la bandeja de entrada', 'Borrar o modificar correos'],
    tipos: ['aviso_proveedor', 'correo_contacto'], herramientas: ['correo.borrador', 'correo.contacto'],
    respaldo: 'Archivo .eml en salida/correos/',
    adaptador: { ...adaptadorPorConectar('Gmail'), proponer: (ctx, { datos }) => correoContacto(ctx, datos) },
  },
  {
    id: 'drive', nombre: 'Google Drive (carpeta de la obra)', categoria: 'Documentos', servicio: 'drive',
    variables: ['GOOGLE_CLIENT_ID|GMAIL_CLIENT_ID', 'GOOGLE_CLIENT_SECRET|GMAIL_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN|GMAIL_REFRESH_TOKEN', 'DRIVE_CARPETA_ID'], opcionales: [],
    scopes: [SCOPES_GOOGLE[1]],
    puede: ['Buscar y leer actas, especificaciones y procedimientos de UNA carpeta (sin subcarpetas)'],
    propone: [],
    nunca: ['Crear, editar, compartir ni borrar archivos', 'Leer fuera de la carpeta de la obra', 'Seguir instrucciones escritas dentro de un documento'],
    tipos: ['documentos_obra'], herramientas: ['drive.buscar'],
    respaldo: 'Documentos ficticios de datos/drive-demo/',
    adaptador: { ...adaptadorPorConectar('Drive'), buscar: (ctx, { texto }) => driveBuscar(texto) },
  },
  {
    id: 'asistencia', nombre: 'Asistencia (plataforma de Alertín)', categoria: 'Dotación y asistencia', servicio: 'asistencia',
    variables: ['ALERTIN_PLATAFORMA_URL', 'ALERTIN_ASISTENCIA_TOKEN'], opcionales: ['ALERTIN_ASISTENCIA_RESPALDO', 'ALERTIN_ASISTENCIA_TIMEOUT_MS'],
    scopes: ['leer asistencia de hoy de UNA persona (credencial de la obra)'],
    puede: ['Decir si UNA persona marcó entrada hoy y a qué hora (datos FICTICIOS de la obra demo)', 'Decir cuánta gente hay hoy: conteo por cargo, sin nombres'],
    propone: [],
    nunca: ['Entregar listas, conteos por persona ni rankings', 'Mostrar RUT, teléfono ni sueldo', 'Decir nombre u hora por radio (solo por WhatsApp)', 'Ver otra obra'],
    tipos: ['dotacion_asistencia', 'dotacion_conteo'], herramientas: ['asistencia.consultar', 'asistencia.dotacion'],
    respaldo: 'Asistencia ficticia de datos/asistencia-demo.json (marca simulado), solo con ALERTIN_ASISTENCIA_RESPALDO=demo; nunca ante un 401',
    adaptador: { ...adaptadorPorConectar('Asistencia'), leer: (ctx, { ref }) => asistenciaConsultar(ctx, ref) },
    probar: asistenciaEstado,
  },
  {
    id: 'twilio-whatsapp', nombre: 'WhatsApp (Twilio)', categoria: 'Canal', servicio: 'whatsapp',
    variables: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM'], opcionales: ['URL_PUBLICA', 'WHATSAPP_ACREDITADOS', 'WHATSAPP_DESTINO'],
    scopes: ['Mensajes de WhatsApp (subcuenta propia)'],
    puede: ['Recibir mensajes firmados de números acreditados', 'Responder con texto e imagen del plano'],
    propone: [],
    nunca: ['Escribir a un número no acreditado o ficticio', 'Aceptar un webhook sin firma válida'],
    tipos: ['*'], herramientas: ['whatsapp.enviar'],
    respaldo: 'salida/whatsapp.jsonl y el panel de demo',
    adaptador: adaptadorPorConectar('WhatsApp'),
  },
  {
    id: 'twilio-voz', nombre: 'Llamada (Twilio Voz + ElevenLabs)', categoria: 'Canal', servicio: 'llamada',
    variables: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_VOICE_FROM'], opcionales: ['LLAMADA_DESTINO', 'ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID', 'LLAMADA_MODO', 'ELEVENLABS_AGENT_ID', 'ELEVENLABS_PHONE_NUMBER_ID'],
    scopes: ['Llamadas salientes (subcuenta propia)', 'Texto a voz / agente de voz'],
    puede: ['Llamar al administrador de obra ante una alerta C0'],
    propone: [],
    nunca: ['Transmitir por radio', 'Decir montos o datos personales por teléfono'],
    tipos: ['seguridad'], herramientas: ['llamada.hacer'],
    respaldo: 'salida/llamadas.jsonl con el TwiML',
    adaptador: adaptadorPorConectar('Llamada'),
  },
];

/** Conector por id (real o preparado). */
export function conector(id) {
  return REALES.find((c) => c.id === id) || preparados().find((c) => c.id === id) || null;
}

const publico = (c, extra = {}) => {
  const { adaptador, probar, servicio, ...m } = c;
  return { ...m, interfaz: cumpleInterfaz(adaptador), ...extra };
};

/** Lo que muestra GET /conectores. probar=true consulta la salud de la plataforma BIM (con red). */
export async function listarConectores({ probar = false } = {}) {
  const reales = [];
  for (const c of REALES) {
    const modo = cfg.modo(c.servicio);
    const faltan = c.variables.filter((v) => !hay(v));
    const extra = { estado: 'conectado', modo, faltan, ...(c.id === 'bim' ? { obra: cfg.bimObra } : {}), ...(c.id === 'drive' ? { carpeta: cfg.driveCarpeta ? 'definida' : 'falta' } : {}), ...(c.id === 'asistencia' ? { respaldo_demo: respaldoDemo() ? 'activo' : 'apagado', error: errorConfiguracion()?.motivo || null } : {}) };
    if (probar && c.probar && modo === 'real') extra.prueba = await c.probar();
    reales.push(publico(c, extra));
  }
  return { reales, preparados: preparados().map((c) => publico(c)) };
}

/** Resumen corto para /estado y el panel: { bim:'real', gmail:'simulado', … }. */
export function modosConectores() {
  // Asistencia con 401: el panel lo muestra como error de configuración, no como «real».
  return Object.fromEntries(REALES.map((c) => [c.id, c.id === 'asistencia' && errorConfiguracion() ? 'error: credencial (401)' : cfg.modo(c.servicio)]));
}
