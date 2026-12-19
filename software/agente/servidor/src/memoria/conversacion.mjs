// Memoria de conversación por persona (WhatsApp): últimos turnos + un resumen corto. Clave = hash del teléfono y la obra
// (nunca el teléfono). Vence a los RETENCION_DIAS (30 por defecto): en la nube con el vencimiento del propio almacén.
// Lo que guarda es lo que la persona ya escribió y lo que Alertín respondió, recortado. Se ve y se borra en /memoria.
import { almacen, claveSegura } from '../almacen.mjs';
import { cfg } from '../config.mjs';
import { sinDatosPersonales } from '../conocimiento/texto.mjs';

export const MAX_TURNOS = 10;
const MAX_CHARS = 600;
const claveDe = (ctx) => `memoria/conversacion/${claveSegura(`${ctx?.obra_id}:${ctx?.telefono || ctx?.persona_id}`)}.json`;
const vacia = (ctx) => ({ cargo: ctx?.cargo_nombre || null, obra: ctx?.obra_id || null, resumen: '', turnos: [], actualizado: null });

export async function leerConversacion(ctx) {
  const m = await almacen.leer(claveDe(ctx)).catch(() => null);
  if (!m) return vacia(ctx);
  const corte = Date.now() - cfg.retencionDias * 864e5;
  m.turnos = (m.turnos || []).filter((t) => Date.parse(t.t) >= corte);
  return m;
}

/** Agrega un turno (usuario + Alertín). Lo que sale de la ventana se resume en una línea por turno, sin datos personales. */
export async function anotarTurno(ctx, { usuario, alertin, tipo = null }) {
  const m = await leerConversacion(ctx);
  m.cargo = ctx?.cargo_nombre || m.cargo;
  m.turnos.push({ t: new Date().toISOString(), usuario: sinDatosPersonales(String(usuario || '').slice(0, MAX_CHARS)), alertin: sinDatosPersonales(String(alertin || '').slice(0, MAX_CHARS)), tipo });
  while (m.turnos.length > MAX_TURNOS) {
    const viejo = m.turnos.shift();
    m.resumen = `${m.resumen}\n- ${viejo.t.slice(0, 10)}: pidió «${viejo.usuario.slice(0, 80)}»${viejo.tipo ? ` (${viejo.tipo})` : ''}`.trim().split('\n').slice(-8).join('\n');
  }
  m.actualizado = new Date().toISOString();
  await almacen.escribir(claveDe(ctx), m, { ttlDias: cfg.retencionDias }).catch(() => {});
  return m;
}

export async function borrarConversacion(ctx) { await almacen.borrar(claveDe(ctx)).catch(() => {}); }
export async function borrarConversacionPorId(id) {
  if (!/^[0-9a-f]{20}$/.test(String(id))) return false;
  await almacen.borrar(`memoria/conversacion/${id}.json`).catch(() => {});
  return true;
}

/** Para el panel: lista sin teléfonos (id = hash), cargo, cuántos turnos y fecha. */
export async function listarConversaciones() {
  const out = [];
  for (const { clave } of await almacen.listar('memoria/conversacion/').catch(() => [])) {
    const m = await almacen.leer(clave).catch(() => null);
    if (m) out.push({ id: clave.split('/').pop().replace('.json', ''), cargo: m.cargo, obra: m.obra, turnos: m.turnos?.length || 0, actualizado: m.actualizado });
  }
  return out;
}

/** Historial para el modelo (rol user/assistant), sin datos personales. */
export function historialModelo(m) {
  return (m?.turnos || []).flatMap((t) => [{ role: 'user', content: t.usuario }, { role: 'assistant', content: t.alertin }]);
}
