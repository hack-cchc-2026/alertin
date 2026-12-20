// Eventos en vivo para la app y el monitor (docs/arquitectura/CONTRATO-EVENTOS.md, v0 de T0, 20-dic).
// Una sola fuente: cada evento se escribe en el almacén EN EL MOMENTO (un objeto por evento, sin tandas), para que se vea
// aunque lo haya atendido otra instancia de Vercel. La app lee GET /eventos?desde=…&limite=… cada 2 s.
// Sin audio (regla 8), sin montos ni datos personales (reglas 5 y 15); `quien` solo si la identidad la fijó el servidor.
import crypto from 'node:crypto';
import { almacen } from './almacen.mjs';
import { bus, log } from './bitacora.mjs';
import { MONTO } from './montos.mjs';
import { obraDemo, datos } from './datos.mjs';

export const TIPOS = new Set(['tarjeta', 'consulta', 'alerta', 'propuesta', 'borrador', 'whatsapp', 'llamada', 'anotacion', 'aviso_idioma']);
export const CANALES = new Set(['radio', 'whatsapp', 'llamada_entrante', 'llamada_saliente', 'panel', 'terminal']);
const RETENCION_DIAS = Number(process.env.RETENCION_DIAS || 7);
const PREFIJO = 'eventos/';
const TELEFONO = /\+?\d[\d\s•-]{7,}\d/g;
const CORREO = /[\w.+-]+@[\w-]+\.[\w.-]+/g;

/** Texto apto para la app: sin montos, teléfonos ni correos, y corto. */
export function limpio(t, n) {
  if (t == null) return null;
  let s = String(t).replace(/\s+/g, ' ').trim().replace(TELEFONO, '[teléfono]').replace(CORREO, '[correo]');
  if (MONTO.test(s)) return '[contiene montos: solo por WhatsApp]'; // revisión Fable: el reemplazo parcial dejaba cifras a medias
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}

/** Quién, solo con identidad fijada por el servidor (tarjeta o número acreditado). Nunca teléfono ni correo. */
export function quienDe(ctx, modulo = null) {
  if (!ctx || !ctx.cargo || ctx.cargo === 'visitante') return null;
  return { persona_id: ctx.persona_id || null, nombre: String(ctx.nombre || '').split(' ')[0] || null, cargo: ctx.cargo, modulo: modulo || null };
}

// El almacén solo acepta claves en minúsculas: la hora va como 2026-12-20t15-04-05-123z (ordena igual que el ISO).
const marcaDe = (iso) => iso.replace(/[:.]/g, '-').toLowerCase();
const clave = (e) => `${PREFIJO}${e.t.slice(0, 10)}/${marcaDe(e.t)}-${e.id.slice(3)}.json`;

/**
 * Publica un evento. Nunca lanza (un evento perdido no puede tumbar una respuesta). → el evento o null.
 * La escritura en el almacén se espera (≤ 1 consulta de Blob): así el evento existe antes de que la función termine.
 */
export async function publicarEvento(e = {}) {
  try {
    if (!TIPOS.has(e.tipo)) throw new Error(`tipo de evento desconocido: ${e.tipo}`);
    const ev = {
      id: `ev_${crypto.randomBytes(8).toString('hex')}`,
      t: new Date().toISOString(),
      tipo: e.tipo,
      canal: CANALES.has(e.canal) ? e.canal : 'terminal',
      obra: e.obra || obraDemo() || null,
      quien: e.quien || null,
      titulo: limpio(e.titulo || e.tipo, 80),
      detalle: limpio(e.detalle, 280),
      fuente: limpio(e.fuente, 80),
      estado: ['ok', 'pendiente', 'error'].includes(e.estado) ? e.estado : 'ok',
      ...(e.tipo === 'alerta' ? { severidad: ['info', 'aviso', 'critica'].includes(e.severidad) ? e.severidad : 'aviso' } : {}),
      ...(e.adjunto?.url_firmada ? { adjunto: { tipo: e.adjunto.tipo || 'plano', url_firmada: e.adjunto.url_firmada, miniatura: e.adjunto.miniatura || null } } : {}),
      ...(e.tipo === 'borrador' && e.borrador ? { borrador: { para: limpio(e.borrador.para, 60), asunto: limpio(e.borrador.asunto, 120), gmail_url: e.borrador.gmail_url || null, modo: e.borrador.modo || null } } : {}),
      ...(e.tipo === 'propuesta' && e.propuesta ? { propuesta: { codigo: e.propuesta.codigo || null, texto: limpio(e.propuesta.texto, 200), espera: e.propuesta.espera || 'sí de un cargo con permiso' } } : {}),
    };
    if (e.tipo === 'alerta' && e.sin_quien) ev.quien = null; // alerta de canal de radio: no identifica a nadie
    bus.emit('evento', ev);
    await almacen.escribir(clave(ev), ev, { ttlDias: RETENCION_DIAS });
    return ev;
  } catch (err) {
    log('aviso', `Evento no publicado (${err.message})`, { servicio: 'eventos' });
    return null;
  }
}

/** Lee los eventos posteriores a `desde` (por defecto, últimos 10 min), ordenados por t, máx. `limite` (≤ 100). */
export async function listarEventos({ desde, limite = 100 } = {}) {
  const ahora = new Date();
  const d = desde && !Number.isNaN(Date.parse(desde)) ? new Date(desde) : new Date(ahora.getTime() - 10 * 60_000);
  const lim = Math.max(1, Math.min(100, Number(limite) || 100));
  const dias = new Set([d.toISOString().slice(0, 10), ahora.toISOString().slice(0, 10)]);
  const claves = [];
  for (const dia of dias) claves.push(...(await almacen.listar(`${PREFIJO}${dia}/`).catch(() => [])));
  const marca = marcaDe(d.toISOString());
  const nuevas = claves.map((c) => c.clave).filter((k) => k.split('/').pop() > marca).sort().slice(-lim);
  const eventos = (await Promise.all(nuevas.map((k) => almacen.leer(k).catch(() => null)))).filter(Boolean)
    .filter((e) => e.t > d.toISOString()).sort((a, b) => a.t.localeCompare(b.t));
  return { eventos, ahora: ahora.toISOString() };
}

const tituloConsulta = (r) => {
  const d = { denegada: 'denegada', propuesta: 'propuesta', whatsapp: 'al WhatsApp', respondida: 'respondida', conversacion: 'conversación', aclarar: 'pide aclarar' }[r.decision] || r.decision;
  return `${String(r.tipo || 'consulta').replace(/_/g, ' ')} · ${d}`;
};

/** Eventos que deja una respuesta del agente (consulta + lo que hizo). Lo llama cerebro.entrar() para todos los canales. */
// Tipos con C4 (montos) o C5 (datos personales): a la app va que pasó, nunca el contenido (reglas 5 y 15).
const SIN_DETALLE = (tipo) => {
  try { const k = datos().politica.tipos?.[tipo]?.clase; if (k === 'C4' || k === 'C5') return true; } catch {}
  return /asistencia|costo|monto|precio|presupuesto|sueldo|bodega|mensaje_persona/.test(String(tipo || '')); // recado = texto libre: puede traer C5
};

export async function eventosDeRespuesta({ canal, ctx, modulo, texto, r }) {
  const quien = quienDe(ctx, modulo);
  if (SIN_DETALLE(r.tipo)) {
    r = { ...r, voz: '[dato reservado: solo por WhatsApp]', acciones: (r.acciones || []).map((a) => (a?.herramienta === 'whatsapp.enviar' ? { ...a, texto: null, redactar: '[dato reservado]' } : a)) };
  }
  const obra = ctx?.obra_id || null;
  const lista = [{ tipo: 'consulta', canal, obra, quien, titulo: tituloConsulta(r), detalle: r.voz, fuente: r.fuente || null, estado: r.decision === 'error' ? 'error' : 'ok' }];
  if (r.tipo === 'seguridad') lista.push({ tipo: 'alerta', canal, obra, quien, severidad: 'critica', titulo: 'Reporte de seguridad', detalle: texto, fuente: r.fuente || null });
  if (r.decision === 'propuesta' || r.decision === 'por_confirmar') lista.push({ tipo: 'propuesta', canal, obra, quien, estado: 'pendiente', titulo: `Propuesta: ${String(r.tipo || '').replace(/_/g, ' ')}`, propuesta: { codigo: r.propuesta || null, texto: r.voz } });
  if (r.tipo === 'anotacion_plano' && r.decision !== 'denegada') lista.push({ tipo: 'anotacion', canal, obra, quien, estado: 'pendiente', titulo: 'Anotación propuesta en plano', detalle: r.voz, fuente: r.fuente || null });
  for (const a of r.acciones || []) {
    if (!a) continue;
    if (a.asunto) lista.push({ tipo: 'borrador', canal, obra, quien, estado: a.ok === false ? 'error' : 'pendiente', titulo: `Borrador de correo (${a.modo || 'demo'})`, borrador: { para: a.contacto || a.para || null, asunto: a.asunto, gmail_url: a.link || null, modo: a.modo || null } });
    else if (a.herramienta === 'llamada.hacer') lista.push({ tipo: 'llamada', canal: 'llamada_saliente', obra, quien: null, estado: a.ok === false ? 'error' : 'ok', titulo: `Llamada de alerta (${a.voz || a.modo || 'fija'})`, detalle: a.alerta || null });
    else if (a.herramienta === 'whatsapp.enviar') lista.push({ tipo: 'whatsapp', canal, obra, quien, estado: a.ok === false ? 'error' : 'ok', titulo: a.media ? 'WhatsApp con imagen' : 'WhatsApp enviado', detalle: a.redactar || a.texto || null, ...(a.media ? { adjunto: { tipo: 'plano', url_firmada: a.media } } : {}) });
  }
  if (r.traduccion) lista.push({ tipo: 'aviso_idioma', canal, obra, quien, titulo: `Aviso en ${r.traduccion.idioma} a ${r.traduccion.para}`, detalle: r.traduccion.es });
  await Promise.all(lista.map(publicarEvento));
  return lista.length;
}
