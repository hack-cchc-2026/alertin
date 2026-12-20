// Plantas del modelo BIM de la sede (31 niveles, rev. R03) y nubes de revisión sobre pilares (traído del bot del PC).
// Las PNG NO están en el repo público: en el PC se leen de PLANOS_BIM_DIR (la carpeta planos-bim/ del bot, fuera de git);
// en la nube, del almacén privado (`npm run subir-planos-bim` las sube una vez; el rótulo de origen ya viene reemplazado).
// Twilio las baja por un enlace /plano/<id>.png con id aleatorio de 36 caracteres que se crea solo al mandarlas a un
// número acreditado y vence a los 15 minutos. Es el RESPALDO: si la plataforma de planos responde, manda la plataforma.
// Las nubes se dibujan sobre una COPIA (franja «propuesta · borrador · no escrita en la plataforma»): reglas 6 y 7.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { cfg } from './config.mjs';
import { almacen, tipoAlmacen } from './almacen.mjs';

const FUENTES = path.resolve(import.meta.dirname, '..', 'fuentes');
const VIGENCIA_ENLACE_MS = 15 * 60 * 1000;
const dirLocal = () => (process.env.PLANOS_BIM_DIR || '').trim();
// En la nube (y en las pruebas, almacén en memoria) las plantas y los pilares se leen del almacén.
const enNube = () => tipoAlmacen() === 'nube' || tipoAlmacen() === 'memoria';
let cache = null;

/** Catálogo { revision, fecha, rotulo, pisos: { P04: { nombre, descripcion, elevacion } } } y pilares por nivel. */
export async function catalogoBim() {
  if (cache && Date.now() - cache.t < 10 * 60 * 1000) return cache;
  let catalogo = null, pilares = {};
  const d = dirLocal();
  if (d && fs.existsSync(path.join(d, 'catalogo.json'))) {
    catalogo = JSON.parse(fs.readFileSync(path.join(d, 'catalogo.json'), 'utf8'));
    try { pilares = JSON.parse(fs.readFileSync(path.join(d, 'pilares.json'), 'utf8')); } catch { /* sin pilares */ }
  } else if (enNube()) {
    catalogo = await almacen.leer('planos-bim/catalogo.json').catch(() => null);
    pilares = (await almacen.leer('planos-bim/pilares.json').catch(() => null)) || {};
  }
  cache = { t: Date.now(), catalogo: catalogo || { pisos: {} }, pilares: pilares && typeof pilares === 'object' ? pilares : {} };
  return cache;
}
export const _olvidarCatalogo = () => { cache = null; };

/** piso 4 → P04 · piso -1 → S01 · «AZ», «PM», «P04» tal cual si existen. */
export function codigoBim(catalogo, { piso = null, codigo = null } = {}) {
  const c = String(codigo || '').toUpperCase().replace(/-/g, '');
  if (c && catalogo.pisos[c]) return c;
  if (piso == null || !Number.isFinite(Number(piso))) return null;
  const n = Number(piso);
  const k = n < 0 ? `S${String(-n).padStart(2, '0')}` : `P${String(n).padStart(2, '0')}`;
  return catalogo.pisos[k] ? k : null;
}

export function rotuloBim(catalogo, codigo) {
  const p = catalogo.pisos[codigo];
  return `Lámina ${codigo} · ${p.nombre} · ${p.descripcion} · NPT ${p.elevacion} · modelo BIM de la sede, rev. ${catalogo.revision} (${catalogo.fecha}). Modelo de referencia, no as-built`;
}

async function pngBim(codigo) {
  if (!/^[A-Z]{1,2}\d{0,2}$/.test(codigo)) return null;
  const d = dirLocal();
  if (d && fs.existsSync(path.join(d, `${codigo}.png`))) return fs.readFileSync(path.join(d, `${codigo}.png`));
  return enNube() ? almacen.leerBinario(`planos-bim/${codigo.toLowerCase()}.png`).catch(() => null) : null;
}

/** Crea el enlace temporal para que Twilio baje la imagen. → URL pública o null. */
async function enlace(destino) {
  if (!cfg.urlPublica) return null;
  const id = crypto.randomBytes(18).toString('hex');
  await almacen.escribir(`planos-bim/enlaces/${id}.json`, { ...destino, vence: Date.now() + VIGENCIA_ENLACE_MS }, { ttlDias: 1 });
  return `${cfg.urlPublica}/plano/${id}.png`;
}

/** Lo que sirve GET /plano/<id>.png (36 hex). null si no existe o venció. */
export async function imagenDeEnlace(id) {
  if (!/^[0-9a-f]{36}$/.test(String(id))) return null;
  const e = await almacen.leer(`planos-bim/enlaces/${id}.json`).catch(() => null);
  if (!e || e.vence < Date.now()) return null;
  if (e.marca) return almacen.leerBinario(`planos-bim/marcas/${e.marca}.png`).catch(() => null);
  return pngBim(e.codigo);
}

/** Planta BIM para un piso o código. → { ok, codigo, revision, rotulo, mediaUrl } o { ok:false } */
export async function plantaBim({ piso = null, codigo = null } = {}) {
  const { catalogo } = await catalogoBim();
  const k = codigoBim(catalogo, { piso, codigo });
  if (!k) return { ok: false, motivo: 'sin_planta' };
  if (!(await pngBim(k))) return { ok: false, motivo: 'sin_imagen' };
  return { ok: true, codigo: k, revision: catalogo.revision, rotulo: rotuloBim(catalogo, k), mediaUrl: await enlace({ codigo: k }) };
}

const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
const limpiarNota = (t) => String(t || '').replace(/[^\p{L}\p{N} .,;:()°/+-]/gu, '').trim().slice(0, 60);

/**
 * Nubes de revisión sobre una copia de la planta (máx. 3, mismo nivel, pilares validados contra pilares.json).
 * → { ok, nivel, lista, mediaUrl } o { ok:false, motivo }
 */
export async function marcarNubes(nubes, autorCargo) {
  const { catalogo, pilares } = await catalogoBim();
  const nivel = nubes?.[0]?.nivel;
  if (!nivel || !catalogo.pisos[nivel]) return { ok: false, motivo: 'nivel_desconocido' };
  const lista = nubes.filter((n) => n.nivel === nivel).slice(0, 3).map((n) => ({ c: (pilares[nivel] || []).find((x) => x.id === n.pilar), nota: limpiarNota(n.nota) })).filter((x) => x.c);
  if (!lista.length) return { ok: false, motivo: 'pilar_desconocido' };
  const base = await pngBim(nivel);
  if (!base) return { ok: false, motivo: 'sin_imagen' };
  const ancho = base.readUInt32BE(16), alto = base.readUInt32BE(20); // cabecera IHDR del PNG
  const k = ancho / 841, R = '#d61f26';
  const hora = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  const pie = `PROPUESTA DE ALERTÍN · BORRADOR · ${hora} · pedida por ${autorCargo} · no escrita en la plataforma de planos`;
  const capas = lista.map(({ c, nota }, i) => {
    const cx = c.x_mm * k, cy = c.y_mm * k, r = 9 * k, n = 14;
    let d = '';
    for (let j = 0; j < n; j++) {
      const a0 = (2 * Math.PI * j) / n, a1 = (2 * Math.PI * (j + 1)) / n;
      const ax = cx + r * Math.cos(a0), ay = cy + r * Math.sin(a0), bx = cx + r * Math.cos(a1), by = cy + r * Math.sin(a1);
      const rr = Math.hypot(bx - ax, by - ay) / 2;
      d += `${j ? '' : `M${ax.toFixed(1)},${ay.toFixed(1)} `}A${rr.toFixed(1)},${rr.toFixed(1)} 0 0 1 ${bx.toFixed(1)},${by.toFixed(1)} `;
    }
    const lado = cx > ancho * 0.2 ? -1 : 1, tx = cx + lado * 30 * k, ty = cy - 18 * k;
    const texto = `${i + 1}. Pilar ${c.id}: ${nota}`.slice(0, 90), w = texto.length * 2.6 * k + 4 * k, h = 7 * k;
    const x0 = lado > 0 ? tx : tx - w;
    return `<path d="${d}" fill="none" stroke="${R}" stroke-width="${Math.max(4, 0.7 * k)}"/>`
      + `<line x1="${cx + lado * r * 0.75}" y1="${cy - r * 0.75}" x2="${tx}" y2="${ty}" stroke="${R}" stroke-width="${Math.max(3, 0.5 * k)}"/>`
      + `<rect x="${x0}" y="${ty - h}" width="${w}" height="${h}" fill="#fff" stroke="${R}" stroke-width="${Math.max(3, 0.5 * k)}"/>`
      + `<text x="${x0 + 2 * k}" y="${ty - 1.8 * k}" font-family="Montserrat" font-weight="bold" font-size="${4.2 * k}" fill="${R}">${xml(texto)}</text>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">`
    + `<image width="${ancho}" height="${alto}" href="data:image/png;base64,${base.toString('base64')}"/>${capas}`
    + `<rect x="${12 * k}" y="${12 * k}" width="${pie.length * 2.55 * k + 6 * k}" height="${9 * k}" fill="${R}"/>`
    + `<text x="${15 * k}" y="${18.6 * k}" font-family="Montserrat" font-weight="bold" font-size="${4.2 * k}" fill="#fff">${xml(pie)}</text></svg>`;
  const { Resvg } = await import('@resvg/resvg-js');
  const fontFiles = ['Montserrat-Regular.ttf', 'Montserrat-Bold.ttf'].map((f) => path.join(FUENTES, f)).filter((f) => fs.existsSync(f));
  const png = new Resvg(svg, { font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Montserrat' } }).render().asPng();
  const marca = `${nivel.toLowerCase()}-${crypto.randomBytes(6).toString('hex')}`;
  await almacen.escribirBinario(`planos-bim/marcas/${marca}.png`, png, { tipo: 'image/png', ttlDias: 2 });
  return { ok: true, nivel, lista: lista.map(({ c, nota }) => ({ pilar: c.id, junto_a: c.junto_a || null, nota })), mediaUrl: await enlace({ marca }), bytes: png.length };
}

/** Líneas para el prompt cuando preguntan por pilares o nubes (ids y recinto más cercano). */
export async function listaPilares() {
  const { pilares, catalogo } = await catalogoBim();
  const grupos = new Map();
  for (const [niv, ps] of Object.entries(pilares)) {
    if (!ps.length) continue;
    const k = ps.map((c) => `${c.id} (${c.junto_a || 's/r'})`).join(', ');
    grupos.set(k, [...(grupos.get(k) || []), niv]);
  }
  return { niveles: Object.keys(catalogo.pisos).join(', '), pilares: [...grupos].map(([k, ns]) => `${ns.join('/')}: ${k}`).join('\n') };
}

/** Pieza «catálogo de pilares» del semáforo: ¿están las plantas y pilares.json en el almacén? Solo lectura. */
export async function estadoPilares() {
  _olvidarCatalogo();
  const { catalogo, pilares } = await catalogoBim();
  const plantas = Object.keys(catalogo.pisos || {}).length;
  const niveles = Object.entries(pilares).filter(([, ps]) => Array.isArray(ps) && ps.length);
  const total = niveles.reduce((n, [, ps]) => n + ps.length, 0);
  const ok = plantas > 0 && total > 0;
  return { ok, plantas, niveles: niveles.length, pilares: total, motivo: ok ? null : plantas ? 'falta planos-bim/pilares.json: correr npm run subir-planos-bim' : 'faltan las plantas y pilares.json: correr npm run subir-planos-bim' };
}
