// Monitor de solo lectura (MONITOR_TOKEN): lo que la plataforma incrusta por dispositivo.
// Solo GET de lectura; todo lo que escribe (frecuencia, tts, simular, /modulo/*, /demo/*, panel) → 403. DEMO_TOKEN sigue igual.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TOK_MOD = 'tok-modulo-rad2-0123456789abcdef';
const MON = 'monitor-de-pruebas-0123456789abcdef-xyz'; // ≥ 32
const DEMO = 'token-del-panel-de-pruebas-0123456789';
delete process.env.ANTHROPIC_API_KEY;
Object.assign(process.env, {
  SIMULAR: 'todo', MOTOR: 'reglas', NODE_ENV: 'test', OBRA_DEMO: 'CCHC',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-mon-')),
  MODULOS_TOKENS: `RAD-2=${TOK_MOD}`, DEMO_TOKEN: DEMO, MONITOR_TOKEN: MON,
});
const { crearServidor } = await import('../src/servidor.mjs');
const M = await import('../src/firmware/modulos.mjs');

let srv, base;
before(async () => { srv = crearServidor(); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => srv.close());
beforeEach(() => { process.env.MONITOR_TOKEN = MON; M._olvidarFrecuencias(); });

const TUNEL = { 'x-forwarded-for': '203.0.113.9' }; // como si viniera de afuera (no loopback)
const mon = (extra = {}) => ({ 'x-alertin-token': MON, ...TUNEL, ...extra });
const get = (ruta, h = mon()) => fetch(base + ruta, { headers: h });
const post = (ruta, cuerpo = {}, h = mon()) => fetch(base + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(cuerpo) });

test('monitor: abre la página con ?token= en vista de monitor, incrustable solo en la plataforma', async () => {
  const r = await get(`/firmware?token=${MON}&modulo=rad-2`, TUNEL);
  assert.equal(r.status, 200);
  const csp = r.headers.get('content-security-policy');
  assert.match(csp, /frame-ancestors https:\/\/app\.alertin\.cl http:\/\/localhost:3420 http:\/\/localhost:3430/);
  assert.doesNotMatch(csp, /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-frame-options'), null, 'nada de X-Frame-Options DENY en la vista de monitor');
  const html = await r.text();
  assert.match(html, /<html lang="es" data-tema="oscuro" data-vista="monitor" data-modulo="RAD-2">/, 'el servidor fuerza la vista y valida el módulo');
  // Un módulo con caracteres raros no se inyecta.
  const raro = await (await get(`/firmware?token=${MON}&modulo=%22%3E%3Cscript%3E`, TUNEL)).text();
  assert.match(raro, /data-vista="monitor">/);
  assert.doesNotMatch(raro, /data-modulo=/);
});

test('monitor: lee estado, ping, módulos, esquema y audios; el estado no trae la cuota de la cuenta', async () => {
  const tel = await fetch(base + '/modulo/telemetria', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOK_MOD}`, ...TUNEL }, body: JSON.stringify({ version_firmware: '1.2.0', wifi_rssi: -58, maquina: 1 }) });
  assert.equal(tel.status, 200);
  const e = await get('/firmware/api/estado?modulo=RAD-2');
  assert.equal(e.status, 200);
  const j = await e.json();
  assert.equal(j.monitor, true);
  assert.equal(j.cuota, undefined);
  assert.equal(j.permitidos, undefined);
  assert.deepEqual(j.modulos.map((m) => m.modulo), ['RAD-2'], 'filtra por el dispositivo pedido');
  assert.equal((await get('/firmware/api/ping')).status, 200);
  const l = await (await get('/firmware/api/modulos')).json();
  const rad = l.modulos.find((m) => m.modulo === 'RAD-2');
  assert.deepEqual(Object.keys(rad).sort(), ['en_linea', 'estado_version', 'maquina', 'modulo', 'ultima_senal', 'version_firmware', 'wifi_rssi']);
  assert.equal(rad.en_linea, true);
  assert.equal(rad.version_firmware, '1.2.0');
  assert.equal(rad.wifi_rssi, -58);
  assert.ok(!l.modulos.some((m) => m.modulo === 'PANEL'), 'PANEL no es un dispositivo');
  const esq = await get(`/firmware/esquema?token=${MON}`, TUNEL);
  assert.equal(esq.status, 200);
  assert.match(esq.headers.get('content-security-policy'), /frame-ancestors https:\/\/app\.alertin\.cl/);
  assert.equal((await get('/firmware/esquema/datos.json')).status, 200);
  assert.equal((await get('/firmware/api/audio/0123456789abcdef01234567.wav')).status, 404, 'audio de laboratorio: pasa la puerta (404 = vencido, no 403)');
});

test('monitor: todo lo que escribe o no es de lectura → 403', async () => {
  const casos = [
    ['POST', '/firmware/api/frecuencia', { modulo: 'RAD-2', intervalo_s: 1 }],
    ['POST', '/firmware/api/tts', { texto: 'hola' }],
    ['POST', '/modulo/telemetria', { wifi_rssi: -60 }], // «Simular módulo»
    ['POST', '/modulo/evento', { tipo: 'tarjeta', uid: '04D49C' }],
    ['POST', '/modulo/audio', {}],
    ['GET', '/modulo/ping'],
    ['POST', '/demo/escena/1'],
    ['POST', '/demo/reiniciar'],
    ['GET', '/demo/escenas'],
    ['GET', '/demo'],
    ['GET', '/estado'],
    ['POST', '/alerta', {}],
    ['POST', '/memoria/borrar', {}],
    ['GET', '/firmware/api/otra'],
  ];
  for (const [metodo, ruta, cuerpo] of casos) {
    const r = metodo === 'GET' ? await get(ruta) : await post(ruta, cuerpo);
    assert.equal(r.status, 403, `${metodo} ${ruta} con el token del monitor`);
  }
});

test('monitor: ?token= solo abre páginas; token malo, corto o ausente = sin acceso (fail-closed)', async () => {
  assert.equal((await get(`/firmware/api/estado?token=${MON}`, TUNEL)).status, 403, 'los datos exigen la cabecera');
  assert.equal((await get('/firmware/api/estado', { 'x-alertin-token': MON.replace(/.$/, 'q'), ...TUNEL })).status, 403, 'token equivocado del mismo largo');
  process.env.MONITOR_TOKEN = 'corto-de-menos-de-32-caracteres';
  assert.equal((await get('/firmware/api/estado', { 'x-alertin-token': 'corto-de-menos-de-32-caracteres', ...TUNEL })).status, 403, 'token corto no vale');
  delete process.env.MONITOR_TOKEN;
  assert.equal((await get('/firmware/api/estado', { 'x-alertin-token': '', ...TUNEL })).status, 403, 'sin MONITOR_TOKEN no hay monitor');
  assert.equal((await get(`/firmware?token=${MON}`, TUNEL)).status, 403);
});

test('DEMO_TOKEN sigue igual: vista normal no incrustable y escribe; con ?vista=monitor también se incrusta', async () => {
  const demo = { 'x-alertin-token': DEMO, ...TUNEL };
  const r = await get(`/firmware?token=${DEMO}`, TUNEL);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await r.text(), /<html lang="es" data-tema="oscuro">/, "sin marca de monitor en <html>");
  const e = await (await get('/firmware/api/estado', demo)).json();
  assert.ok(e.cuota, 'el panel sí ve la cuota');
  assert.equal((await post('/firmware/api/frecuencia', { modulo: 'RAD-2', intervalo_s: 2 }, demo)).status, 200);
  assert.equal((await get('/firmware/api/modulos', demo)).status, 200);
  const v = await get(`/firmware?token=${DEMO}&vista=monitor&modulo=RAD-2`, TUNEL);
  assert.match(v.headers.get('content-security-policy'), /frame-ancestors https:\/\/app\.alertin\.cl/);
  assert.match(await v.text(), /data-vista="monitor" data-modulo="RAD-2"/);
});
