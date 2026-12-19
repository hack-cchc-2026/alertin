// «Esquema» del módulo de cintura: página interactiva dentro de /firmware, generada desde el plano de conexiones.
//   GET /firmware/esquema              la página (HTML con los datos y la lógica incrustados: sin otros pedidos)
//   GET /firmware/esquema/datos.json   el modelo (cables con extremos y trazado) para depurar o reutilizar
//   GET /firmware/esquema/original.jpg la imagen del esquema que dibujó el equipo (versión UDA1334A)
// Protección: la pone firmware/rutas.mjs (loopback o DEMO_TOKEN), igual que /firmware.
// Fuente de verdad: firmware/plano-conexiones.csv. En la nube ese archivo no viaja con la función, así que se usa la copia
// de esta carpeta; test/esquema.test.mjs falla si la copia se desalinea del original.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { construirModelo } from './logica.mjs';

const AQUI = import.meta.dirname;
const CSV_REPO = path.resolve(AQUI, '..', '..', '..', '..', '..', '..', 'firmware', 'plano-conexiones.csv');
const CSV_COPIA = path.join(AQUI, 'plano-conexiones.csv');
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

// Quién puede incrustar la vista de monitor (lo usa también firmware/rutas.mjs).
export const ANCESTROS_MONITOR = 'frame-ancestors https://app.alertin.cl http://localhost:3420 http://localhost:3430';

let cache = null;
/** Modelo del esquema: CSV (del repo si está, si no la copia) + layout. Se rehace si cambia el CSV. */
export function modeloEsquema() {
  const archivo = fs.existsSync(CSV_REPO) ? CSV_REPO : CSV_COPIA;
  const csv = fs.readFileSync(archivo, 'utf8');
  const sha = crypto.createHash('sha256').update(csv).digest('hex');
  const layoutTxt = fs.readFileSync(path.join(AQUI, 'layout.json'), 'utf8');
  if (cache?.sha === sha && cache.layoutTxt === layoutTxt) return cache;
  const layout = JSON.parse(layoutTxt);
  const m = construirModelo(csv, layout);
  cache = { sha, layoutTxt, fuente: archivo === CSV_REPO ? 'firmware/plano-conexiones.csv' : 'copia de firmware/plano-conexiones.csv', layout, ...m };
  return cache;
}

/** Página con el modelo y la lógica incrustados (la CSP no deja cargar scripts de afuera). */
export function paginaEsquema() {
  const m = modeloEsquema();
  const datos = JSON.stringify({ sha: m.sha.slice(0, 12), fuente: m.fuente, layout: m.layout, cables: m.cables, errores: m.errores, avisos: m.avisos })
    .replace(/</g, '\\u003c');
  const logica = fs.readFileSync(path.join(AQUI, 'logica.mjs'), 'utf8').replace(/^export /gm, '');
  return fs.readFileSync(path.join(AQUI, 'pagina.html'), 'utf8')
    .replace('/*__LOGICA__*/', () => logica)
    .replace('"__DATOS__"', () => datos);
}

/** ¿Es una ruta del esquema? (ya autorizada por firmware/rutas.mjs). Devuelve true si la atendió. */
// incrustable: vista de monitor (MONITOR_TOKEN o ?vista=monitor): frame-ancestors con la plataforma en vez de 'none'.
export function rutaEsquema(req, res, p, { incrustable = false } = {}) {
  if (req.method !== 'GET') return false;
  if (p === '/firmware/esquema' || p === '/firmware/esquema/') {
    const csp = incrustable ? CSP.replace("frame-ancestors 'none'", ANCESTROS_MONITOR) : CSP;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
    res.end(paginaEsquema());
    return true;
  }
  if (p === '/firmware/esquema/datos.json') {
    const m = modeloEsquema();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ sha: m.sha, fuente: m.fuente, cables: m.cables, errores: m.errores, avisos: m.avisos }));
    return true;
  }
  if (p === '/firmware/esquema/original.jpg') {
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(path.join(AQUI, 'original-uda1334a.jpg')).pipe(res);
    return true;
  }
  return false;
}
