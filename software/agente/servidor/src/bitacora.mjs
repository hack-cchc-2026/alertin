// Bitácora de la demo: log en vivo para el panel (SSE) + archivo JSONL en salida/. Nunca guarda audio.
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import { cfg } from './config.mjs';
import { almacen, tipoAlmacen } from './almacen.mjs';
import { enSegundoPlano } from './segundo-plano.mjs';

export const bus = new EventEmitter();
bus.setMaxListeners(50);
const ultimos = [];

export function hora() {
  return new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
}

/** nivel: info | ok | aviso | error | voz | accion */
export function log(nivel, texto, extra = {}) {
  const e = { t: new Date().toISOString(), hora: hora(), nivel, texto, ...extra };
  ultimos.push(e); if (ultimos.length > 300) ultimos.shift();
  bus.emit('log', e);
  // En la nube los registros de Vercel no los gobierna RETENCION_DIAS: ahí van sin el texto entre «», que solo ve el panel.
  if (process.env.NODE_ENV !== 'test') console.log(e.hora, nivel.padEnd(6), process.env.VERCEL ? String(texto).replace(/«[^»]*»/g, '«…»') : texto);
  return e;
}
export const historial = () => ultimos.slice();

// En la nube (Vercel) no hay disco que dure: cada registro se junta en memoria y se vacía al almacén en UN objeto por
// tanda (registros/<archivo>/<día>/<hora>-<aleatorio>.json), con vencimiento RETENCION_DIAS. En el PC, JSONL como siempre.
let tanda = [];
let vaciando = null;

export function guardarJsonl(nombre, obj) {
  const reg = { t: new Date().toISOString(), ...obj };
  if (tipoAlmacen() === 'nube') {
    tanda.push({ archivo: nombre.replace(/\.jsonl$/, ''), ...reg });
    if (tanda.length > 500) tanda.splice(0, tanda.length - 500);
    programarVaciado();
    return;
  }
  const dir = cfg.dirSalida;
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, nombre), JSON.stringify(reg) + '\n');
}

/** Escribe lo juntado al almacén. Se llama solo (con waitUntil) y al final de cada respuesta tardía. */
export async function vaciarBitacora() {
  if (!tanda.length) return 0;
  const lote = tanda; tanda = [];
  const dia = lote[0].t.slice(0, 10);
  const clave = `registros/${dia}/${lote[0].t.slice(11, 19).replace(/:/g, '')}-${crypto.randomBytes(4).toString('hex')}.json`;
  try { await almacen.escribir(clave, lote, { ttlDias: cfg.retencionDias }); return lote.length; }
  catch (e) { if (process.env.NODE_ENV !== 'test') console.error('bitácora al almacén falló:', e.message); return 0; }
}

function programarVaciado() {
  if (vaciando) return;
  vaciando = enSegundoPlano(new Promise((ok) => setTimeout(ok, 300)).then(vaciarBitacora).finally(() => { vaciando = null; if (tanda.length) programarVaciado(); }));
}

/** Últimos registros guardados en el almacén (para el panel en la nube). */
export async function registrosRecientes(n = 200) {
  const hoy = new Date().toISOString().slice(0, 10);
  const lista = (await almacen.listar(`registros/${hoy}/`).catch(() => [])).sort((a, b) => a.clave.localeCompare(b.clave)).slice(-20);
  const out = [];
  for (const { clave } of lista) out.push(...((await almacen.leer(clave).catch(() => null)) || []));
  return out.slice(-n);
}
