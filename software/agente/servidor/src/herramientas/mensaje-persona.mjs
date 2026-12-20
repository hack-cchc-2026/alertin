// «Envíale un mensaje a Martín: el hormigón llega a las once» / «dile al administrador que…» (pedido de T0, 20-dic).
// Desde cualquier canal: WhatsApp REAL a otra persona del directorio de la obra, con su número acreditado. Reglas:
//   - El destinatario sale del directorio (nombre de pila o cargo dicho), nunca de un número dicho (regla 3).
//   - Quien envía es la identidad fijada por el servidor (tarjeta o número acreditado), no lo que diga el texto.
//   - Sin texto («envíale un mensaje a Martín»): «¿Qué le digo a Martín?» y queda un pendiente por persona (5 min): el
//     próximo mensaje de esa persona es el texto.
//   - Por voz (radio y llamada) nunca montos ni datos personales en el texto (regla 5). Por teléfono, voz-herramientas
//     pide «sí» antes (necesitaConfirmacion usa pedidoMensaje).
//   - Si nombra plano, lámina o nubes, gana enviar-plano.
import { buscarDestinatario } from './enviar-plano.mjs';
import { whatsappEnviar, respuestaEntrante } from './whatsapp.mjs';
import { leerSeguro, escribirSeguro, almacen, claveSegura } from '../almacen.mjs';
import { clasificarIntencion } from '../clasificar.mjs';
import { MONTO } from '../montos.mjs';
import { log } from '../bitacora.mjs';
import { datos } from '../datos.mjs';
import { traducir } from './traduccion.mjs';

// Regla 2 (revisión Fable): manda recados quien puede escribir a terceros en la matriz (correo_contacto = E).
// Los demás cargos igual pueden escribirle a su jefatura (administrador o jefe de terreno): reportar hacia arriba.
const puedeMandar = (ctx, dest) => {
  try { if (datos().politica.cargos?.[ctx.cargo]?.permisos?.correo_contacto === 'E') return true; } catch {}
  return dest.cargo === 'administrador_obra' || dest.cargo === 'jefe_terreno';
};

const VERBO = /(?:^|[\s,¿¡])(env[ií](?:a|ale|es)|m[aá]nd(?:a|ale|es)|escr[ií]b(?:e|ele|as)|dile|d[ií]gale|digas|av[ií]s(?:a|ale|es)|p[aá]sale)(?=[\s,]|$)/i;
const PLANO = /\b(plano|l[aá]mina|planta|nubes?|pilar(?:es)?)\b|\b[SP]-?\s?\d{2}\b/i;
const CORREO = /\b(correo|mail|borrador)\b/i;
const DESTINO = /(?:^|\s)(?:un\s+(?:mensaje|whatsapp|wsp|recado)\s+)?(?:a|al|a la)\s+(jef[ea] de terreno|oficina t[eé]cnica|administrador(?:a)? de obra|operador de (?:la )?gr[uú]a|[a-záéíóúñ]+)(?=[\s.,;:!?¿¡]|$)/i;
const PENDIENTE_MS = 5 * 60_000;
// 20-dic: «envíale un mensaje a Martín en creole: …» / «dile a Martín en kreyòl que …» → WhatsApp en creole haitiano + español.
const IDIOMA_MSG = /(?:^|\s)(?:en\s+)?(creole|kr[eé]y[oò]l|kreol[eé]?|criollo|haitiano)(?:\s+haitiano)?\b[\s,:]*/i;
export function idiomaDelMensaje(texto) {
  const t = String(texto || '');
  const m = t.match(IDIOMA_MSG);
  if (!m) return { idioma: null, texto: t };
  const limpio = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/^\s*(?:que|diciendo(?:le)?(?:\s+que)?|:|,|-)\s*/i, '').replace(/\s+/g, ' ').trim();
  return { idioma: 'ht', texto: limpio };
}
const claveP = (ctx) => `mensaje-pendiente/${claveSegura(`${ctx.obra_id}:${ctx.persona_id || ctx.telefono}`)}.json`;

/** ¿Pide mandarle un mensaje a otra persona? → { quien, texto|null } o null. */
export function pedidoMensaje(texto) {
  const t = String(texto || '').replace(/^\s*alert[ií]n[,:]?\s*/i, '').trim();
  const v = t.match(VERBO);
  if (!v || PLANO.test(t) || CORREO.test(t)) return null;
  const otra = clasificarIntencion(t)?.tipo || null;
  if (otra === 'seguridad') return null; // C0 va primero (llamada), nunca como recado
  const resto = t.slice(v.index + v[0].length);
  const d = resto.match(DESTINO);
  if (!d) return null;
  const quien = d[1].trim();
  if (/^(el|la|los|las|mi|m[ií]|whatsapp|wsp|correo|todos)$/i.test(quien)) return null;
  let msg = resto.slice(d.index + d[0].length).replace(/^\s*(?:que|diciendo(?:le)?(?:\s+que)?|diciéndole(?:\s+que)?|:|,|-)\s*/i, '').trim();
  msg = msg.replace(/^[«"]|[»"]$/g, '').trim();
  return { quien, texto: msg.length >= 2 ? msg : null, otra };
}

/** Si quedó un «¿Qué le digo a X?», el texto actual es el mensaje. → pendiente o null (y lo consume). */
export async function tomarPendiente(ctx, ahora = Date.now()) {
  const p = await leerSeguro(claveP(ctx));
  if (!p || ahora - p.t > PENDIENTE_MS) return null;
  await almacen.borrar(claveP(ctx)).catch(() => {});
  return p;
}

/**
 * → resultado con la forma de responder(): { tipo: 'mensaje_persona', decision, voz, fuente, acciones[] } o null
 * (null = no aplica: el destinatario es quien habla, para que siga el flujo normal).
 */
export async function mensajePersona(ctx, pedido, { canal }) {
  const base = { tipo: 'mensaje_persona', motor: 'reglas', acciones: [], fuente: 'directorio de la obra' };
  const dest = buscarDestinatario(ctx.obra_id, pedido.quien);
  // «Avísale al proveedor de hormigón…» no es del equipo: si la frase ya tiene su flujo (aviso_proveedor…), sigue ese.
  if (!dest) return pedido.otra ? null : { ...base, decision: 'aclarar', voz: `No tengo a ${pedido.quien} en el directorio de la obra.` };
  if (dest.persona_id === ctx.persona_id) return null;
  if (!puedeMandar(ctx, dest)) return { ...base, decision: 'denegada', voz: `Tu cargo no manda recados a ${dest.nombre}. Pídeselo a tu jefe de terreno.`, regla: 'denegacion_por_defecto' };
  if (!dest.telefono || !/^\+\d{8,15}$/.test(dest.telefono)) return { ...base, decision: 'sin_fuente', voz: `${dest.nombre} no tiene WhatsApp acreditado en la obra.` };
  if (!pedido.texto) {
    await escribirSeguro(claveP(ctx), { quien: pedido.quien, t: Date.now() }, { ttlDias: 1 });
    return { ...base, decision: 'aclarar', voz: `¿Qué le digo a ${dest.nombre}?` };
  }
  if (canal !== 'whatsapp' && MONTO.test(pedido.texto)) return { ...base, decision: 'denegada', voz: 'Montos por voz no. Pídemelo por WhatsApp.', regla: 'c4_nunca_por_voz' };
  let texto = String(pedido.texto).replace(/[\r\n]+/g, ' ').slice(0, 600);
  const id = idiomaDelMensaje(texto);
  let cuerpo = texto, enCreole = false;
  if (id.idioma && id.texto.length >= 2) {
    texto = id.texto.charAt(0).toUpperCase() + id.texto.slice(1);
    const tr = await traducir(texto, id.idioma);
    if (tr.ok) { cuerpo = `🇭🇹 ${tr.texto} · 🇨🇱 ${texto}`; enCreole = true; log('accion', `🌐 Mensaje en creole haitiano · ES: «${texto}» · HT: «${tr.texto}»`, { servicio: 'traduccion' }); }
    else cuerpo = texto;
  }
  // Fuera del contexto de respuesta: este WhatsApp va al destinatario, no a quien pidió.
  const enviado = await respuestaEntrante.exit(() => whatsappEnviar({ para: dest.telefono, texto: `Alertín · ${ctx.nombre} (${ctx.cargo_nombre.toLowerCase()}) te manda: ${cuerpo}` }));
  base.acciones.push({ ...enviado, destinatario: dest.cargo });
  log('accion', `✉️ Mensaje de ${ctx.cargo_nombre} a ${dest.cargo_nombre} (${enviado.modo})`, { servicio: 'whatsapp', cargo: ctx.cargo, destino: dest.cargo });
  if (enviado.ok === false) return { ...base, decision: 'sin_fuente', voz: `No pude mandárselo a ${dest.nombre}. Inténtalo de nuevo.` };
  return { ...base, decision: 'whatsapp', voz: enCreole ? `Listo, se lo mandé a ${dest.nombre} en creole haitiano.` : id.idioma ? `Se lo mandé a ${dest.nombre} en español: no pude traducirlo.` : `Listo, se lo mandé a ${dest.nombre}.` };
}

/** ¿Quedó un «¿Qué le digo a X?» vigente? (sin consumirlo). Por teléfono, el texto del recado también pide «sí». */
export async function hayPendiente(ctx, ahora = Date.now()) {
  const p = await leerSeguro(claveP(ctx));
  return Boolean(p && ahora - p.t <= PENDIENTE_MS);
}
/** «no», «olvídalo», «cancela»: suelta el pendiente sin mandar nada. */
export const CANCELA = /^\s*(?:alert[ií]n[,:]?\s*)?(?:(?:no|nada|olv[ií]dalo|d[eé]jalo|cancela(?:lo)?|ya no|mejor no)[\s,.!]*)+$/i;
