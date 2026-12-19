// Sube las plantas del modelo BIM de la sede al almacén PRIVADO de la nube (Vercel Blob del proyecto alertin-agente).
// Nunca al repo público. Sube solo <CÓDIGO>.png, catalogo.json y pilares.json; jamás reemplazos.json ni marcas/.
//   PLANOS_BIM_DIR=/ruta/a/planos-bim BLOB_READ_WRITE_TOKEN=… node scripts/subir-planos-bim.mjs
// (el token se saca con `vercel env pull` en software/agente; no se imprime ni se guarda en el repo)
import fs from 'node:fs';
import path from 'node:path';

process.env.ALMACEN = 'nube';
const { almacen } = await import('../src/almacen.mjs');
const dir = (process.env.PLANOS_BIM_DIR || '').trim();
if (!dir || !fs.existsSync(path.join(dir, 'catalogo.json'))) { console.error('Falta PLANOS_BIM_DIR con catalogo.json'); process.exit(1); }
if (!(process.env.BLOB_READ_WRITE_TOKEN || '').trim()) { console.error('Falta BLOB_READ_WRITE_TOKEN'); process.exit(1); }
const catalogo = JSON.parse(fs.readFileSync(path.join(dir, 'catalogo.json'), 'utf8'));
let n = 0;
for (const codigo of Object.keys(catalogo.pisos)) {
  const f = path.join(dir, `${codigo}.png`);
  if (!/^[A-Z]{1,2}\d{0,2}$/.test(codigo) || !fs.existsSync(f)) { console.log(`  sin imagen: ${codigo}`); continue; }
  await almacen.escribirBinario(`planos-bim/${codigo.toLowerCase()}.png`, fs.readFileSync(f), { tipo: 'image/png', ttlDias: 0 });
  n++;
}
await almacen.escribir('planos-bim/catalogo.json', catalogo);
if (fs.existsSync(path.join(dir, 'pilares.json'))) await almacen.escribir('planos-bim/pilares.json', JSON.parse(fs.readFileSync(path.join(dir, 'pilares.json'), 'utf8')));
console.log(`${n} plantas + catálogo${fs.existsSync(path.join(dir, 'pilares.json')) ? ' + pilares' : ''} en el almacén privado`);
