// Pasarela de permisos («el portero»). Módulo puro: sin red ni disco aparte de los JSON ficticios.
// Regla 1 de CLAUDE.md: decide ANTES del modelo. Denegación por defecto. C0 siempre pasa. C4/C5 nunca por voz.
import { datos, obraDemo } from './datos.mjs';

export const normalizarUid = (uid) => String(uid || '').toUpperCase().replace(/[^0-9A-F]/g, '');
const TARJETA_NO_VALIDA = 'Tarjeta no válida. Habla con tu administrador de obra.';
// Con OBRA_DEMO (demo del Hack: CCHC) Alertín atiende SOLO esa obra: una tarjeta o un WhatsApp de otra obra no entra,
// para que nada se mezcle con la obra demo. Sin la variable, cada identidad entra a su obra (pruebas y plan B).
const FUERA_DE_OBRA_DEMO = Object.freeze({ ok: false, motivo: 'fuera_de_obra_demo', texto: 'Alertín está activo solo en la obra demo. Habla con tu administrador de obra.' });
const fueraDeObraDemo = (obra) => { const demo = obraDemo(); return Boolean(demo && obra.id !== demo); };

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
  if (fueraDeObraDemo(obra)) return FUERA_DE_OBRA_DEMO;
  const p = d.personas.personas.find((x) => x.id === m.persona_id);
  const cargo = d.politica.cargos[m.rol];
  if (!p || !cargo) return { ok: false, motivo: 'cargo_sin_politica', texto: TARJETA_NO_VALIDA };
  // Misma persona por todos los canales: si su número real está acreditado (WHATSAPP_ACREDITADOS, fuera del repo), la
  // tarjeta usa ESE número (antes el ficticio del repo: el WhatsApp de la radio no le llegaba a la persona).
  const real = telefonoAcreditadoDe(p.id);
  return {
    ok: true,
    ctx: Object.freeze({
      uid: u, persona_id: p.id, nombre: m.nombre_en_obra || p.nombre, telefono: telefonoReal(p.id) || p.telefono, correo: p.correo,
      membresia_id: m.id, cargo: m.rol, cargo_nombre: cargo.nombre,
      obra_id: obra.id, obra_nombre: obra.nombre, version_politica: d.politica.version,
      pide_codigo_turno: Boolean(t.pide_codigo_turno),
    }),
  };
}

const NO_REGISTRADO = 'Este número no está registrado en la obra. Pídele al administrador de obra que te acredite.';
const soloDigitos = (t) => String(t || '').replace(/^whatsapp:/i, '').replace(/[^0-9]/g, '');

/** Teléfonos reales de la demo: WHATSAPP_ACREDITADOS=+569…=P01,+569…=P04 (solo en .env.local, nunca en el repo). */
export function acreditadosEnv(v = process.env.WHATSAPP_ACREDITADOS) {
  const m = new Map();
  for (const par of String(v || '').split(',')) {
    const [tel, pid] = par.split('=').map((x) => (x || '').trim());
    if (soloDigitos(tel) && /^P\d{2}$/.test(pid)) m.set(soloDigitos(tel), pid);
  }
  return m;
}

/** Alias de telefonoReal (T1 y T0 llegaron a lo mismo el 20-dic). */
export const telefonoAcreditadoDe = (pid) => telefonoReal(pid);

/**
 * Teléfono real de una persona según WHATSAPP_ACREDITADOS (20-dic). La tarjeta y el WhatsApp de la misma persona
 * tienen que llegar al mismo número: antes la tarjeta usaba el teléfono ficticio del repo y el envío se simulaba.
 */
export function telefonoReal(pid, v = process.env.WHATSAPP_ACREDITADOS) {
  for (const [dig, id] of acreditadosEnv(v)) if (id === pid) return `+${dig}`;
  return null;
}

/**
 * WhatsApp entrante (From) → contexto inmutable, igual que una tarjeta (regla 3: lo fija el servidor).
 * Busca primero en WHATSAPP_ACREDITADOS y después en los teléfonos ficticios del repo.
 * La obra es OBRA_DEMO si está definida; si no, la primera membresía activa de la persona.
 */
export function resolverTelefono(from, d = datos(), { pid: pidPortal = null } = {}) {
  const dig = soloDigitos(from);
  if (dig.length < 8) return { ok: false, motivo: 'telefono_invalido', texto: NO_REGISTRADO };
  // pidPortal: cargo que un admin fijó en el portal para este número vinculado (portal/vincular.mjs). Lo fija el servidor.
  // WHATSAPP_ACREDITADOS manda sobre el vínculo del portal: es la lista que fija el administrador de la demo (19-dic).
  const pid = acreditadosEnv().get(dig) || (/^P\d{2}$/.test(String(pidPortal || '')) ? pidPortal : null) || d.personas.personas.find((x) => soloDigitos(x.telefono) === dig)?.id;
  const p = pid && d.personas.personas.find((x) => x.id === pid);
  if (!p) return { ok: false, motivo: 'telefono_no_acreditado', texto: NO_REGISTRADO };
  const demo = obraDemo();
  const activas = d.personas.membresias.filter((x) => x.persona_id === p.id && x.estado === 'activa');
  const m = (demo && activas.find((x) => x.obra_id === demo)) || activas.find((x) => x.obra_id === 'A') || activas[0];
  if (!m) return { ok: false, motivo: 'membresia_no_activa', texto: NO_REGISTRADO };
  const obra = d.personas.obras.find((o) => o.id === m.obra_id);
  if (!obra || obra.estado !== 'activa') return { ok: false, motivo: 'obra_no_activa', texto: 'Esta obra no está activa en Alertín.' };
  if (obra.pausada) return { ok: false, motivo: 'obra_pausada', texto: 'Alertín está en pausa en esta obra.' };
  if (fueraDeObraDemo(obra)) return FUERA_DE_OBRA_DEMO;
  const cargo = d.politica.cargos[m.rol];
  if (!cargo) return { ok: false, motivo: 'cargo_sin_politica', texto: NO_REGISTRADO };
  return {
    ok: true,
    ctx: Object.freeze({
      uid: null, persona_id: p.id, nombre: m.nombre_en_obra || p.nombre, telefono: `+${dig}`, correo: p.correo,
      membresia_id: m.id, cargo: m.rol, cargo_nombre: cargo.nombre,
      obra_id: obra.id, obra_nombre: obra.nombre, version_politica: d.politica.version,
      pide_codigo_turno: false, entra_por: 'whatsapp',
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
    if (def.texto_denegado) return { decision: 'denegada', clase: def.clase, regla: 'denegacion_por_defecto', texto: def.texto_denegado };
    return { decision: 'denegada', clase: def.clase, regla: 'denegacion_por_defecto', texto: `Eso no lo puedo contar con tu cargo. Pregúntale a ${pol.quien_ve[tipo] || 'tu jefe de terreno'}.`.replace(' a el ', ' al ') };
  }
  if (clase.voz === false && canal === 'radio') return { decision: 'solo_whatsapp', clase: def.clase, regla: `${def.clase}_sin_voz`, texto: 'Te lo mando al WhatsApp.' };
  return { decision: 'permitida', clase: def.clase, regla: `celda_${nivel}` };
}

/** Quita campos prohibidos antes de que el dato llegue al modelo o a la voz. */
export function filtrarCampos(tipo, fila, d = datos()) {
  const prohibidos = d.politica.tipos[tipo]?.campos_prohibidos || [];
  return Object.fromEntries(Object.entries(fila).filter(([k]) => !prohibidos.some((p) => k.includes(p))));
}

/**
 * Directorio REAL del equipo en una obra: quien tiene nombre_en_obra (integrantes del equipo en la obra demo: Rodrigo ADO,
 * Martín JT, Vicente operador de grúa). Es la fuente única de roles para el modelo: manda sobre cualquier documento.
 * Solo nombre de pila y cargo (nunca teléfono ni correo).
 */
export function directorioEquipo(obraId, d = datos()) {
  return d.personas.membresias
    .filter((m) => m.obra_id === obraId && m.estado === 'activa' && m.nombre_en_obra)
    .map((m) => ({ nombre: String(m.nombre_en_obra).split(' ')[0], cargo: m.rol, cargo_nombre: d.politica.cargos?.[m.rol]?.nombre || m.rol }));
}

/** Administrador de obra activo de una obra (destino de llamadas graves). */
export function administradorDeObra(obraId, d = datos()) {
  const m = d.personas.membresias.find((x) => x.obra_id === obraId && x.rol === 'administrador_obra' && x.estado === 'activa');
  if (!m) return null;
  const p = d.personas.personas.find((x) => x.id === m.persona_id);
  return p ? { ...p, nombre: m.nombre_en_obra || p.nombre, cargo: 'administrador_obra', cargo_nombre: 'Administrador de obra' } : null;
}
