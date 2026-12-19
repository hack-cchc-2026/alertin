// Configuración por variables de entorno. Cada servicio es REAL solo si tiene sus variables y no está forzado a
// simulado (SIMULAR=todo o SIMULAR=whatsapp,llamada,...). Sin variables, todo corre SIMULADO y la demo funciona igual.
import path from 'node:path';
import { cargarEnv } from '../../whatsapp/twilio.mjs';

const AQUI = path.resolve(import.meta.dirname, '..');
cargarEnv(path.join(AQUI, '.env.local'));               // llaves del servidor (nunca se sube)
cargarEnv(path.join(AQUI, '..', 'whatsapp', '.env'));   // kit de WhatsApp ya configurado, si existe

/** ID exacto del modelo, en una sola constante (CLAUDE.md). Precio USD por millón de tokens (entrada, salida). */
export const MODELO_CLAUDE = 'claude-sonnet-5-5';
export const PRECIO_MTOK = { entrada: 2.0, salida: 10.0 };
export const TIMEOUT_MODELO_MS = 4000;
/** Medios por WhatsApp (siempre por la vía tardía, con acuse inmediato): visión/documento y transcripción. */
export const TIMEOUT_MEDIOS_MS = 25_000;
export const TIMEOUT_STT_MS = 20_000;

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
  get urlPublica() { return env('URL_PUBLICA').replace(/\/+$/, ''); },
  get dirSalida() { return env('SALIDA_DIR') || path.join(AQUI, 'salida'); },
  get tokenDemo() { return env('DEMO_TOKEN'); },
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
      stt: ['ELEVENLABS_API_KEY'],
      vision: ['ANTHROPIC_API_KEY'],
    }[servicio];
    if (!req || !tiene(...req)) return 'simulado';
    if ((servicio === 'correo' || servicio === 'drive') && !credGoogle()) return 'simulado';
    if (servicio === 'bim' && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(this.bimBase)) return 'simulado'; // solo https (o local)
    return 'real';
  },
  estado() {
    return {
      motor: this.motor, modelo: MODELO_CLAUDE, claude: this.modo('claude'),
      whatsapp: this.modo('whatsapp'), llamada: this.modo('llamada'), voz: this.modo('voz'), correo: this.modo('correo'),
      bim: this.modo('bim'), drive: this.modo('drive'),
      stt: this.modo('stt'), vision: this.modo('vision'),
      url_publica: this.urlPublica ? 'definida' : 'falta', planos: 'real (solo lectura, datos ficticios)',
    };
  },
};

/** Teléfono ficticio del repo (+56 9 5555 xxxx): nunca se marca ni se le escribe de verdad. */
export const esTelefonoFicticio = (t) => /^\+?569?5555\d{4}$/.test(String(t || '').replace(/\s/g, ''));
