// «Mándale a Martín el plano S01 con los pilares marcados» (cerebro único, 20-dic; auditoría A3).
// Desde cualquier canal (WhatsApp, radio, llamada): el plano (o la copia con nubes) le llega por WhatsApp a OTRA persona
// del directorio de la obra. Reglas:
//   - El destinatario sale del directorio de la obra (nombre_en_obra o nombre, o el cargo dicho), nunca de un número dicho.
//   - La pasarela decide para los DOS: quien pide tiene que poder ver planos y quien recibe también (regla 1).
//   - La imagen se arma con el MISMO cerebro (responder() con lo que se pidió marcar o la lámina), capturada sin
//     mandársela a quien pide; después va solo al destinatario y a quien pide le llega la confirmación.
//   - Por teléfono pide «sí» antes (voz-herramientas, verbo «mándale a»). Es una propuesta en borrador: no escribe en
//     la plataforma de planos (reglas 6 y 7).
import { datos } from '../datos.mjs';
import { decidir, telefonoAcreditadoDe } from '../pasarela.mjs';
import { whatsappEnviar, respuestaEntrante } from './whatsapp.mjs';
import { log } from '../bitacora.mjs';
import { normalizar, clasificarIntencion } from '../clasificar.mjs';

const VERBO = /\b(m[aá]nd(a|ale|ále|arle)|env[ií](a|ale|ále|arle)|p[aá]sa(le)?|reenv[ií](a|ale|ále)|comp[aá]rte(le)?)\b/i;
const OBJETO = /\b(plano|l[aá]mina|planta|nubes?|marcad[oa]s?|anotad[oa]s?)\b|\b[SP]-?\s?\d{1,2}\b/i;
const MARCAR = /\b(marc|nube|anot|pilar)/i;
const CARGOS_DICHOS = [
  [/\b(administrador|administradora|ado|adm)\b(\s+de\s+obra)?/i, 'administrador_obra'],
  [/\bjef[ea] de terreno\b|\bjt\b/i, 'jefe_terreno'],
  [/\b(operador|gruero)( de (la )?gr[uú]a)?\b/i, 'operador_grua'],
  [/\bprevencionista\b/i, 'prevencionista'],
  [/\boficina t[eé]cnica\b/i, 'oficina_tecnica'],
];

/** ¿Es un pedido de mandar un plano a otra persona? → { quien (texto), resto } o null. */
export function pedidoEnvio(texto) {
  const t = String(texto || '');
  if (!VERBO.test(t) || !OBJETO.test(t)) return null;
  // Un correo es borrador (otra herramienta) y un riesgo va primero (C0): nunca se toman como envío de plano.
  if (/\b(correo|mail|borrador)\b/i.test(t) || clasificarIntencion(t)?.tipo === 'seguridad') return null;
  // Todas las «a / al / a la + palabra» con bordes de espacio (\b de JS no entiende tildes: «Envía a…» daba «a»).
  const RE = /(?:^|\s)(?:a|al|a la)\s+(jef[ea] de terreno|oficina t[eé]cnica|administrador(?:a)? de obra|operador de (?:la )?gr[uú]a|[a-záéíóúñ]+)(?=[\s.,;:!?¿¡]|$)/gi;
  const candidatos = [...t.matchAll(RE)].map((m) => m[1].trim()).filter((q) => !/^(el|la|los|las|whatsapp|wsp|mi|m[ií]|correo|plano|l[aá]mina|planta)$/i.test(q));
  if (!candidatos.length) return null;
  return { quien: candidatos[0], candidatos, marcar: MARCAR.test(t) };
}

/** Persona del directorio de la obra por nombre de pila o cargo dicho. → { persona_id, nombre, cargo, cargo_nombre, telefono } | null */
export function buscarDestinatario(obraId, quien, d = datos()) {
  const q = normalizar(quien);
  const activas = d.personas.membresias.filter((m) => m.obra_id === obraId && m.estado === 'activa');
  const ficha = (m) => {
    const p = d.personas.personas.find((x) => x.id === m.persona_id);
    if (!p) return null;
    return { persona_id: p.id, nombre: String(m.nombre_en_obra || p.nombre).split(' ')[0], cargo: m.rol, cargo_nombre: d.politica.cargos[m.rol]?.nombre || m.rol, telefono: telefonoAcreditadoDe(p.id) || p.telefono };
  };
  const porNombre = activas.find((m) => normalizar(String(m.nombre_en_obra || '').split(' ')[0]) === q)
    || activas.find((m) => normalizar(String(d.personas.personas.find((x) => x.id === m.persona_id)?.nombre || '').split(' ')[0]) === q);
  if (porNombre) return ficha(porNombre);
  for (const [re, rol] of CARGOS_DICHOS) if (re.test(quien)) { const m = activas.find((x) => x.rol === rol); if (m) return ficha(m); }
  return null;
}

/** Lámina dicha: «S01», «S-1», «subterráneo menos uno», «piso 4» → código, o null. */
function laminaDicha(t) {
  const n = normalizar(t);
  const m = String(t).match(/\b([SP])-?\s?(\d{1,2})\b/i);
  if (m) return `${m[1].toUpperCase()}${m[2].padStart(2, '0')}`;
  if (/subterraneo (menos )?(uno|1)\b/.test(n)) return 'S01';
  const p = n.match(/\bpiso (\d{1,2})\b/);
  return p ? `P${p[1].padStart(2, '0')}` : null;
}
/** Pilares dichos («los pilares C3 y C4», «el pilar C27»). */
const pilaresDichos = (t) => (String(t).match(/\bpilar(?:es)?\s+(.+?)(?:\s+(?:de|del|en)\s+(?:la|el)\b|[.:;]|$)/i)?.[1].match(/\b[A-Z]{1,2}-?\d{1,3}\b/gi) || []);

/**
 * Ejecuta el envío. `responderFn` es responder() de agente.mjs (se inyecta para no crear un ciclo de imports).
 * → resultado con la forma de responder(): { tipo, decision, voz, fuente, acciones[] }
 */
export async function enviarPlanoA(ctx, texto, pedido, { canal, responderFn, ultimaLamina }) {
  const base = { tipo: 'enviar_plano', motor: 'reglas', acciones: [] };
  if (decidir(ctx, 'planos_vigentes', canal).decision === 'denegada') return { ...base, decision: 'denegada', voz: 'Tu cargo no puede mandar planos.', regla: 'denegacion_por_defecto' };
  const dest = (pedido.candidatos || [pedido.quien]).map((q) => buscarDestinatario(ctx.obra_id, q)).find(Boolean);
  if (!dest) return { ...base, decision: 'aclarar', voz: `No tengo a ${pedido.quien} en el directorio de la obra.` };
  if (dest.persona_id === ctx.persona_id) return null; // «mándamelo a mí»: es el pedido normal de plano
  const ctxDest = { ...ctx, cargo: dest.cargo, persona_id: dest.persona_id };
  if (decidir(ctxDest, 'planos_vigentes', 'whatsapp').decision === 'denegada') return { ...base, decision: 'denegada', voz: `${dest.nombre} no tiene acceso a planos por su cargo.`, regla: 'denegacion_por_defecto' };
  // La imagen: lo que se pidió marcar (nubes/anotación) o la lámina; si no se dijo lámina, la última que vio quien pide.
  // El pedido interno se arma DE CERO (revisión Fable: antes, con «el plano S01 a Martín», volvía a ser un envío y se
  // llamaba a sí mismo sin fin) y va con `sinEnvio`, que responder() respeta para no volver a entrar aquí.
  let codigo = laminaDicha(texto);
  if (!codigo) codigo = (await ultimaLamina(ctx).catch(() => null))?.codigo || null;
  if (!codigo) return { ...base, decision: 'aclarar', voz: '¿Qué plano le mando? Dime la lámina, por ejemplo S01.' };
  const ids = pilaresDichos(texto);
  const interno = pedido.marcar
    ? `marca con nubes rojas ${ids.length ? `los pilares ${ids.join(' y ')}` : 'tres pilares'} de la ${codigo}`
    : `mándame el plano ${codigo}`;
  const captura = { para: ctx.telefono, salientes: [] };
  const r = await respuestaEntrante.run(captura, () => responderFn(ctx, interno, { canal: 'whatsapp', sinEnvio: true }));
  const conImagen = captura.salientes.filter((s) => s.media || s.archivoPlano).at(-1);
  if (!conImagen) return { ...base, decision: r?.decision === 'denegada' ? 'denegada' : 'sin_fuente', voz: r?.decision === 'aclarar' ? r.voz : `No pude armar el plano para ${dest.nombre}. ${r?.voz || ''}`.trim(), fuente: r?.fuente || null };
  const desc = pedido.marcar ? 'el plano con lo marcado' : 'el plano';
  // Fuera del contexto de respuesta: este WhatsApp va al destinatario, no a quien pidió.
  const enviado = await respuestaEntrante.exit(() => whatsappEnviar({ para: dest.telefono, texto: `Alertín · ${ctx.nombre} (${ctx.cargo_nombre.toLowerCase()}) te manda ${desc}: ${String(conImagen.texto || '').replace(/^Alertín · /, '').slice(0, 600)}`, mediaUrl: conImagen.media || null, archivoPlano: conImagen.media ? null : conImagen.archivoPlano }));
  base.acciones.push({ ...enviado, destinatario: dest.cargo });
  base.acciones.push(await whatsappEnviar({ para: ctx.telefono, texto: `Alertín · Le mandé a ${dest.nombre} (${dest.cargo_nombre.toLowerCase()}) ${desc}.`, mediaUrl: conImagen.media || null, archivoPlano: conImagen.media ? null : conImagen.archivoPlano }));
  log('accion', `📤 Plano de ${ctx.cargo_nombre} a ${dest.cargo_nombre} (${enviado.modo})`, { servicio: 'whatsapp', cargo: ctx.cargo, destino: dest.cargo });
  return { ...base, decision: enviado.ok ? 'whatsapp' : 'sin_fuente', voz: enviado.ok ? `Listo, le mandé ${desc} a ${dest.nombre}.` : `No pude mandárselo a ${dest.nombre}.`, fuente: r?.fuente || null };
}

// ───────── «Déjale un borrador a X con el plano S01» (auditoría A4): el mismo plano, como adjunto de un borrador ─────────

/** ¿El pedido de borrador trae un plano? → { marcar } o null. */
export function pedidoPlanoEnCorreo(texto) {
  const t = String(texto || '');
  // 20-dic: «¿podrías enviar ese plano al jefe de terreno… en un borrador?» también adjunta (antes pedía «con el plano»).
  if (!/\b(correo|mail|borrador)\b/i.test(t) || !(/\b(con|adjunt\w*)\s+(?:el\s+|la\s+)?(?:plano|l[aá]mina|planta|detalle|[SP]-?\s?\d{2}\b)/i.test(t) || /\b(ese|este|esa|esta)\s+(plano|l[aá]mina|planta|detalle)\b/i.test(t))) return null;
  return { marcar: MARCAR.test(t) };
}

/** Bytes de la imagen que el cerebro armó (lámina local, anotación local o enlace de la plataforma de planos). */
export async function bytesDe(s) {
  const [{ DIR_PLANOS }, { leerAnotacion }] = await Promise.all([import('../datos.mjs'), import('../conectores/anotacion-local.mjs')]);
  const fs = await import('node:fs');
  const path = await import('node:path');
  if (s.archivoPlano && !s.media) {
    const f = String(s.archivoPlano);
    if (!/^[\w.-]+\.(png|svg)$/.test(f)) return null;
    return { nombre: f, tipo: f.endsWith('.png') ? 'image/png' : 'image/svg+xml', bytes: fs.readFileSync(path.join(DIR_PLANOS, f)) };
  }
  const m = String(s.media || '').match(/\/anotaciones\/([0-9a-f]{16})\.(png|svg)/);
  if (m) { const b = await leerAnotacion(m[1], m[2]); return b ? { nombre: `plano-anotado.${m[2]}`, tipo: m[2] === 'png' ? 'image/png' : 'image/svg+xml', bytes: Buffer.from(b) } : null; }
  if (/^https:\/\//.test(s.media || '')) {
    const r = await fetch(s.media, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const tipo = (r.headers.get('content-type') || 'image/png').split(';')[0];
    return { nombre: `plano.${tipo.includes('svg') ? 'svg' : 'png'}`, tipo, bytes: Buffer.from(await r.arrayBuffer()) };
  }
  return null;
}

/**
 * Arma el plano pedido con el MISMO cerebro (sin mandarlo por WhatsApp) y devuelve el adjunto para el borrador.
 * → { adjunto, fuente } | { error: voz }
 */
export async function planoParaAdjuntar(ctx, texto, { responderFn, ultimaLamina }) {
  if (decidir(ctx, 'planos_vigentes', 'whatsapp').decision === 'denegada') return { error: 'Tu cargo no puede adjuntar planos.' };
  const lam = String(texto).match(/\b([SP])-?\s?(\d{2})\b/i);
  let codigo = lam ? `${lam[1].toUpperCase()}${lam[2]}` : null;
  if (!codigo) { const mem = await ultimaLamina(ctx).catch(() => null); codigo = mem?.codigo || null; }
  if (!codigo) return { error: '¿Qué plano adjunto? Dime la lámina, por ejemplo S01.' };
  const marca = MARCAR.test(texto) ? (String(texto).match(/(marca\w*[^.]*?)(?:\s+y\s+(?:d[eé]ja|m[aá]nda)|$)/i)?.[1] || `marca los pilares de la ${codigo}`) : `mándame el plano ${codigo}`;
  const interno = MARCAR.test(texto) && !new RegExp(codigo, 'i').test(marca) ? `${marca} de la ${codigo}` : marca;
  const captura = { para: ctx.telefono, salientes: [] };
  const r = await respuestaEntrante.run(captura, () => responderFn(ctx, interno, { canal: 'whatsapp', sinEnvio: true }));
  const s = captura.salientes.filter((x) => x.media || x.archivoPlano).at(-1);
  if (!s) return { error: r?.voz || 'No pude armar el plano para el borrador.' };
  const adjunto = await bytesDe(s).catch(() => null);
  if (!adjunto) return { error: 'No pude adjuntar el plano. Te lo mando al WhatsApp.' };
  return { adjunto: { ...adjunto, nombre: `${codigo}-${adjunto.nombre}` }, fuente: r?.fuente || codigo };
}
