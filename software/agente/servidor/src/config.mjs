// Configuración por variables de entorno. Cada servicio es REAL solo si tiene sus variables y no está forzado a
// simulado (SIMULAR=todo o SIMULAR=whatsapp,llamada,...). Sin variables, todo corre SIMULADO y la demo funciona igual.
import path from 'node:path';
import { cargarEnv } from '../../whatsapp/twilio.mjs';

const AQUI = path.resolve(import.meta.dirname, '..');
// Las pruebas (node --test) nunca leen llaves reales: corren sin red y en modo simulado.
if (!process.env.NODE_TEST_CONTEXT) {
  cargarEnv(path.join(AQUI, '.env.local'));               // llaves del servidor (nunca se sube)
  cargarEnv(path.join(AQUI, '..', 'whatsapp', '.env'));   // kit de WhatsApp ya configurado, si existe
}

/** ID exacto del modelo, en una sola constante (CLAUDE.md). Precio USD por millón de tokens (entrada, salida). */
export const MODELO_CLAUDE = 'claude-sonnet-5-5';
export const PRECIO_MTOK = { entrada: 2.0, salida: 10.0 };
export const TIMEOUT_MODELO_MS = 4000;
/** Medios por WhatsApp (siempre por la vía tardía, con acuse inmediato): visión/documento y transcripción. */
export const TIMEOUT_MEDIOS_MS = 25_000;
export const TIMEOUT_STT_MS = 20_000;
/**
 * Conversación libre por WhatsApp (cuando ninguna herramienta calza) y motor de herramientas sin llave de Anthropic.
 * Van por OpenRouter con la misma llave que ya usaba el bot de WhatsApp (1 llave por bot). IDs exactos aquí y solo aquí.
 */
export const MODELO_LIBRE = 'anthropic/claude-haiku-5.5';
export const MODELO_LIBRE_RESPALDO = 'anthropic/claude-sonnet-5.5';
/** Si hay ANTHROPIC_API_KEY, la conversación libre va directo con el mismo modelo del motor (MODELO_CLAUDE). */
export const TIMEOUT_LIBRE_MS = 20_000;
/** ¿Corre en Vercel? Ahí el disco es solo /tmp y el estado va al almacén (Vercel Blob). */
export const EN_NUBE = Boolean(process.env.VERCEL);

const env = (k) => (process.env[k] || '').trim();
const forzado = (s) => { const v = env('SIMULAR').toLowerCase(); return v === 'todo' || v.split(',').map((x) => x.trim()).includes(s); };
const tiene = (...ks) => ks.every((k) => env(k));

/** Cliente OAuth de Google: GOOGLE_* (nuevo, un refresh token con gmail.compose + drive.readonly) o GMAIL_* (antiguo). */
export function credGoogle() {
  const id = env('GOOGLE_CLIENT_ID') || env('GMAIL_CLIENT_ID');
  const secreto = env('GOOGLE_CLIENT_SECRET') || env('GMAIL_CLIENT_SECRET');
  const refresh = env('GOOGLE_REFRESH_TOKEN') || env('GMAIL_REFRESH_TOKEN');
  return id && secreto && refresh ? { id, secreto, refresh } : null;
}

export const cfg = {
  get puerto() { return Number(env('PORT') || 8790); },
  get motor() { return env('MOTOR') === 'claude' ? 'claude' : 'reglas'; },
  /**
   * Base pública EXACTA que usa Twilio (firma y descargas). URL_PUBLICA si está; en Vercel, si falta, la del propio
   * despliegue (producción: el dominio de producción del proyecto; preview: la URL del despliegue). Nunca sale de la petición.
   */
  get urlPublica() {
    const u = env('URL_PUBLICA');
    if (u) return u.replace(/\/+$/, '');
    // Producción exige URL_PUBLICA (el dominio que está en Twilio): si el dominio del proyecto cambia, la firma no se rompe
    // en silencio. Un preview usa su propia URL de despliegue.
    if (!EN_NUBE || env('VERCEL_ENV') === 'production') return '';
    return env('VERCEL_URL') ? `https://${env('VERCEL_URL')}` : '';
  },
  get dirSalida() { return env('SALIDA_DIR') || (EN_NUBE ? '/tmp/alertin-salida' : path.join(AQUI, 'salida')); },
  get tokenDemo() { return env('DEMO_TOKEN'); },
  /** Días que se guarda la memoria (conversación y lo aprendido) y la bitácora en el almacén. Ley 21.719: minimización. */
  get retencionDias() { return Math.min(Math.max(Number(env('RETENCION_DIAS')) || 30, 1), 365); },
  get whatsappDestino() { return env('WHATSAPP_DESTINO'); },
  get llamadaDestino() { return env('LLAMADA_DESTINO'); },
  get correoDestino() { return env('CORREO_DESTINO'); },
  get elevenVoz() { return env('ELEVENLABS_VOICE_ID'); },
  get elevenModelo() { return env('ELEVENLABS_MODEL') || 'eleven_multilingual_v2'; },
  /** Plataforma BIM de la obra: base de la API de integración (sin barra final), obra y timeout. */
  get bimBase() { return env('BIM_API_BASE').replace(/\/+$/, ''); },
  get bimObra() { return env('BIM_OBRA') || 'cchc'; },
  get bimTimeoutMs() { return Math.min(Math.max(Number(env('BIM_TIMEOUT_MS')) || 3500, 500), 8000); },
  get driveCarpeta() { return env('DRIVE_CARPETA_ID'); },
  /** Plataforma de Alertín (asistencia ficticia de la obra demo): base sin barra final y timeout corto (≤ 3 s). */
  get plataformaUrl() { return env('ALERTIN_PLATAFORMA_URL').replace(/\/+$/, ''); },
  get asistenciaTimeoutMs() { return Math.min(Math.max(Number(env('ALERTIN_ASISTENCIA_TIMEOUT_MS')) || 2500, 500), 3000); },
  /** Modelo de Speech-to-Text de ElevenLabs (Scribe). */
  get sttModelo() { return env('ELEVENLABS_STT_MODEL') || 'scribe_v2'; },
  /** real | simulado por servicio */
  modo(servicio) {
    if (forzado(servicio)) return 'simulado';
    const req = {
      claude: ['ANTHROPIC_API_KEY'],
      whatsapp: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM'],
      llamada: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_VOICE_FROM'],
      voz: ['ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID'],
      bim: ['BIM_API_BASE', 'BIM_ALERTIN_TOKEN'],
      correo: [],
      drive: ['DRIVE_CARPETA_ID'],
      asistencia: ['ALERTIN_PLATAFORMA_URL', 'ALERTIN_ASISTENCIA_TOKEN'],
      stt: ['ELEVENLABS_API_KEY'],
      vision: [], // Anthropic directo o, si no hay, Claude por OpenRouter (20-dic)
      libre: [],
      voz_conversacional: ['TWILIO_PARENT_SID', 'TWILIO_VOZ_KEY_SID', 'TWILIO_VOZ_KEY_SECRET', 'VOZ_SECRETO', 'TWILIO_VOICE_FROM', 'ELEVENLABS_API_KEY', 'ELEVENLABS_AGENT_ID'],
    }[servicio];
    if (!req || !tiene(...req)) return 'simulado';
    if ((servicio === 'libre' || servicio === 'vision') && !tiene('OPENROUTER_API_KEY') && !tiene('ANTHROPIC_API_KEY')) return 'simulado';
    if (servicio === 'voz_conversacional' && env('VOZ_SECRETO').length < 24) return 'simulado';
    if ((servicio === 'correo' || servicio === 'drive') && !credGoogle()) return 'simulado';
    if (servicio === 'bim' && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(this.bimBase)) return 'simulado'; // solo https (o local)
    if (servicio === 'asistencia' && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(this.plataformaUrl)) return 'simulado'; // ídem
    return 'real';
  },
  estado() {
    return {
      motor: this.motor, modelo: MODELO_CLAUDE, claude: this.modo('claude'),
      whatsapp: this.modo('whatsapp'), llamada: this.modo('llamada'), voz: this.modo('voz'), correo: this.modo('correo'),
      bim: this.modo('bim'), drive: this.modo('drive'), asistencia: this.modo('asistencia'),
      stt: this.modo('stt'), vision: this.modo('vision'),
      libre: this.modo('libre'), modelo_libre: env('ANTHROPIC_API_KEY') ? MODELO_CLAUDE : MODELO_LIBRE,
      voz_conversacional: this.modo('voz_conversacional'),
      almacen: env('BLOB_READ_WRITE_TOKEN') || (EN_NUBE && env('BLOB_STORE_ID')) ? 'nube (Vercel Blob privado)' : 'local (archivos)',
      entorno: EN_NUBE ? `vercel ${env('VERCEL_ENV') || ''} ${env('VERCEL_REGION') || ''}`.trim() : 'local',
      url_publica: this.urlPublica ? (env('URL_PUBLICA') ? 'definida' : 'la del despliegue (preview)') : 'falta (Twilio recibirá 403)', sal_almacen: EN_NUBE && (process.env.ALMACEN_SAL || '').trim().length < 32 ? 'falta' : 'ok', planos: 'real (solo lectura, datos ficticios)',
    };
  },
};

/** Teléfono ficticio del repo (+56 9 5555 xxxx): nunca se marca ni se le escribe de verdad. */
export const esTelefonoFicticio = (t) => /^\+?569?5555\d{4}$/.test(String(t || '').replace(/\s/g, ''));
