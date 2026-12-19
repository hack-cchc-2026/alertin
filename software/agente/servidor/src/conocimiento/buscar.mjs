// Recuperación del conocimiento base del agente: BM25 en proceso sobre conocimiento/indice.json (lo arma
// `npm run conocimiento` desde los documentos del repo). Sin servicio externo. Lo que devuelve es DATO con su fuente:
// entra al modelo delimitado en <conocimiento> y nunca cambia permisos ni herramientas (reglas 1, 11 y 12).
import fs from 'node:fs';
import path from 'node:path';
import { tokens } from './texto.mjs';

export const RUTA_INDICE = path.resolve(import.meta.dirname, '..', '..', '..', 'conocimiento', 'indice.json');
let idx;

export function cargarIndice(ruta = RUTA_INDICE) {
  if (idx && idx.ruta === ruta) return idx;
  let datos = { fragmentos: [], generado: null };
  try { datos = JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { /* sin índice: el agente sigue sin conocimiento */ }
  const docs = datos.fragmentos.map((f) => { const t = [...tokens(f.titulo), ...tokens(f.titulo), ...tokens(f.texto)]; const tf = new Map(); for (const x of t) tf.set(x, (tf.get(x) || 0) + 1); return { f, tf, n: t.length }; });
  const df = new Map();
  for (const d of docs) for (const x of d.tf.keys()) df.set(x, (df.get(x) || 0) + 1);
  const prom = docs.reduce((a, d) => a + d.n, 0) / (docs.length || 1);
  idx = { ruta, docs, df, prom, generado: datos.generado, total: docs.length };
  return idx;
}

/** Los k fragmentos más parecidos a la consulta: [{ fuente, titulo, texto, puntaje }]. */
export function buscarConocimiento(consulta, { k = 4, ruta } = {}) {
  const I = cargarIndice(ruta);
  const q = [...new Set(tokens(consulta))];
  if (!q.length || !I.total) return [];
  const N = I.total, k1 = 1.2, b = 0.75;
  const res = [];
  for (const d of I.docs) {
    let s = 0;
    for (const t of q) {
      const f = d.tf.get(t); if (!f) continue;
      const idf = Math.log(1 + (N - I.df.get(t) + 0.5) / (I.df.get(t) + 0.5));
      s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.n / I.prom));
    }
    if (s > 0) res.push({ ...d.f, puntaje: Number(s.toFixed(3)) });
  }
  return res.sort((a, b2) => b2.puntaje - a.puntaje).slice(0, k);
}

/** Bloque para el prompt: cada fragmento con su fuente, delimitado, con «<» neutralizado (no puede cerrar la etiqueta). */
export function bloqueConocimiento(frags) {
  if (!frags.length) return '';
  const limpio = (s) => String(s).replace(/</g, '‹');
  return frags.map((f) => `<fragmento fuente="${limpio(f.fuente).replace(/"/g, "'")}">\n${limpio(f.texto)}\n</fragmento>`).join('\n');
}
