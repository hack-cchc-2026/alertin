// Propuestas de correo que nacen de una alerta grave (escena «llamada → correo»).
// Flujo: alerta (canal o módulo) → llamada al administrador → Alertín PROPONE un correo al contacto responsable del
// directorio de la obra (según canal, lugar o motivo). Queda PENDIENTE (regla 7) hasta que un cargo con permiso de
// correo_contacto lo confirma («confirma ab12», por WhatsApp, por el módulo o desde el panel). Confirmado, queda como
// BORRADOR en Gmail o en el PC: nunca se envía (regla 6). Sin nombres de quien habló por radio (el canal no sabe quién es).
import crypto from 'node:crypto';
import { datos } from './datos.mjs';
import { normalizar } from './clasificar.mjs';
import { decidir } from './pasarela.mjs';
import { cfg } from './config.mjs';
import { log, guardarJsonl } from './bitacora.mjs';
import { almacen } from './almacen.mjs';
import { borradorRedactado } from './herramientas/correo.mjs';
import { registrarIntento } from './intentos.mjs';

export const OBRA_DIRECTORIO = 'CCHC'; // el directorio ficticio es de una obra (regla 3)
const VIGENCIA_MS = 24 * 60 * 60 * 1000;
const clave = (obra) => `correo-alerta/${String(obra).toLowerCase().replace(/[^a-z0-9_-]/g, '')}.json`; // el almacén solo acepta minúsculas
const limpio = (s, n = 200) => String(s || '').replace(/[\r\n]+/g, ' ').slice(0, n);

// En memoria además del almacén: si el almacén falla, la propuesta de esta instancia no se pierde (regla 13).
const cache = new Map();
async function leer(obra) {
  try {
    const m = await almacen.leer(clave(obra));
    if (m?.propuestas) { cache.set(obra, m); return m; }
  } catch { /* sigue con la caché */ }
  return cache.get(obra) || { propuestas: [] };
}
async function escribir(obra, m) {
  const corte = Date.now() - VIGENCIA_MS;
  m.propuestas = m.propuestas.filter((p) => Date.parse(p.creada) >= corte).slice(-50);
  cache.set(obra, m);
  await almacen.escribir(clave(obra), m, { ttlDias: 2 }).catch((e) => log('aviso', `Propuestas: el almacén no respondió (${e.message}); quedan en memoria`, { servicio: 'correo' }));
}

/** Contacto responsable de una alerta: canal > lugar > motivo. → contacto del directorio o null. */
export function contactoParaAlerta({ canal = null, lugar = null, motivos = [] } = {}, d = datos()) {
  const contactos = d.directorio?.contactos || [];
  const l = ` ${normalizar(lugar)} `;
  const conA = contactos.filter((c) => c.alertas);
  return conA.find((c) => canal && c.alertas.canales?.includes(canal))
    || conA.find((c) => lugar && c.alertas.lugares?.some((x) => l.includes(` ${normalizar(x)} `)))
    || conA.find((c) => motivos.some((m) => c.alertas.motivos?.includes(m)))
    || null;
}

/** Asunto y cuerpo del correo de una alerta. Sin nombres de trabajadores, sin montos. */
export function redactarAlerta({ obraNombre, etiquetas = [], lugar = null, canalNombre = null, horaDicha = '' }, contacto) {
  const que = etiquetas.length ? etiquetas.join(' y ') : 'situación de riesgo';
  const donde = lugar ? ` en ${lugar}` : '';
  const asunto = limpio(`Alerta de seguridad${donde} · ${obraNombre}`);
  const cuerpo = [
    `Estimado/a ${contacto.llamar}:`,
    '',
    `Le informamos desde ${obraNombre} que hoy${horaDicha ? ` a las ${horaDicha}` : ''} se detectó una alerta de seguridad${donde}: ${que}.`,
    canalNombre ? `La alerta salió del ${canalNombre}. El administrador de obra ya fue avisado por teléfono.` : 'El administrador de obra ya fue avisado por teléfono.',
    '',
    'Le pedimos reforzar con su cuadrilla las instrucciones de seguridad de la obra para esa zona y confirmarnos por este medio las medidas que tomará.',
    '',
    'Saludos cordiales,',
    '{{FIRMA}}',
    '',
    '—',
    'Borrador preparado por Alertín con datos FICTICIOS del Hack 2026 CChC. Lo confirmó y lo envía una persona.',
  ].join('\r\n');
  return { asunto, cuerpo };
}

/**
 * Después de la llamada de alerta: deja la propuesta de correo. → { ok, propuesta } | { ok:false, motivo }.
 * No envía ni crea el borrador todavía: eso pasa al confirmar.
 */
export async function proponerCorreoAlerta({ obraId, obraNombre, etiquetas = [], motivos = [], lugar = null, canal = null, canalNombre = null, horaDicha = '' }) {
  if (obraId !== OBRA_DIRECTORIO) return { ok: false, motivo: 'obra_sin_directorio' };
  const contacto = contactoParaAlerta({ canal, lugar, motivos });
  if (!contacto) { log('info', 'Alerta sin contacto responsable en el directorio: no se propone correo', { servicio: 'correo' }); return { ok: false, motivo: 'sin_contacto' }; }
  const { asunto, cuerpo } = redactarAlerta({ obraNombre, etiquetas, lugar, canalNombre, horaDicha }, contacto);
  const p = {
    id: crypto.randomBytes(4).toString('hex'), tipo: 'correo_alerta', estado: 'pendiente', creada: new Date().toISOString(),
    contacto_id: contacto.id, contacto: contacto.nombre, llamar: contacto.llamar, contacto_rol: contacto.rol, empresa: contacto.empresa,
    para: cfg.correoDestino || contacto.correo, asunto, cuerpo, origen: { canal, lugar, motivos },
  };
  const m = await leer(obraId);
  m.propuestas.push(p);
  await escribir(obraId, m);
  guardarJsonl('correo-alerta.jsonl', { evento: 'propuesta', obra: obraId, id: p.id, tipo: p.tipo, contacto: contacto.id, asunto, canal });
  log('accion', `Propuesta de correo ${p.id.slice(0, 4)} para ${contacto.llamar} (${contacto.rol}): «${asunto}». Espera confirmación.`, { servicio: 'correo' });
  return { ok: true, propuesta: p };
}

/** Texto para avisar al administrador por WhatsApp después de la llamada. */
export const avisoPropuesta = (p) => `Alertín · Después de la alerta preparé un correo para ${p.contacto}, ${p.contacto_rol} (${p.empresa}).\nAsunto: «${p.asunto}»\nNo se ha enviado. Para dejarlo en borradores responde «confirma ${p.id.slice(0, 4)}». Lo envía una persona.`;

export async function propuestasPendientes(obra) {
  return (await leer(obra)).propuestas.filter((p) => p.estado === 'pendiente').reverse();
}

export async function buscarPropuesta(obra, idCorto) {
  const id = String(idCorto || '').toLowerCase();
  if (id.length < 4) return null;
  return (await leer(obra)).propuestas.find((p) => p.id.startsWith(id)) || null;
}

/**
 * Confirma una propuesta: solo un cargo con permiso de correo_contacto (pasarela). → { ok, decision, voz, texto, borrador? }
 * El borrador lo firma quien confirma (cargo, nunca el nombre de quien habló por radio).
 */
export async function confirmarPropuesta(ctx, idCorto, canal = 'whatsapp') {
  const p = await buscarPropuesta(ctx?.obra_id, idCorto);
  if (!p) return { ok: false, decision: 'no_existe' };
  const d = decidir(ctx, 'correo_contacto', canal);
  const registro = (decision, extra = {}) => guardarJsonl('correo-alerta.jsonl', { evento: 'confirmacion', obra: ctx.obra_id, id: p.id, cargo: ctx.cargo, decision, canal, ...extra });
  if (d.decision === 'denegada') {
    registro('denegada', { regla: d.regla });
    registrarIntento({ tipo: 'confirmacion_sin_permiso', cargo: ctx.cargo, obra: ctx.obra_id, canal, pedido: 'correo_alerta', regla: d.regla });
    return { ok: false, decision: 'denegada', voz: 'Ese correo lo confirma el jefe de terreno o el administrador.', texto: `El correo para ${p.llamar} lo confirma el jefe de terreno, el administrador de obra, oficina técnica o prevención. Tu cargo no puede.` };
  }
  if (p.estado !== 'pendiente') return { ok: true, decision: 'ya_confirmada', voz: 'Ese correo ya estaba en borradores.', texto: `El correo para ${p.llamar} ya quedó en borradores (confirmado por ${p.confirmado_por}).` };
  const cuerpo = p.cuerpo.replace('{{FIRMA}}', `${ctx.cargo_nombre} · ${ctx.obra_nombre}`);
  const b = await borradorRedactado(ctx, { para: p.para, asunto: p.asunto, cuerpo, base: { contacto: p.contacto, llamar: p.llamar, contacto_rol: p.contacto_rol, empresa: p.empresa, motivo: 'alerta de seguridad', propuesta: p.id } });
  const m = await leer(ctx.obra_id);
  const q = m.propuestas.find((x) => x.id === p.id);
  if (q) Object.assign(q, { estado: 'borrador', confirmado_por: ctx.cargo_nombre, confirmado_cargo: ctx.cargo, confirmado_en: new Date().toISOString(), modo: b.modo });
  await escribir(ctx.obra_id, m);
  registro('borrador', { modo: b.modo });
  const donde = b.modo === 'real' ? 'en Gmail' : b.modo === 'respaldo' ? 'en el PC (Gmail no respondió)' : 'de demo (simulado)';
  return { ok: true, decision: 'confirmada', borrador: b, voz: `Correo para ${p.llamar} en borradores. Lo envía una persona.`, texto: `Confirmado por ${ctx.cargo_nombre}. Borrador ${donde} para ${p.contacto}, ${p.contacto_rol}.\nAsunto: «${p.asunto}»\nAlertín no envía correos: revísalo y envíalo tú.` };
}

export function _vaciarCorreosAlerta() { cache.clear(); }

/** «↺ Reiniciar» de la demo: vacía la caché de propuestas de alerta (el almacén lo borra reiniciarDemo). */
export function _reiniciarPropuestasAlerta() { cache.clear(); }
