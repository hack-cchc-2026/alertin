#!/usr/bin/env node
// Banco de latencia de la demo: corre cada caso del panel N veces y dice cuánto tarda (p50 y máximo) contra la meta.
// Por defecto SIMULADO (sin red, sin llamadas ni mensajes reales): mide el cerebro (reglas + pasarela + herramientas).
//   node scripts/latencia.mjs              → simulado, 5 vueltas
//   node scripts/latencia.mjs --vueltas 20
//   node scripts/latencia.mjs --nube https://alertin-agente.vercel.app   (con DEMO_TOKEN en el entorno: mide /salud y
//                                          /estado; NO dispara casos en la nube para no llamar ni escribir a nadie)
//   node scripts/latencia.mjs --json       → salida JSON (la usa el monitor)
// Metas: respuesta por voz ≤ 4 s (regla 13; el módulo corta a los 5 s con «te llega al WhatsApp»), canal → llamada ≤ 5 s.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const arg = (k, def = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : def; };
const VUELTAS = Number(arg('--vueltas', 5)) || 5;
const NUBE = arg('--nube');
const JSON_OUT = process.argv.includes('--json');

export const META_MS = { voz: 4000, canal: 5000 };
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]; };

export async function medirLocal(vueltas = VUELTAS) {
  if (!process.env.SALIDA_DIR) process.env.SALIDA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-latencia-'));
  Object.assign(process.env, { SIMULAR: process.env.SIMULAR || 'todo', MOTOR: process.env.MOTOR || 'reglas', NODE_ENV: process.env.NODE_ENV || 'test', OBRA_DEMO: process.env.OBRA_DEMO || 'CCHC' });
  const { CASOS, correrCaso } = await import('../src/servidor.mjs');
  const filas = [];
  for (const [id, c] of Object.entries(CASOS)) {
    const ms = [];
    let ultimo = null;
    for (let i = 0; i < vueltas; i++) {
      const t0 = performance.now();
      ultimo = await correrCaso(id).catch((e) => ({ error: e.message }));
      ms.push(Math.round(performance.now() - t0));
    }
    const meta = c.canal ? META_MS.canal : META_MS.voz;
    const p50 = pct(ms, 50), max = Math.max(...ms);
    filas.push({ caso: id, titulo: c.titulo, p50, max, meta, ok: !ultimo?.error && max <= meta, decision: ultimo?.resultado?.decision || ultimo?.decision || (ultimo?.grave ? 'alerta' : null), error: ultimo?.error || null });
  }
  return filas;
}

export async function medirNube(base, vueltas = VUELTAS) {
  const token = process.env.DEMO_TOKEN || '';
  const filas = [];
  for (const [ruta, cab] of [['/salud', {}], ['/estado', token ? { 'x-alertin-token': token } : null]]) {
    if (!cab) { filas.push({ caso: ruta, titulo: 'nube', p50: null, max: null, meta: 2000, ok: false, error: 'falta DEMO_TOKEN' }); continue; }
    const ms = []; let status = null;
    for (let i = 0; i < vueltas; i++) {
      const t0 = performance.now();
      try { const r = await fetch(base + ruta, { headers: cab, signal: AbortSignal.timeout(8000) }); status = r.status; await r.arrayBuffer(); } catch (e) { status = e.name; }
      ms.push(Math.round(performance.now() - t0));
    }
    filas.push({ caso: ruta, titulo: `nube ${status}`, p50: pct(ms, 50), max: Math.max(...ms), meta: 2000, ok: status === 200 && Math.max(...ms) <= 2000, error: status === 200 ? null : String(status) });
  }
  return filas;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const filas = NUBE ? await medirNube(NUBE.replace(/\/$/, '')) : await medirLocal();
  if (JSON_OUT) { console.log(JSON.stringify(filas, null, 2)); process.exit(0); }
  console.log(`\nLatencia ${NUBE ? `en ${NUBE}` : 'local SIMULADA (cerebro, sin red)'} · ${VUELTAS} vueltas por caso\n`);
  console.log('caso'.padEnd(7), 'p50 ms'.padStart(7), 'máx ms'.padStart(7), 'meta'.padStart(6), '  ', 'decisión'.padEnd(14), 'título');
  for (const f of filas) console.log(String(f.caso).padEnd(7), String(f.p50 ?? '—').padStart(7), String(f.max ?? '—').padStart(7), String(f.meta).padStart(6), f.ok ? '✅' : '❌', String(f.decision || f.error || '').padEnd(14), f.titulo);
  const malos = filas.filter((f) => !f.ok);
  console.log(malos.length ? `\n❌ ${malos.length} sobre la meta o con error.` : '\n✅ Todo bajo la meta.');
  process.exit(malos.length ? 1 : 0);
}
