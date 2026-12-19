// Genera el catálogo completo de conectores para /conectores-obra desde la consola (../frontend):
//   src/lib/demo/catalogo-conectores.json  (nombre, empresa, grupo, acceso y logo de cada conector)
//   public/logos/catalogo/                  (copia de ../frontend/logos)
// Se corre a mano (`npm run catalogo`) cuando cambia la consola; las salidas se versionan para que el build no
// dependa de archivos fuera de app/. Misma clasificación por grupo que frontend/build.py.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const fe = join(app, '..', 'frontend');
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const conn = JSON.parse(readFileSync(join(fe, 'conectores.json'), 'utf8'));
const extras = JSON.parse(readFileSync(join(fe, 'extras.json'), 'utf8'));
const logos = Object.fromEntries(readdirSync(join(fe, 'logos')).map((f) => [basename(f, extname(f)), f]));

const PERSONAS = new Set(['Buk', 'Talana', 'GeoVictoria', 'Rex+']);
const FINANZAS = new Set(['Softland', 'Defontana', 'Nubox', 'SAP', 'Mercado Público']);
const CAMARAS = new Set(['OpenSpace', 'Evercam', 'OxBlue', 'EarthCam', 'DroneDeploy', 'Pix4D', 'SmartRock', 'Maturix']);
const BIM = new Set(['Autodesk APS · ACC', 'Trimble Connect', 'Bentley iTwin', 'Catenda', 'IFC · BCF', 'Dalux']);
function grupo(c) {
  const n = c.n, cats = c.c;
  if (PERSONAS.has(n)) return 'Personas';
  if (FINANZAS.has(n)) return 'Finanzas';
  if (CAMARAS.has(n)) return 'Cámaras';
  if (BIM.has(n)) return 'BIM y planos';
  if (cats[0] === 'Seguridad') return 'Seguridad';
  if (cats[0] === 'Gestión de proyectos y obra') return 'Obra';
  if (cats[0] === 'Digitalización de proyectos' || cats[0] === 'Diseño e ingeniería de proyectos') return 'BIM y planos';
  if (cats[0] === 'Materiales y métodos constructivos') return 'Materiales';
  return 'Inmobiliario';
}

const out = [];
for (const x of extras) {
  out.push({ id: slug(x.n), n: x.n, e: x.e || '', g: x.grupo === 'dispositivo' ? 'Dispositivos' : 'Agentes', st: 'propio', logo: `/logos/catalogo/${x.logo}` });
}
for (const c of conn) {
  const lg = logos[slug(c.n)];
  out.push({ id: slug(c.n), n: c.n, e: c.e || '', g: grupo(c), st: c.st, logo: lg ? `/logos/catalogo/${lg}` : null, ...(c.inactivo ? { off: true } : {}) });
}

const destino = join(app, 'public', 'logos', 'catalogo');
rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });
for (const f of Object.values(logos)) copyFileSync(join(fe, 'logos', f), join(destino, f));
writeFileSync(join(app, 'src', 'lib', 'demo', 'catalogo-conectores.json'), JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{') + '\n');
console.log(`[catalogo] ${out.length} conectores · ${Object.keys(logos).length} logos · sin logo: ${out.filter((x) => !x.logo).map((x) => x.n).join(', ') || 'ninguno'}`);
if (!existsSync(destino)) process.exit(1);
