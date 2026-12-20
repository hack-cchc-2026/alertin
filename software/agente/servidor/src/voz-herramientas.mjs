// Llamada entrante con herramientas (20-dic): alguien llama al número de la obra y el agente de voz consulta y actúa.
//
//   1. /voz/entrante (voz.mjs) resuelve el número que llama (caller ID) con la pasarela → cargo y obra (regla 3: lo fija
//      el servidor, nunca el modelo ni lo que diga quien llama) y firma una SESIÓN corta (HMAC) que va al agente de voz
//      como variable dinámica. El modelo no puede fabricar ni cambiar esa sesión.
//   2. El agente de voz llama a POST /voz/herramienta con { sesion, pedido } (o { sesion, confirmar: true }).
//      El servidor valida la sesión, rearma el contexto desde el teléfono firmado y llama a responder() — el MISMO agente
//      del módulo y del WhatsApp: pasarela, planos, avance, incidencias, asistencia, dotación, documentos, parte del día.
//   3. Lo que cambia algo (anotar en un plano, dejar un borrador, avisarle a alguien) nunca se ejecuta en el primer
//      llamado: queda PENDIENTE en el servidor y se ejecuta solo con un segundo llamado { confirmar: true } después del
//      «sí» de quien llama (regla 7). Lo que se confirma es lo guardado, no un texto nuevo del modelo.
//   4. Número no acreditado: solo seguridad (C0) e información general, y se le dice.
//
// Canal: 'radio' (voz): montos (C4) y datos personales (C5) van al WhatsApp, respuesta de ≤ 15 palabras (vozSegura).
// Registro: bitácora y llamadas.jsonl con cargo, número enmascarado, qué pidió (sin datos personales), qué hizo y
// segundos desde que empezó la llamada. Nunca audio.
import { pedidoEnvio } from './herramientas/enviar-plano.mjs';
import { pedidoMensaje, hayPendiente as hayPendienteMensaje } from './herramientas/mensaje-persona.mjs';
import crypto from 'node:crypto';
import { traducir } from './herramientas/traduccion.mjs';
import { log, guardarJsonl } from './bitacora.mjs';
import { almacen, claveSegura } from './almacen.mjs';
import { resolverTelefono, acreditadosEnv } from './pasarela.mjs';
import { COMANDO_APROBAR_VOZ } from './propuestas.mjs';
import { clasificarIntencion } from './clasificar.mjs';
import { sinDatosPersonales } from './conocimiento/texto.mjs';
import { obraDemo } from './datos.mjs';

export const VIGENCIA_SESION_MS = 15 * 60 * 1000; // una llamada de obra no dura más; acota el uso de un token filtrado
export const MAX_PEDIDOS_SESION = 120; // con el Custom LLM cada turno de la llamada cuenta (saludos incluidos)
export const PLAZO_RESPUESTA_MS = 6000; // la herramienta de ElevenLabs corta a los 8 s: nunca silencio (regla 13)
const VIGENCIA_PENDIENTE_MS = 3 * 60 * 1000;
const MAX_PEDIDO = 400;
const env = (k) => (process.env[k] || '').trim();
const soloDigitos = (t) => String(t || '').replace(/^whatsapp:/i, '').replace(/[^0-9]/g, '');
export const enmascarar = (t) => `+${soloDigitos(t)}`.replace(/\d(?=\d{4})/g, '•');
const b64 = (b) => Buffer.from(b).toString('base64url');

/** Llave de las sesiones: VOZ_SESION_SECRETO si existe; si no, derivada de VOZ_SECRETO (no hace falta otra variable). */
function llave() {
  const propia = env('VOZ_SESION_SECRETO');
  if (propia.length >= 24) return propia;
  const base = env('VOZ_SECRETO');
  if (base.length < 24) return null; // sin secreto no hay sesiones (fail-closed)
  return crypto.createHmac('sha256', base).update('alertin/voz/sesion/v1').digest();
}
const firmar = (cuerpo, k) => b64(crypto.createHmac('sha256', k).update(cuerpo).digest().subarray(0, 18));

/** Sesión de una llamada: teléfono que llama (caller ID de Twilio), inicio, vencimiento y un id aleatorio. */
export function firmarSesion(tel, ahora = Date.now(), { saliente = false } = {}) {
  const k = llave();
  if (!k) return null;
  const cuerpo = b64(JSON.stringify({ t: soloDigitos(tel), i: ahora, e: ahora + VIGENCIA_SESION_MS, n: crypto.randomBytes(6).toString('hex'), ...(saliente ? { d: 's' } : {}) }));
  return `v1.${cuerpo}.${firmar(cuerpo, k)}`;
}

/** → { tel, inicio, id } o null (mal firmada, vencida o sin secreto). Comparación en tiempo constante. */
export function verificarSesion(s, ahora = Date.now()) {
  const k = llave();
  const m = /^v1\.([A-Za-z0-9_-]{20,400})\.([A-Za-z0-9_-]{24})$/.exec(String(s || '').trim());
  if (!k || !m) return null;
  const esperada = Buffer.from(firmar(m[1], k)), dada = Buffer.from(m[2]);
  if (esperada.length !== dada.length || !crypto.timingSafeEqual(esperada, dada)) return null;
  let p;
  try { p = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')); } catch { return null; }
  if (!p || typeof p.e !== 'number' || p.e < ahora || !/^\d{8,15}$/.test(String(p.t)) || !/^[0-9a-f]{12}$/.test(String(p.n))) return null;
  return { tel: String(p.t), inicio: p.i, id: p.n, saliente: p.d === 's' };
}

/**
 * Contexto de quien llama, fijado por el servidor (regla 3). Acreditado: el mismo de su WhatsApp, entrando por teléfono.
 * No acreditado: visitante sin cargo en la política (la pasarela solo le deja pasar C0) y sin teléfono de envío.
 */
export function contextoLlamada(tel) {
  // Solo WHATSAPP_ACREDITADOS (auditoría #65): el caller ID se suplanta fácil y los teléfonos ficticios del repo son
  // públicos, así que por voz NO vale el respaldo de personas.json que sí usa el WhatsApp.
  const acreditado = acreditadosEnv().has(soloDigitos(tel));
  const q = acreditado ? resolverTelefono(`+${soloDigitos(tel)}`) : { ok: false, motivo: 'no_acreditado' };
  if (q.ok) return { acreditado: true, ctx: Object.freeze({ ...q.ctx, entra_por: 'telefono' }) };
  return {
    acreditado: false,
    motivo: q.motivo,
    ctx: Object.freeze({ uid: null, persona_id: null, nombre: 'Visitante', telefono: null, cargo: 'visitante', cargo_nombre: 'Número no acreditado', obra_id: obraDemo() || 'A', obra_nombre: 'la obra', version_politica: null, entra_por: 'telefono' }),
  };
}

/** Variables dinámicas para el agente de voz. Solo lo necesario: cargo, obra y nombre de pila (nunca correo ni RUT). */
export function variablesLlamada(tel) {
  const q = contextoLlamada(tel);
  const sesion = firmarSesion(tel);
  return {
    acreditado: q.acreditado,
    ctx: q.ctx,
    variables: {
      tipo_llamada: 'entrante', alerta: 'ninguna', canal: 'ninguno', hora_alerta: 'sin hora',
      acreditado: q.acreditado ? 'si' : 'no',
      cargo: q.acreditado ? q.ctx.cargo : 'no_acreditado',
      cargo_nombre: q.ctx.cargo_nombre,
      obra: q.acreditado ? q.ctx.obra_nombre : 'sin obra',
      nombre_pila: q.acreditado ? String(q.ctx.nombre || '').split(' ')[0] : 'sin nombre',
      sesion: sesion || 'sin_sesion',
    },
  };
}

// Lo que cambia algo queda pendiente hasta el «sí» (regla 7). Leer y mandarse un plano a uno mismo no cambia nada.
const TIPOS_CON_CONFIRMACION = new Set(['anotacion_plano', 'borrador_anotaciones', 'correo_contacto', 'aviso_proveedor', 'traduccion']);
const VERBO_CAMBIO = /\b(m[aá]nd(a|á)le a|env[ií]ale a|anot[ae]|an[oó]tal[oa]|marc[ae]|m[aá]rcal[oa]|nube|borrador|correo|mail|av[ií]sal[ea]|avisa (a|al)|dile (a|al)|tradu[cz])/i;
export function necesitaConfirmacion(pedido) {
  const t = clasificarIntencion(pedido)?.tipo;
  if (t === 'seguridad') return false; // un riesgo nunca espera
  return TIPOS_CON_CONFIRMACION.has(t) || VERBO_CAMBIO.test(pedido) || Boolean(pedidoEnvio(pedido)) || Boolean(pedidoMensaje(pedido)); // revisión Fable: todo envío a otra persona pide «sí»
}

// Una línea cuando una regla recorta lo que se pidió (pedido de Rodrigo, 20-dic).
const REGLAS_EN_UNA_LINEA = {
  C4_sin_voz: 'Los montos no van por voz: van a tu WhatsApp.',
  C5_sin_voz: 'Los datos personales no van por voz: van a tu WhatsApp.',
  denegacion_por_defecto: 'Tu cargo no tiene acceso a ese dato.',
  cargo_lo_fija_la_tarjeta: 'El cargo lo fija tu número acreditado, no lo que se dice en la llamada.',
  no_acreditado: 'Tu número no está acreditado: solo seguridad e información general.',
  confirmacion: 'Alertín propone; nada cambia sin tu «sí».',
  correo_borrador: 'Alertín no envía correos: deja un borrador que envía una persona.',
  largo_whatsapp: 'Por teléfono respondo corto: el detalle va a tu WhatsApp.',
};
function reglaEnUnaLinea(r, pedido) {
  if (r.regla && REGLAS_EN_UNA_LINEA[r.regla]) return REGLAS_EN_UNA_LINEA[r.regla];
  if (r.decision === 'denegada') return REGLAS_EN_UNA_LINEA.denegacion_por_defecto;
  if (r.tipo === 'costo_directo' && r.decision !== 'sin_fuente') return REGLAS_EN_UNA_LINEA.C4_sin_voz;
  if (/correo|mail|borrador/i.test(pedido) && ['propuesta', 'respondida', 'whatsapp'].includes(r.decision)) return REGLAS_EN_UNA_LINEA.correo_borrador;
  if (r.voz === 'Te lo mando al WhatsApp.') return REGLAS_EN_UNA_LINEA.largo_whatsapp;
  return null;
}

const usosSesion = new Map(); // id de sesión → pedidos (por instancia; tope blando)
const clavePendiente = (id) => `voz/pendientes/${claveSegura(id)}.json`;
const claveUltima = (id) => `voz/ultima/${claveSegura(id)}.json`;
const guardarUltima = (id, texto) => almacen.escribir(claveUltima(id), { texto: String(texto || '').slice(0, 400) }, { ttlDias: 1 }).catch(() => {});

// «Dímelo en creole», «léeme la propuesta en creole», «háblame en kreyòl» (20-dic, pedido de Rodrigo): Alertín habla en
// creole haitiano. Sin texto propio, traduce lo último que dijo en ESTA llamada (o la propuesta pendiente).
const IDIOMA_HT = /\b(?:en|al|a)\s+(?:el\s+)?(creole|kr[eé]y[oò]l|kreol[eé]?|criollo|haitiano|ingl[eé]s|english)(?:\s+haitiano)?(?=[\s,.:;!?¿¡]|$)/i;
const idiomaDe = (palabra) => (/^(ingl|english)/i.test(palabra) ? 'en' : 'ht');
const VERBO_HABLAR = /\b(d[ií]me(?:lo|la)?|dilo|l[eé]e(?:me)?(?:lo|la)?|l[eé]eme|h[aá]bla(?:me)?|repite(?:lo|la)?|rep[ií]te(?:me)?(?:lo|la)?|trad[uú]\S*|dec[ií]r\S*|cu[eé]nta(?:me)?(?:lo)?|expl[ií]ca(?:me)?(?:lo)?|ahora|puedes|podr[ií]as|quiero|por favor)\b/i;
export function pedidoHablarCreole(pedido) {
  const t = String(pedido || '');
  if (!IDIOMA_HT.test(t)) return null;
  if (pedidoMensaje(t)) return null; // «dile a Martín en creole…» es un recado, no hablarme a mí
  if (!VERBO_HABLAR.test(t) && t.replace(IDIOMA_HT, '').trim().split(/\s+/).length > 3) return null;
  const m = t.match(IDIOMA_HT);
  const limpiar = (x) => {
    let y = String(x).replace(/[¿?¡!]/g, ' ').replace(/^[\s,:.;-]+/, '').trim(), prev;
    do { prev = y; y = y.replace(/^(?:alert[ií]n|d[ií]me(?:lo|la)?|dilo|l[eé]e(?:me)?(?:lo|la)?|h[aá]bla(?:me)?|rep[ií]te(?:me)?(?:lo|la)?|trad[uú]\S*|dec[ií]r\S*|cu[eé]nta(?:me)?(?:lo)?|ahora|puedes|podr[ií]as|me|lo|la|que|esto|eso|por favor|quiero)\b[\s,:.]*/i, '').trim(); } while (y !== prev);
    return y.replace(/^[«"]|[»".]$/g, '').trim();
  };
  const despues = limpiar(t.slice(m.index + m[0].length));
  const antes = limpiar(t.slice(0, m.index));
  const contenido = despues.split(/\s+/).length >= 3 ? despues : antes.split(/\s+/).length >= 3 && !/\b(propuesta|respuesta|eso|lo que)\b/i.test(antes) ? antes : '';
  return { idioma: idiomaDe(m[1]), contenido: contenido.split(' ').length >= 3 ? contenido : null };
}

const segundos = (s) => (s?.inicio ? Math.max(0, Math.round((Date.now() - s.inicio) / 1000)) : null);

function registrar(s, q, o) {
  const fila = {
    evento: 'llamada_entrante', herramienta: 'voz.herramienta', llamada: s.id, de: enmascarar(s.tel), acreditado: q.acreditado,
    cargo: q.acreditado ? q.ctx.cargo : null, obra: q.ctx.obra_id, pedido: sinDatosPersonales(String(o.pedido || '')).slice(0, 160),
    tipo: o.tipo || null, decision: o.decision, hizo: o.hizo || null, regla: o.regla || null, seg_en_llamada: segundos(s), ms: o.ms,
  };
  guardarJsonl('llamadas.jsonl', fila);
  guardarJsonl('bitacora.jsonl', fila);
  log('info', `📞 Llamada entrante · ${q.acreditado ? q.ctx.cargo_nombre : 'número no acreditado'} (${fila.de}) · ${fila.tipo || 'consulta'} → ${fila.decision}${fila.hizo ? ` · ${fila.hizo}` : ''}`, { servicio: 'voz', llamada_entrante: true, cargo: fila.cargo, decision: fila.decision });
}

const hizoDe = (r) => (r.acciones || []).filter(Boolean).map((a) => a.conector || a.herramienta || a.tipo || (a.para ? 'whatsapp' : null) || (a.asunto ? 'borrador' : null)).filter(Boolean).join(', ') || null;

/**
 * El corazón de la herramienta. `responderImpl` es responder() de agente.mjs (se inyecta para probar sin red).
 * → { status, cuerpo } — el cuerpo es lo que lee el agente de voz.
 */
export async function atenderHerramienta(cuerpo, { responderImpl, ...opciones } = {}) {
  const t0 = Date.now();
  const s = verificarSesion(cuerpo?.sesion);
  if (!s) return { status: 403, cuerpo: { error: 'sesion_invalida', respuesta: 'No puedo validar esta llamada. Escríbeme por WhatsApp.' } };
  const q = contextoLlamada(s.tel);
  const confirmar = cuerpo?.confirmar === true || cuerpo?.confirmar === 'true';
  const cancelar = cuerpo?.cancelar === true || cuerpo?.cancelar === 'true';
  let pedido = String(cuerpo?.pedido || '').replace(/\s+/g, ' ').trim().slice(0, MAX_PEDIDO);
  // Tope de pedidos por sesión (un token filtrado no sirve para consultas ilimitadas).
  const n = (usosSesion.get(s.id) || 0) + 1;
  usosSesion.set(s.id, n);
  if (usosSesion.size > 2000) usosSesion.clear();
  if (n > MAX_PEDIDOS_SESION) return { status: 429, cuerpo: { respuesta: 'Llevamos muchas consultas en esta llamada. Escríbeme por WhatsApp.', decision: 'tope' } };
  // «Sí, confírmalo» dicho como pedido: es la confirmación de ESTA llamada, no la aprobación por tarjeta.
  if (!confirmar && COMANDO_APROBAR_VOZ.test(pedido)) return atenderHerramienta({ ...cuerpo, pedido: '', confirmar: true }, { responderImpl });
  // El MISMO cerebro de WhatsApp y radio (cerebro.entrar: pasarela, responder() y eventos para la app).
  const canal = s.saliente ? 'llamada_saliente' : 'llamada_entrante';
  const responderFn = responderImpl || (async (ctx, texto, o) => (await import('./cerebro.mjs')).entrar({ canal, ctx, texto, idEvento: o.idEvento, extra: o.extra }));

  // ── No acreditado: solo seguridad e información general (regla 3 y denegación por defecto). Nunca acciones.
  if (!q.acreditado) {
    const tipo = pedido ? clasificarIntencion(pedido)?.tipo : null;
    const esRiesgo = tipo === 'seguridad';
    const respuesta = esRiesgo ? 'Si hay riesgo, detén la faena y avisa a prevención ahora. Queda registrado.' : 'Tu número no está acreditado en la obra: solo te doy seguridad e información general.';
    registrar(s, q, { pedido, tipo, decision: esRiesgo ? 'respondida' : 'denegada', regla: 'no_acreditado', ms: Date.now() - t0 });
    return { status: 200, cuerpo: { respuesta, decision: esRiesgo ? 'respondida' : 'denegada', regla_aplicada: REGLAS_EN_UNA_LINEA.no_acreditado, fuente: null } };
  }

  // ── Cancelar o confirmar lo pendiente de ESTA llamada.
  if (cancelar) {
    await almacen.borrar(clavePendiente(s.id)).catch(() => {});
    registrar(s, q, { pedido: '(cancelado)', decision: 'cancelada', ms: Date.now() - t0 });
    return { status: 200, cuerpo: { respuesta: 'Listo, no hago nada.', decision: 'cancelada' } };
  }
  if (confirmar) {
    const p = await almacen.leer(clavePendiente(s.id)).catch(() => null);
    await almacen.borrar(clavePendiente(s.id)).catch(() => {}); // se usa una vez
    if (!p || p.vence < Date.now()) {
      registrar(s, q, { pedido: '(confirmar sin pendiente)', decision: 'sin_pendiente', ms: Date.now() - t0 });
      return { status: 200, cuerpo: { respuesta: 'No hay nada pendiente de confirmar. ¿Qué necesitas?', decision: 'sin_pendiente' } };
    }
    pedido = p.pedido;
  } else {
    if (!pedido) return { status: 200, cuerpo: { respuesta: '¿Qué necesitas? Dime corto: qué, piso y eje.', decision: 'aclarar' } };
    const hc = pedidoHablarCreole(pedido);
    if (hc) {
      const pend = await almacen.leer(clavePendiente(s.id)).catch(() => null);
      const ult = await almacen.leer(claveUltima(s.id)).catch(() => null);
      const base = hc.contenido || (pend && pend.vence > Date.now() ? `Propuesta: ${sinDatosPersonales(pend.pedido).slice(0, 140)}. ¿Lo hago?` : ult?.texto) || '';
      const nombreIdioma = hc.idioma === 'en' ? 'inglés' : 'creole haitiano';
      if (!base) return { status: 200, cuerpo: { respuesta: `¿Qué te digo en ${nombreIdioma}? Dime la frase.`, decision: 'aclarar' } };
      const tr = await traducir(base, hc.idioma, { timeoutMs: 4500 });
      registrar(s, q, { pedido, tipo: `hablar_${hc.idioma}`, decision: tr.ok ? 'traducida' : 'sin_fuente', ms: Date.now() - t0 });
      if (!tr.ok) return { status: 200, cuerpo: { respuesta: 'No pude traducirlo ahora. Te lo mando al WhatsApp.', decision: 'sin_fuente' } };
      log('accion', `🌐 Alertín habla en ${nombreIdioma} · ES: «${base}» · HT: «${tr.texto}»`, { servicio: 'traduccion' });
      return { status: 200, cuerpo: { respuesta: tr.texto, idioma: nombreIdioma, leer_tal_cual: true, decision: 'traducida', fuente: tr.fuente } };
    }
    if (necesitaConfirmacion(pedido) || (!clasificarIntencion(pedido)?.tipo && (await hayPendienteMensaje(q.ctx).catch(() => false)))) { // un riesgo u otra intención nunca espera el «sí» (regla 4) // el texto del recado también pide «sí»
      await almacen.escribir(clavePendiente(s.id), { pedido, vence: Date.now() + VIGENCIA_PENDIENTE_MS }, { ttlDias: 1 });
      const resumen = sinDatosPersonales(pedido).slice(0, 140);
      registrar(s, q, { pedido, tipo: clasificarIntencion(pedido)?.tipo, decision: 'por_confirmar', regla: 'confirmacion', ms: Date.now() - t0 });
      await guardarUltima(s.id, `Propuesta: ${resumen}. ¿Lo hago?`);
      return { status: 200, cuerpo: { respuesta: `Propuesta: ${resumen}. ¿Lo hago? Necesito un sí.`, decision: 'por_confirmar', pendiente: true, regla_aplicada: REGLAS_EN_UNA_LINEA.confirmacion } };
    }
  }

  // ── El mismo agente de siempre, con la pasarela decidiendo antes (regla 1). Canal de voz: C4/C5 al WhatsApp.
  let r;
  try {
    const plazo = new Promise((ok) => setTimeout(() => ok({ voz: 'Lo busco y te llega al WhatsApp.', decision: 'en_curso', tipo: null }), PLAZO_RESPUESTA_MS).unref?.());
    r = await Promise.race([responderFn(q.ctx, pedido, { canal: 'radio', idEvento: `voz-${s.id}-${crypto.randomBytes(3).toString('hex')}`, extra: opciones.extra || null }), plazo]);
  } catch (e) {
    log('error', `Herramienta de voz: ${e.message}`, { servicio: 'voz' });
    registrar(s, q, { pedido, decision: 'error', ms: Date.now() - t0 });
    return { status: 200, cuerpo: { respuesta: 'Lo busco y te llega al WhatsApp.', decision: 'error' } };
  }
  const regla = reglaEnUnaLinea(r, pedido);
  await guardarUltima(s.id, r.voz);
  registrar(s, q, { pedido, tipo: r.tipo, decision: r.decision, hizo: hizoDe(r), regla: r.regla || null, ms: Date.now() - t0 });
  return {
    status: 200,
    cuerpo: { respuesta: r.voz, ...(r.tipo === 'celebracion' ? { leer_tal_cual: true } : {}), decision: r.decision, fuente: r.fuente || null, ...(regla ? { regla_aplicada: regla } : {}), ...(confirmar ? { confirmado: true } : {}) },
  };
}

const leerCuerpo = (req) => new Promise((ok, mal) => {
  let d = '';
  req.on('data', (c) => { d += c; if (d.length > 8 * 1024) { mal(Object.assign(new Error('cuerpo muy grande'), { status: 413 })); req.destroy(); } });
  req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { ok({}); } });
  req.on('error', mal);
});

/** POST /voz/herramienta — la sesión puede venir en el cuerpo o en la cabecera x-alertin-sesion. */
export async function rutaVozHerramienta(req, res) {
  const cuerpo = await leerCuerpo(req);
  if (!cuerpo.sesion && req.headers?.['x-alertin-sesion']) cuerpo.sesion = String(req.headers['x-alertin-sesion']);
  const { status, cuerpo: c } = await atenderHerramienta(cuerpo);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(c));
}
