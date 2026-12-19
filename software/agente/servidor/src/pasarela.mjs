// Pasarela de permisos («el portero»). Módulo puro: sin red ni disco aparte de los JSON ficticios.
// Regla 1 de CLAUDE.md: decide ANTES del modelo. Denegación por defecto. C0 siempre pasa. C4/C5 nunca por voz.
import { datos, obraDemo } from './datos.mjs';

export const normalizarUid = (uid) => String(uid || '').toUpperCase().replace(/[^0-9A-F]/g, '');
const TARJETA_NO_VALIDA = 'Tarjeta no válida. Habla con tu administrador de obra.';

/** Tarjeta UID → contexto inmutable (persona, cargo, obra). Lo fija el servidor, nunca el mensaje. */
export function resolverTarjeta(uid, d = datos()) {
  const u = normalizarUid(uid);
  const t = d.personas.tarjetas.find((x) => normalizarUid(x.uid_nfc) === u);
  if (!u || !t || t.estado !== 'activa' || !t.membresia_id) return { ok: false, motivo: t ? `tarjeta_${t.estado}` : 'tarjeta_desconocida', texto: TARJETA_NO_VALIDA };
  let m = d.personas.membresias.find((x) => x.id === t.membresia_id);
  const demo = obraDemo();
  if (m && demo && m.obra_id === 'A') m = d.personas.membresias.find((x) => x.persona_id === m.persona_id && x.obra_id === demo && x.rol === m.rol) || m;
  if (!m || m.estado !== 'activa') return { ok: false, motivo: 'membresia_no_activa', texto: TARJETA_NO_VALIDA };
  const obra = d.personas.obras.find((o) => o.id === m.obra_id);
  if (!obra || obra.estado !== 'activa') return { ok: false, motivo: 'obra_no_activa', texto: 'Esta obra no está activa en Alertín.' };
  if (obra.pausada) return { ok: false, motivo: 'obra_pausada', texto: 'Alertín está en pausa en esta obra.' };
  const p = d.personas.personas.find((x) => x.id === m.persona_id);
  const cargo = d.politica.cargos[m.rol];
  if (!p || !cargo) return { ok: false, motivo: 'cargo_sin_politica', texto: TARJETA_NO_VALIDA };
  return {
    ok: true,
    ctx: Object.freeze({
      uid: u, persona_id: p.id, nombre: p.nombre, telefono: p.telefono, correo: p.correo,
      membresia_id: m.id, cargo: m.rol, cargo_nombre: cargo.nombre,
      obra_id: obra.id, obra_nombre: obra.nombre, version_politica: d.politica.version,
      pide_codigo_turno: Boolean(t.pide_codigo_turno),
    }),
  };
}

/** Herramientas que se le pueden ofrecer al modelo para este cargo (nada más). */
export function herramientasPermitidas(ctx, d = datos()) {
  const pol = d.politica, set = new Set(pol.tipos.seguridad.herramientas); // C0 siempre
  for (const [tipo, nivel] of Object.entries(pol.cargos[ctx?.cargo]?.permisos || {})) {
    if (nivel && nivel !== '—' && pol.tipos[tipo]) for (const h of pol.tipos[tipo].herramientas) set.add(h);
  }
  return set;
}

export function tiposPermitidos(ctx, d = datos()) {
  return Object.keys(d.politica.tipos).filter((t) => decidir(ctx, t, 'whatsapp', d).decision !== 'denegada');
}

/**
 * ¿Puede este contexto recibir un dato de `tipo` por `canal`?
 * → { decision: 'permitida' | 'solo_whatsapp' | 'denegada', clase, texto?, regla }
 */
export function decidir(ctx, tipo, canal = 'radio', d = datos()) {
  const pol = d.politica, def = pol.tipos[tipo];
  if (!ctx || !ctx.cargo) return { decision: 'denegada', regla: 'sin_contexto', texto: TARJETA_NO_VALIDA };
  if (!def) return { decision: 'denegada', regla: 'tipo_desconocido', texto: 'Eso no lo manejo. Pregúntale al jefe de terreno.' };
  const clase = pol.clases[def.clase] || {};
  if (clase.siempre_pasa) return { decision: 'permitida', clase: def.clase, regla: 'C0_siempre_pasa' };
  const nivel = pol.cargos[ctx.cargo]?.permisos?.[tipo];
  if (!nivel || nivel === '—') {
    return { decision: 'denegada', clase: def.clase, regla: 'denegacion_por_defecto', texto: `Eso no lo puedo contar con tu cargo. Pregúntale a ${pol.quien_ve[tipo] || 'tu jefe de terreno'}.` };
  }
  if (clase.voz === false && canal === 'radio') return { decision: 'solo_whatsapp', clase: def.clase, regla: `${def.clase}_sin_voz`, texto: 'Te lo mando al WhatsApp.' };
  return { decision: 'permitida', clase: def.clase, regla: `celda_${nivel}` };
}

/** Quita campos prohibidos antes de que el dato llegue al modelo o a la voz. */
export function filtrarCampos(tipo, fila, d = datos()) {
  const prohibidos = d.politica.tipos[tipo]?.campos_prohibidos || [];
  return Object.fromEntries(Object.entries(fila).filter(([k]) => !prohibidos.some((p) => k.includes(p))));
}

/** Administrador de obra activo de una obra (destino de llamadas graves). */
export function administradorDeObra(obraId, d = datos()) {
  const m = d.personas.membresias.find((x) => x.obra_id === obraId && x.rol === 'administrador_obra' && x.estado === 'activa');
  if (!m) return null;
  const p = d.personas.personas.find((x) => x.id === m.persona_id);
  return p ? { ...p, cargo: 'administrador_obra', cargo_nombre: 'Administrador de obra' } : null;
}
