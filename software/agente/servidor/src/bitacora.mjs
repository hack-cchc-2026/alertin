// Bitácora de la demo: log en vivo para el panel (SSE) + archivo JSONL en salida/. Nunca guarda audio.
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { cfg } from './config.mjs';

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
  if (process.env.NODE_ENV !== 'test') console.log(e.hora, nivel.padEnd(6), texto);
  return e;
}
export const historial = () => ultimos.slice();

export function guardarJsonl(nombre, obj) {
  const dir = cfg.dirSalida;
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, nombre), JSON.stringify({ t: new Date().toISOString(), ...obj }) + '\n');
}
