// Anotación LOCAL sobre una lámina (modo simulado o respaldo si la plataforma BIM no responde).
// Toma el SVG de la lámina, lee su cuadrícula (letras y números del borde o de los ejes), dibuja la marca en el cruce
// pedido con el texto y una franja «pendiente de validar», y la deja en salida/anotaciones/<id>.svg (+ .png si el PC
// puede convertir: sips en macOS o rsvg-convert en Linux). Nunca toca la lámina original del repo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { DIR_PLANOS } from '../datos.mjs';
import { cfg } from '../config.mjs';
import { almacen, tipoAlmacen } from '../almacen.mjs';

const exec = promisify(execFile);
const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
export const dirAnotaciones = () => path.join(cfg.dirSalida, 'anotaciones');
const revisiones = new Map(); // lámina → contador de anotaciones locales (R03-A1, R03-A2…); en la nube, en el almacén
const FUENTES = path.resolve(import.meta.dirname, '..', '..', 'fuentes');
const enNube = () => tipoAlmacen() === 'nube';

/** Contador de revisiones locales por lámina (en la nube lo comparten todas las instancias). */
async function siguienteRevision(codigo) {
  let n = (revisiones.get(codigo) || 0) + 1;
  if (enNube()) {
    const k = `anotaciones/contador/${codigo.toLowerCase()}.json`;
    const v = await almacen.leer(k).catch(() => null);
    n = Math.max(n, (v?.n || 0) + 1);
    await almacen.escribir(k, { n }).catch(() => {});
  }
  revisiones.set(codigo, n);
  return n;
}

/** Imagen de una anotación (png|svg) por id: del disco de esta instancia o, en la nube, del almacén. */
export async function leerAnotacion(id, ext) {
  const f = path.join(dirAnotaciones(), `${id}.${ext}`);
  if (fs.existsSync(f)) return fs.readFileSync(f);
  if (enNube()) return almacen.leerBinario(`anotaciones/${id}.${ext}`).catch(() => null);
  return null;
}

/** SVG → PNG en proceso con resvg y la tipografía libre del repo (fuentes/, OFL). Sirve en Vercel, sin binarios. */
async function aPngResvg(svgFile, pngFile) {
  try {
    const { Resvg } = await import('@resvg/resvg-js');
    const fontFiles = ['Montserrat-Regular.ttf', 'Montserrat-Bold.ttf'].map((f) => path.join(FUENTES, f)).filter((f) => fs.existsSync(f));
    const r = new Resvg(fs.readFileSync(svgFile, 'utf8'), { fitTo: { mode: 'width', value: 2400 }, background: '#ffffff', font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Montserrat' } });
    fs.writeFileSync(pngFile, r.render().asPng());
    return fs.statSync(pngFile).size > 1000;
  } catch { return false; }
}

/** SVG de la lámina vigente (por código y revisión) o null. */
export function svgLamina(codigo, revision) {
  const f = path.join(DIR_PLANOS, `${codigo}-rev${revision}.svg`);
  return fs.existsSync(f) ? f : null;
}

/** Cuadrícula de un SVG: { letras: {A: coord}, numeros: {1: coord}, ejeLetras: 'x'|'y', ancho, alto }. */
export function grillaDeSvg(svg) {
  const vb = (svg.match(/viewBox="([\d.\s-]+)"/) || [])[1]?.trim().split(/\s+/).map(Number) || [0, 0, 1000, 1000];
  const letras = {}, numeros = {}, posL = [], posN = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>\s*([A-Z]|\d{1,2})\s*<\/text>/g)) {
    const x = Number((m[1].match(/\bx="([\d.-]+)"/) || [])[1]);
    const y = Number((m[1].match(/\by="([\d.-]+)"/) || [])[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const k = m[2];
    if (/^\d+$/.test(k)) { if (!(k in numeros)) { numeros[k] = { x, y }; posN.push({ x, y }); } }
    else if (!(k in letras)) { letras[k] = { x, y }; posL.push({ x, y }); }
  }
  // Solo los rótulos del marco o de los ejes: los números comparten la misma fila (o columna) y las letras también.
  // Así la escala gráfica (0, 4, 8, 16, 20…) no se confunde con ejes.
  const moda = (arr) => { const n = new Map(); for (const v of arr) n.set(v, (n.get(v) || 0) + 1); return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const filtrar = (obj, eje) => { const v = moda(Object.values(obj).map((p) => Math.round(p[eje]))); for (const [k, p] of Object.entries(obj)) if (Math.round(p[eje]) !== v) delete obj[k]; };
  const filaN = posN.length && (Math.max(...posN.map((p) => p.y)) - Math.min(...posN.map((p) => p.y)) > Math.max(...posN.map((p) => p.x)) - Math.min(...posN.map((p) => p.x))) ? 'x' : 'y';
  filtrar(numeros, filaN); filtrar(letras, filaN === 'y' ? 'x' : 'y');
  posL.length = 0; posL.push(...Object.values(letras));
  const rango = (arr, c) => (arr.length ? Math.max(...arr.map((p) => p[c])) - Math.min(...arr.map((p) => p[c])) : 0);
  const ejeLetras = rango(posL, 'y') < rango(posL, 'x') ? 'x' : 'y'; // si las letras van en fila, la letra da la x
  const ejeNumeros = ejeLetras === 'x' ? 'y' : 'x';
  return {
    letras: Object.fromEntries(Object.entries(letras).map(([k, p]) => [k, p[ejeLetras]])),
    numeros: Object.fromEntries(Object.entries(numeros).map(([k, p]) => [k, p[ejeNumeros]])),
    ejeLetras, ancho: vb[2], alto: vb[3],
  };
}

/** Lo que trae la plataforma (`grilla: {letras:[…], numeros:[…]}`) o la del SVG local, como listas. */
export function grillaListas(g) {
  if (!g) return null;
  const L = Array.isArray(g.letras) ? g.letras : Object.keys(g.letras || {});
  const N = Array.isArray(g.numeros) ? g.numeros : Object.keys(g.numeros || {});
  return { letras: L.map((x) => String(x).toUpperCase()), numeros: N.map(String) };
}

export function ejeExiste(g, letra, numero) {
  const l = grillaListas(g);
  if (!l || (!l.letras.length && !l.numeros.length)) return true; // sin grilla conocida: decide la plataforma (422)
  return l.letras.includes(String(letra).toUpperCase()) && l.numeros.includes(String(numero));
}

function partirTexto(t, ancho = 38, max = 3) {
  const out = []; let linea = '';
  for (const p of String(t).split(/\s+/)) {
    if ((linea + ' ' + p).trim().length > ancho) { out.push(linea.trim()); linea = p; } else linea += ' ' + p;
    if (out.length === max) break;
  }
  if (out.length < max && linea.trim()) out.push(linea.trim());
  return out;
}

async function aPng(svgFile, pngFile) {
  const intentos = process.platform === 'darwin'
    ? [['sips', ['-s', 'format', 'png', '-Z', '2400', svgFile, '--out', pngFile]]]
    : [['rsvg-convert', ['-w', '2400', '-o', pngFile, svgFile]]];
  for (const [bin, args] of intentos) {
    try { await exec(bin, args, { timeout: 10_000 }); if (fs.existsSync(pngFile) && fs.statSync(pngFile).size > 1000) return true; } catch { /* sigue */ }
  }
  return aPngResvg(svgFile, pngFile);
}

/**
 * Dibuja la anotación. → { ok, id, revision, svg, png|null, coords } o { ok:false, motivo }.
 * `quien` es el cargo (nunca nombre ni teléfono en la lámina).
 */
export async function anotarLocal({ codigo, revision, eje_letra, eje_numero, texto, quien, convertir = true }) {
  const fuente = svgLamina(codigo, revision);
  if (!fuente) return { ok: false, motivo: 'sin_svg_local' };
  const svg = fs.readFileSync(fuente, 'utf8');
  const g = grillaDeSvg(svg);
  const L = String(eje_letra).toUpperCase(), N = String(eje_numero);
  if (!(L in g.letras) || !(N in g.numeros)) return { ok: false, motivo: 'eje_inexistente', grilla: grillaListas(g) };
  const x = g.ejeLetras === 'x' ? g.letras[L] : g.numeros[N];
  const y = g.ejeLetras === 'x' ? g.numeros[N] : g.letras[L];
  const k = g.ancho / 841; // escala respecto de un A1 en mm
  const n = await siguienteRevision(codigo);
  const rev = `${revision}-A${n}`;
  const id = crypto.randomBytes(8).toString('hex');
  const lineas = partirTexto(texto);
  const bw = 230 * k, bh = (22 + lineas.length * 12) * k;
  const bx = Math.min(x + 16 * k, g.ancho - bw - 10 * k), by = Math.max(y - bh - 16 * k, 10 * k);
  const hora = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  const capa = [
    `<g id="anotacion-alertin" font-family="Helvetica, Arial, sans-serif">`,
    `<circle cx="${x}" cy="${y}" r="${10 * k}" fill="none" stroke="#e4002b" stroke-width="${2.2 * k}"/>`,
    `<line x1="${x}" y1="${y}" x2="${bx}" y2="${by + bh}" stroke="#e4002b" stroke-width="${1.2 * k}"/>`,
    `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${3 * k}" fill="#fff3cd" stroke="#e4002b" stroke-width="${1.2 * k}"/>`,
    `<text x="${bx + 6 * k}" y="${by + 11 * k}" font-size="${7 * k}" font-weight="bold" fill="#e4002b">Anotación · eje ${xml(L)}-${xml(N)} · rev. ${xml(rev)}</text>`,
    ...lineas.map((l, i) => `<text x="${bx + 6 * k}" y="${by + (23 + i * 12) * k}" font-size="${8 * k}" fill="#1b2a3a">${xml(l)}</text>`),
    `<text x="${bx + 6 * k}" y="${by + bh - 4 * k}" font-size="${5 * k}" fill="#6b7785">${xml(`${quien} · ${hora} · pendiente de validar por una persona`)}</text>`,
    `</g>`,
  ].join('');
  const salida = svg.replace(/<\/svg>\s*$/, `${capa}</svg>`);
  fs.mkdirSync(dirAnotaciones(), { recursive: true });
  const svgOut = path.join(dirAnotaciones(), `${id}.svg`);
  fs.writeFileSync(svgOut, salida);
  const pngOut = path.join(dirAnotaciones(), `${id}.png`);
  const png = convertir ? await aPng(svgOut, pngOut) : false;
  if (enNube()) { // Twilio puede pedir la imagen a otra instancia de la función: queda también en el almacén (2 días)
    await almacen.escribirBinario(`anotaciones/${id}.svg`, Buffer.from(salida), { tipo: 'image/svg+xml', ttlDias: 2 }).catch(() => {});
    if (png) await almacen.escribirBinario(`anotaciones/${id}.png`, fs.readFileSync(pngOut), { tipo: 'image/png', ttlDias: 2 }).catch(() => {});
  }
  return { ok: true, id, revision: rev, svg: svgOut, png: png ? pngOut : null, coords: { x, y } };
}
