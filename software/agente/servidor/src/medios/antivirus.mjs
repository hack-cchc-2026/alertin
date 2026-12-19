// Capa opcional: ClamAV si está instalado (clamscan en el PATH). Sin él, el filtro de seguridad.mjs igual decide.
// execFile sin shell, archivo por ruta, timeout. Nunca se ejecuta el archivo revisado.
import { execFile } from 'node:child_process';

let disponible;
export function hayClamscan() {
  if (disponible !== undefined) return Promise.resolve(disponible);
  return new Promise((ok) => execFile('clamscan', ['--version'], { timeout: 5000 }, (e) => ok((disponible = !e))));
}

/** → { revisado: bool, limpio?: bool, firma?: string } */
export async function escanear(archivo, { timeoutMs = 30_000 } = {}) {
  if (!archivo || !(await hayClamscan())) return { revisado: false };
  return new Promise((ok) => {
    execFile('clamscan', ['--no-summary', '--stdout', '--', archivo], { timeout: timeoutMs }, (e, salida) => {
      if (!e) return ok({ revisado: true, limpio: true });
      if (e.code === 1) return ok({ revisado: true, limpio: false, firma: String(salida).split(':').pop().replace(/FOUND/, '').trim().slice(0, 80) });
      ok({ revisado: false, error: e.killed ? 'clamscan pasó el tiempo' : `clamscan falló (${e.code})` });
    });
  });
}
