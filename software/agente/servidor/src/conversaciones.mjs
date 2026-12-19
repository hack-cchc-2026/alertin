// Conversaciones de la obra como chat, para el Monitor de la plataforma (GET /firmware/api/conversaciones, MONITOR_TOKEN).
// Cada turno queda como dos mensajes: lo que dijo la persona (radio, WhatsApp o canal) y lo que respondió o hizo Alertín.
// Nunca guarda teléfonos, correos, UIDs de tarjeta ni audio: solo nombre, cargo, módulo, texto corto y el tipo de acción.
// Se guarda como la bitácora (chat.jsonl en el PC, tanda al almacén en la nube) + un anillo en memoria para lo inmediato.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { cfg } from './config.mjs';
import { guardarJsonl, registrosRecientes } from './bitacora.mjs';
import { tipoAlmacen, leerSeguro } from './almacen.mjs';

export const CANALES = ['radio', 'whatsapp', 'canal', 'llamada', 'correo'];
export const MAX_CHAT = 100;
const MAX_TEXTO = 400;
const ID_MODULO = /^[A-Z0-9-]{1,16}$/;
const anillo = [];

const corto = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, n) : null);
// Defensa extra: si un texto trae algo con forma de teléfono o correo, se tapa antes de guardarlo.
const tapar = (s) => s && s.replace(/\+?\d[\d\s-]{7,}\d/g, '[número]').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[correo]');

/** Acciones del agente (r.acciones) → la primera acción visible: { tipo, estado } o null. */
export function accionDe(acciones = []) {
  for (const a of acciones || []) {
    if (!a || typeof a !== 'object') continue;
    const estado = a.ok === false ? 'fallida' : a.modo === 'simulado' || a.modo === 'tardio_simulado' ? 'simulada' : 'hecha';
    if (a.herramienta === 'whatsapp.enviar') return { tipo: a.archivoPlano || a.media ? 'plano' : 'whatsapp', estado };
    if (a.herramienta === 'llamada.hacer') return { tipo: 'llamada', estado };
    if (a.herramienta === 'correo.borrador' || a.herramienta === 'correo.contacto') return { tipo: 'correo', estado: 'borrador' };
    if (a.herramienta === 'bim.anotar') return { tipo: 'plano', estado };
  }
  return null;
}

/** Normaliza un mensaje; null si no calza. Exportada para pruebas. */
export function limpiarMensaje(m = {}) {
  const canal = CANALES.includes(m.canal) ? m.canal : null;
  const lado = m.lado === 'alertin' ? 'alertin' : m.lado === 'persona' ? 'persona' : null;
  const texto = tapar(corto(m.texto, MAX_TEXTO));
  if (!canal || !lado || !texto) return null;
  const modulo = typeof m.modulo === 'string' && ID_MODULO.test(m.modulo) ? m.modulo : null;
  const quien = lado === 'alertin' ? { nombre: 'Alertín', cargo: 'Agente' } : { nombre: corto(m.quien?.nombre, 60) || 'Sin nombre', cargo: corto(m.quien?.cargo, 60) || '' };
  const tipos = ['whatsapp', 'llamada', 'correo', 'plano'];
  const accion = m.accion && tipos.includes(m.accion.tipo) ? { tipo: m.accion.tipo, estado: corto(m.accion.estado, 20) || 'hecha' } : undefined;
  const t = typeof m.t === 'string' && !Number.isNaN(Date.parse(m.t)) ? new Date(m.t).toISOString() : new Date().toISOString();
  const id = typeof m.id === 'string' && /^[a-z0-9-]{6,40}$/.test(m.id) ? m.id : `m-${crypto.randomBytes(6).toString('hex')}`;
  return { id, t, modulo, canal, quien, lado, texto, ...(accion ? { accion } : {}) };
}

/** Registra un turno: persona y, si hay, la respuesta de Alertín. Nunca lanza (no puede tumbar una respuesta). */
export function registrarTurno({ canal, modulo = null, quien, pregunta, respuesta, acciones = [] }) {
  try {
    const t = new Date();
    const out = [];
    const p = limpiarMensaje({ t: t.toISOString(), canal, modulo, quien, lado: 'persona', texto: pregunta });
    if (p) out.push(p);
    const accion = accionDe(acciones);
    const a = limpiarMensaje({ t: new Date(t.getTime() + 1).toISOString(), canal, modulo, lado: 'alertin', texto: respuesta, accion });
    if (a) out.push(a);
    for (const m of out) {
      anillo.push(m); if (anillo.length > 300) anillo.shift();
      guardarJsonl('chat.jsonl', m);
    }
    return out;
  } catch { return []; }
}

function leerLocal() {
  const f = path.join(cfg.dirSalida, 'chat.jsonl');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).slice(-1000).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

/** Últimos mensajes (más viejo primero), filtrados por módulo y desde una fecha; después del último «Reiniciar datos». */
export async function conversaciones({ modulo = null, desde = null, n = MAX_CHAT } = {}) {
  const guardados = tipoAlmacen() === 'nube'
    ? (await registrosRecientes(1000).catch(() => [])).filter((r) => r.archivo === 'chat')
    : leerLocal();
  const porId = new Map();
  for (const r of [...guardados, ...anillo]) { const m = limpiarMensaje(r); if (m && !porId.has(m.id)) porId.set(m.id, m); }
  const corte = (await leerSeguro('demo/corte.json'))?.t || null;
  const mod = typeof modulo === 'string' && ID_MODULO.test(modulo.toUpperCase()) ? modulo.toUpperCase() : null;
  const desdeMs = desde == null || desde === '' ? null : Number.isFinite(Number(desde)) ? Number(desde) : Date.parse(desde);
  return [...porId.values()]
    .filter((m) => (!corte || m.t > corte) && (!mod || m.modulo === mod) && (desdeMs == null || Number.isNaN(desdeMs) || Date.parse(m.t) > desdeMs))
    .sort((a, b) => a.t.localeCompare(b.t) || (a.lado === 'persona' ? -1 : 1))
    .slice(-Math.min(Math.max(1, n | 0), MAX_CHAT));
}

export const _olvidarChat = () => { anillo.length = 0; };
