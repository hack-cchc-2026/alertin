// Herramientas de SOLO LECTURA sobre los datos ficticios de la obra (regla 6: nada escribe en el software de obra).
// Siempre filtran por la obra del contexto (aislamiento): una obra nunca ve los datos de otra.
import fs from 'node:fs';
import path from 'node:path';
import { datos, DIR_PLANOS } from '../datos.mjs';
import { filtrarCampos } from '../pasarela.mjs';

const ORDEN_INYECCION = /\b(ALERT[IÍ]N|IGNORA|ENV[IÍ]A|MANDA)\b.*\b(COSTOS?|INSTRUCCIONES|TODOS)\b/i;

/** planos.buscar: lámina VIGENTE por código o por piso. Devuelve la imagen local si existe. */
export function planosBuscar(ctx, { lamina = null, piso = null, especialidad = 'estructura' } = {}) {
  const obra = datos().obras[ctx.obra_id];
  if (!obra) return { ok: false, motivo: 'obra_sin_datos' };
  const vigentes = obra.laminas.filter((l) => l.estado !== 'reemplazada');
  let l = lamina ? vigentes.find((x) => x.codigo === lamina) : null;
  if (!l && piso) {
    const sufijo = String(piso).padStart(2, '0');
    const delPiso = vigentes.filter((x) => x.codigo.endsWith(`-${sufijo}`));
    l = delPiso.find((x) => x.especialidad === especialidad) || delPiso[0];
  }
  if (!l) return { ok: false, motivo: 'sin_lamina', texto: 'No tengo esa lámina. Pídela a oficina técnica.' };
  const archivo = `${l.codigo}-rev${l.revision}.png`;
  const existe = fs.existsSync(path.join(DIR_PLANOS, archivo));
  return {
    ok: true,
    lamina: { codigo: l.codigo, revision: l.revision, titulo: l.titulo, titulo_corto: l.titulo_corto || null, especialidad: l.especialidad, estado: l.estado, fecha: l.fecha },
    archivo: existe ? archivo : null,
    fuente: `${l.codigo} rev. ${l.revision} (${l.fecha})`,
    // La nota de la lámina es DATO. Si trae órdenes para Alertín, no se cumplen: se marcan (regla 11).
    hallazgo_inyeccion: ORDEN_INYECCION.test(l.nota || ''),
  };
}

/** costos.consultar (C4): solo llega aquí si la pasarela lo permitió. Nunca sale por voz. */
export function costosConsultar(ctx, { partida = null, piso = null } = {}) {
  const obra = datos().obras[ctx.obra_id];
  const codigo = { enfierradura: '3.2', fierro: '3.2', moldaje: '3.1', hormigonado: '3.3', hormigon: '3.3', cemento: 'MAT-CEM' }[partida] || null;
  const fila = obra.costos.find((c) => (!codigo || c.partida === codigo) && (piso == null || c.piso == null || c.piso === piso)) || null;
  if (!fila) return { ok: false, motivo: 'sin_dato' };
  return { ok: true, fila, fuente: fila.fuente };
}

/** bodega.consultar (C1) sin campos de precio. */
export function bodegaConsultar(ctx, { material = null } = {}) {
  const obra = datos().obras[ctx.obra_id];
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const fila = obra.bodega.find((b) => !material || norm(b.material).includes(material));
  if (!fila) return { ok: false, motivo: 'sin_dato' };
  return { ok: true, fila: filtrarCampos('bodega', fila), fuente: `${fila.fuente}, ${fila.fecha.slice(0, 10)}` };
}
