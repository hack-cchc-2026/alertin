// Nubes rojas sobre pilares reales del modelo de la obra (20-dic, auditoría C5). Un solo camino para todos los canales:
// WhatsApp, radio (módulo) y llamada. La imagen anotada SIEMPRE sale al WhatsApp de la persona; la voz solo lo avisa.
// Los pilares se validan contra pilares.json de esa planta: si no existe el pedido, se ofrecen los cercanos; si no hay
// catálogo, se dice y no se inventa nada. Es una PROPUESTA en borrador sobre una copia (reglas 6 y 7).
import { catalogoBim, codigoBim, marcarNubes } from './planos-bim.mjs';
import { whatsappEnviar } from './herramientas/whatsapp.mjs';
import { recordarLamina, ultimaLamina, recordarAnotacion, guardarAnotacionPendiente } from './conectores/memoria.mjs';
import { normalizar } from './clasificar.mjs';
import { log } from './bitacora.mjs';

const MAX_NUBES = 3;
const idNorm = (s) => String(s || '').toUpperCase().replace(/[\s-]/g, '');
const partes = (id) => { const m = idNorm(id).match(/^([A-Z]*)(\d+)$/); return m ? { p: m[1], n: Number(m[2]) } : { p: idNorm(id), n: NaN }; };

/** Pilares del catálogo más cercanos a un id pedido (mismo prefijo, número más próximo). */
export function pilaresCercanos(ps, id, k = 3) {
  const q = partes(id);
  return ps.map((c) => ({ c, d: (() => { const x = partes(c.id); return x.p === q.p && Number.isFinite(q.n) ? Math.abs(x.n - q.n) : 1e6; })() }))
    .filter((x) => x.d < 1e6).sort((a, b) => a.d - b.d).slice(0, k).map((x) => x.c);
}

/** Sin ids dichos: primero los pilares junto al recinto nombrado; si no, repartidos en la planta. */
function elegirSinIds(ps, n, texto) {
  const t = normalizar(texto);
  const porRecinto = ps.filter((c) => normalizar(c.junto_a || '').split(' ').some((w) => w.length >= 5 && t.includes(w)));
  if (porRecinto.length) return porRecinto.slice(0, n);
  const paso = Math.max(1, Math.floor(ps.length / (n + 1)));
  const out = [];
  for (let i = 1; out.length < n && i <= ps.length; i++) { const c = ps[Math.min(ps.length - 1, paso * i)]; if (!out.includes(c)) out.push(c); }
  for (const c of ps) if (out.length < n && !out.includes(c)) out.push(c);
  return out;
}

/**
 * Ejecuta un pedido de nubes (de pedidoNubes). → { decision, voz, fuente?, regla?, acciones[] }
 * aprendido: callback (texto, fuente) para la memoria de obra (lo pasa agente.mjs).
 */
export async function anotarNubes(ctx, pedido, { texto = '', aprendido = null } = {}) {
  const acciones = [];
  const { catalogo, pilares } = await catalogoBim().catch(() => ({ catalogo: { pisos: {} }, pilares: {} }));
  const hayPlantas = Object.keys(catalogo.pisos || {}).length > 0;
  const hayPilares = Object.values(pilares).some((ps) => Array.isArray(ps) && ps.length);
  if (!hayPlantas || !hayPilares) {
    log('aviso', `Nubes: falta ${hayPlantas ? 'planos-bim/pilares.json' : 'el catálogo de plantas y pilares'} en el almacén (npm run subir-planos-bim). No se inventan pilares`, { servicio: 'planos' });
    return { decision: 'sin_fuente', voz: 'No tengo los pilares de esa planta cargados. No marco nada.', regla: 'sin_catalogo_pilares', acciones };
  }
  // Planta: la dicha (S01, piso 4 → P04), o la última que se le mandó a esta persona.
  let nivel = codigoBim(catalogo, { codigo: pedido.codigo, piso: pedido.piso });
  if (!nivel && (pedido.codigo || pedido.piso != null)) {
    return { decision: 'aclarar', voz: `No tengo la planta ${pedido.codigo || `del piso ${pedido.piso}`} en el modelo.`, regla: 'planta_inexistente', acciones };
  }
  if (!nivel) {
    const mem = await ultimaLamina(ctx);
    nivel = mem && catalogo.pisos[idNorm(mem.codigo)] ? idNorm(mem.codigo) : null;
  }
  if (!nivel) {
    await guardarAnotacionPendiente(ctx, texto);
    return { decision: 'aclarar', voz: '¿En qué lámina? Reenvíame el plano o dime cuál, como S01, y lo hago.', acciones };
  }
  const ps = (pilares[nivel] || []).filter((c) => c?.id);
  if (!ps.length) {
    log('aviso', `Nubes: pilares.json no trae pilares de ${nivel}. No se inventan`, { servicio: 'planos' });
    return { decision: 'sin_fuente', voz: `No tengo los pilares de la ${nivel} cargados. No marco nada.`, regla: 'sin_catalogo_pilares', acciones };
  }
  // Pilares: los pedidos (validados) o, si no dijeron cuáles, N de la planta.
  const elegidos = [], faltan = [];
  if (pedido.pilares?.length) {
    pedido.pilares.forEach((id, i) => {
      const c = ps.find((x) => idNorm(x.id) === idNorm(id));
      if (c) elegidos.push({ c, nota: pedido.notas?.[i] || pedido.nota }); else faltan.push(id);
    });
  } else {
    elegirSinIds(ps, Math.min(MAX_NUBES, pedido.n || MAX_NUBES), texto).forEach((c, i) => elegidos.push({ c, nota: pedido.notas?.[i] || pedido.nota }));
  }
  const cerca = [...new Set(faltan.flatMap((id) => pilaresCercanos(ps, id).map((c) => c.id)))].filter((id) => !elegidos.some((e) => e.c.id === id)).slice(0, 3);
  if (!elegidos.length) {
    const sug = cerca.length ? cerca : ps.slice(0, 3).map((c) => c.id);
    return { decision: 'aclarar', voz: `En la ${nivel} no está el pilar ${faltan.join(', ')}. Cercanos: ${sug.join(', ')}.`, regla: 'pilar_inexistente', acciones };
  }
  const nubes = elegidos.slice(0, MAX_NUBES).map(({ c, nota }) => ({ nivel, pilar: c.id, nota: nota || 'Detalle a revisar en terreno' }));
  const m = await marcarNubes(nubes, ctx.cargo_nombre).catch((e) => ({ ok: false, motivo: e.message }));
  if (!m.ok) {
    log('aviso', `Nubes no se dibujaron en ${nivel} (${m.motivo})`, { servicio: 'planos' });
    return { decision: 'sin_fuente', voz: m.motivo === 'sin_imagen' ? `No tengo la imagen de la ${nivel} cargada.` : 'No pude dibujar las nubes. Avísale a oficina técnica.', regla: m.motivo, acciones };
  }
  const lineas = m.lista.map((n, i) => `${i + 1}. Pilar ${n.pilar}${n.junto_a ? ` (junto a ${n.junto_a})` : ''}: ${n.nota}`).join('\n');
  const aviso = faltan.length ? `\nNo encontré en la ${nivel}: ${faltan.join(', ')}${cerca.length ? `. Cercanos: ${cerca.join(', ')}` : ''}.` : '';
  acciones.push({ ...(await whatsappEnviar({
    para: ctx.telefono,
    texto: `Alertín · ${ctx.obra_nombre || 'obra'}: ${m.lista.length} ${m.lista.length === 1 ? 'nube' : 'nubes'} de revisión sobre la lámina ${m.nivel}:\n${lineas}${aviso}\nPropuesta en borrador sobre una copia del plano, no escrita en la plataforma de planos. Para mandarla al administrador: «prepara el borrador al administrador de obra con las anotaciones».`.slice(0, 1500),
    mediaUrl: m.mediaUrl,
  })), conector: 'planos-bim', nubes: m.lista.length });
  await recordarLamina(ctx, { codigo: m.nivel, revision: catalogo.revision || null, origen: 'bim-local' });
  for (const n of m.lista) await recordarAnotacion(ctx, { lamina: m.nivel, eje: `pilar ${n.pilar}`, texto: n.nota, revision: null, origen: 'nube', media: m.mediaUrl });
  if (aprendido) await aprendido(`Nubes de revisión propuestas en ${m.nivel}: ${m.lista.map((n) => `pilar ${n.pilar} (${n.nota})`).join(', ')}`, `copia de la lámina ${m.nivel} (borrador)`);
  const k = m.lista.length;
  const voz = `${k} ${k === 1 ? 'nube' : 'nubes'} en la ${m.nivel}${faltan.length ? `; sin ${faltan.join(', ')}` : ''}, te llegan al WhatsApp.`;
  return { decision: 'propuesta', voz, fuente: `modelo de la sede · ${m.nivel}${catalogo.revision ? ` rev. ${catalogo.revision}` : ''}`, acciones };
}
