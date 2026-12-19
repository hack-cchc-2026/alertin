// Semáforo /monitor y banco de latencia. Sin red: las sondas usan un fetch falso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-monitor-'));
Object.assign(process.env, { SIMULAR: 'todo', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test', OBRA_DEMO: 'CCHC' });
const { colorDe, estadoMonitor, anotarActividad, _olvidarActividad, _olvidarSondas } = await import('../src/monitor.mjs');
const { eventoModulo } = await import('../src/modulo.mjs');
const { crearServidor } = await import('../src/servidor.mjs');
const { medirLocal, META_MS } = await import('../scripts/latencia.mjs');

const fetchOk = async () => new Response('{"ok":true}', { status: 200 });
const fetchCaido = async () => { throw new Error('ECONNREFUSED'); };

test('color: sonda caída → rojo; error más nuevo que el último ok → rojo; simulado → amarillo; real sano → verde', () => {
  assert.equal(colorDe({ modo: 'real', sonda: { ok: false, error: 'x' } }).color, 'rojo');
  assert.equal(colorDe({ modo: 'real', act: { ok: '2026-12-20T10:00:00Z', error: '2026-12-20T10:01:00Z', texto: 'WhatsApp falló' } }).color, 'rojo');
  assert.equal(colorDe({ modo: 'real', act: { ok: '2026-12-20T10:02:00Z', error: '2026-12-20T10:01:00Z' } }).color, 'verde', 'se recuperó');
  assert.equal(colorDe({ modo: 'simulado' }).color, 'amarillo');
  assert.equal(colorDe({ modo: 'real', sonda: { ok: true } }).color, 'verde');
});

test('monitor sin módulo: amarillo (la demo va por el panel) y cada pieza trae color, motivo y última respuesta', async () => {
  _olvidarActividad(); _olvidarSondas();
  const m = await estadoMonitor({ fetchImpl: fetchOk });
  const ids = m.piezas.map((p) => p.id);
  for (const id of ['agente', 'nube', 'whatsapp', 'llamada', 'bim', 'plataforma', 'modulo']) assert.ok(ids.includes(id), id);
  for (const p of m.piezas) { assert.ok(['verde', 'amarillo', 'rojo'].includes(p.color), p.id); assert.ok(p.motivo, p.id); assert.ok('ultima' in p, p.id); }
  assert.equal(m.piezas.find((p) => p.id === 'modulo').color, 'amarillo');
  assert.equal(m.global, 'amarillo');
  assert.equal(m.piezas.find((p) => p.id === 'nube').color, 'verde');
  assert.equal(m.piezas.find((p) => p.id === 'whatsapp').color, 'amarillo', 'simulado = plan B');
});

test('con el módulo saludando: el módulo pasa a verde y el global a amarillo (resto simulado)', async () => {
  _olvidarSondas();
  await eventoModulo({ modulo: 'M-MON', tipo: 'hola', version: '1.0.0' });
  const m = await estadoMonitor({ fetchImpl: fetchOk });
  assert.equal(m.piezas.find((p) => p.id === 'modulo').color, 'verde');
  assert.equal(m.global, 'amarillo');
  assert.match(m.veredicto, /plan B/);
});

test('nube caída → rojo con el motivo; nunca se cuelga más de unos segundos', async () => {
  _olvidarSondas();
  const t0 = Date.now();
  const m = await estadoMonitor({ fetchImpl: fetchCaido });
  assert.ok(Date.now() - t0 < 4000);
  const nube = m.piezas.find((p) => p.id === 'nube');
  assert.equal(nube.color, 'rojo'); assert.match(nube.motivo, /ECONNREFUSED/);
});

test('un error de WhatsApp en la bitácora lo deja en rojo sin exponer el texto entre «»', async () => {
  _olvidarSondas();
  anotarActividad({ t: new Date().toISOString(), nivel: 'error', servicio: 'whatsapp', texto: 'WhatsApp falló: «hola Rosa» 63016' });
  const w = (await estadoMonitor({ fetchImpl: fetchOk })).piezas.find((p) => p.id === 'whatsapp');
  assert.equal(w.color, 'rojo'); assert.doesNotMatch(w.motivo, /Rosa/);
  _olvidarActividad();
});

test('GET /monitor y /monitor.json: solo local o con token (desde fuera, 403)', async () => {
  const srv = crearServidor();
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const h = await fetch(`${base}/monitor`); assert.equal(h.status, 200); assert.match(await h.text(), /¿Sale la demo\?/);
    const j = await fetch(`${base}/monitor.json?probar=0`); assert.equal(j.status, 200); assert.ok(['verde', 'amarillo', 'rojo'].includes((await j.json()).global));
    const fuera = await fetch(`${base}/monitor.json?probar=0`, { headers: { 'x-forwarded-for': '1.2.3.4' } }); assert.equal(fuera.status, 403);
  } finally { srv.close(); }
});

test('latencia: cada caso del panel bajo la meta (simulado, sin red) y con la decisión esperada', async () => {
  const filas = await medirLocal(2);
  const malos = filas.filter((f) => !f.ok);
  assert.deepEqual(malos, [], JSON.stringify(malos));
  const por = Object.fromEntries(filas.map((f) => [f.caso, f]));
  assert.equal(por['3'].decision, 'alerta'); assert.ok(por['3'].max <= META_MS.canal);
  assert.equal(por['4'].decision, 'denegada'); assert.equal(por.S2.decision, 'denegada');
  assert.equal(por.pend.decision, 'pendientes');
});

test('plan B de red: la llamada a la API de Twilio lleva plazo (una red colgada no deja la respuesta esperando)', async () => {
  const { api } = await import('../../whatsapp/twilio.mjs');
  const antes = { f: globalThis.fetch, sid: process.env.TWILIO_ACCOUNT_SID, tok: process.env.TWILIO_AUTH_TOKEN };
  let senal = null;
  Object.assign(process.env, { TWILIO_ACCOUNT_SID: 'ACprueba', TWILIO_AUTH_TOKEN: 'x' });
  globalThis.fetch = async (_u, o) => { senal = o.signal; return new Response('{}', { status: 200 }); };
  try { await api('https://api.twilio.com/prueba'); } finally {
    globalThis.fetch = antes.f;
    if (antes.sid === undefined) delete process.env.TWILIO_ACCOUNT_SID; else process.env.TWILIO_ACCOUNT_SID = antes.sid;
    if (antes.tok === undefined) delete process.env.TWILIO_AUTH_TOKEN; else process.env.TWILIO_AUTH_TOKEN = antes.tok;
  }
  assert.ok(senal instanceof AbortSignal);
});

test('nube con DEMO_TOKEN: prueba /estado con el token; si lo rechaza (403), rojo con motivo claro', async () => {
  _olvidarSondas();
  process.env.DEMO_TOKEN = 'x'.repeat(30);
  const vistos = [];
  const f403 = async (u, o) => { vistos.push([u, o?.headers?.['x-alertin-token']]); return new Response('{}', { status: String(u).endsWith('/estado') ? 403 : 200 }); };
  try {
    const n = (await estadoMonitor({ fetchImpl: f403 })).piezas.find((p) => p.id === 'nube');
    assert.equal(n.color, 'rojo'); assert.match(n.motivo, /DEMO_TOKEN/);
    assert.ok(vistos.some(([u, t]) => u.endsWith('/estado') && t));
  } finally { delete process.env.DEMO_TOKEN; _olvidarSondas(); }
});
