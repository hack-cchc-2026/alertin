// Copia la consola de conectores estática (trabajo previo, ../frontend) a public/conectores/.
// No la reescribe ni la modifica: la sirve tal cual en /conectores.
// Corre solo antes de `npm run dev` y `npm run build`. La copia no se versiona (.gitignore).
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const origen = join(app, '..', 'frontend');
const destino = join(app, 'public', 'conectores');

if (!existsSync(join(origen, 'index.html'))) {
  console.warn('[conectores] No encontré ../frontend/index.html: /conectores quedará vacío. ¿Vercel incluye archivos fuera del Root Directory?');
  process.exit(0);
}
rmSync(destino, { recursive: true, force: true });
mkdirSync(destino, { recursive: true });
cpSync(join(origen, 'index.html'), join(destino, 'index.html'));
if (existsSync(join(origen, 'logos'))) cpSync(join(origen, 'logos'), join(destino, 'logos'), { recursive: true });
console.log('[conectores] consola copiada a public/conectores/');
