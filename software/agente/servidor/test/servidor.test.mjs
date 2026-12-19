// HTTP: rutas públicas mínimas, el resto solo local; protocolo del módulo; casos del panel.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearServidor } from '../src/servidor.mjs';

let srv, base;
before(async () => {
  Object.assign(process.env, { SIMULAR: 'todo', MOTOR: 'reglas', SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-http-')), NODE_ENV: 'test', DEMO_TOKEN: '' });
  srv = crearServidor();
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${srv.address().port}`;
});
after(() => srv.close());
const post = (p, body, headers = {}) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('lo que llega por el túnel (x-forwarded-for) solo ve /salud, /planos y /audio', async () => {
  const tunel = { 'x-forwarded-for': '203.0.113.9' };
  assert.equal((await fetch(base + '/demo', { headers: tunel })).status, 403);
  assert.equal((await post('/canal/transcripcion', { canal: 'grua', texto: 'sin casco' }, tunel)).status, 403);
  assert.equal((await fetch(base + '/salud', { headers: tunel })).status, 200);
  const img = await fetch(base + '/planos/E-08-revC.png', { headers: tunel });
  assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(base + '/planos/..%2F..%2Fobras-ficticias%2Fpersonas.json')).status, 404);
});

test('panel y estado desde el PC', async () => {
  assert.match(await (await fetch(base + '/demo')).text(), /Alertín · panel de demo/);
  const e = await (await fetch(base + '/estado')).json();
  assert.equal(e.servicios.whatsapp, 'simulado');
});

test('protocolo: tarjeta → rol; botón → acuse; consulta → voz', async () => {
  const t = await (await post('/modulo/evento', { modulo: 'RAD-2', tipo: 'tarjeta', uid: '04D49C' })).json();
  assert.deepEqual(t.mensajes[0], { tipo: 'rol', cargo: 'Maestro', nombre: 'Rosa Díaz', permitido: true });
  const b = await (await post('/modulo/evento', { modulo: 'RAD-2', tipo: 'boton', boton: 'consulta', estado: 'apretado' })).json();
  assert.deepEqual(b.mensajes, [{ tipo: 'acuse' }]);
  const c = await (await post('/modulo/evento', { modulo: 'RAD-2', tipo: 'consulta', texto: 'mándame el plano de la losa 8' })).json();
  assert.match(c.voz, /E-08/);
  const sin = await (await post('/modulo/evento', { modulo: 'RAD-9', tipo: 'consulta', texto: 'hola' })).json();
  assert.equal(sin.voz, 'Pasa tu tarjeta primero.');
  const rev = await (await post('/modulo/evento', { modulo: 'RAD-2', tipo: 'tarjeta', uid: '049901' })).json();
  assert.equal(rev.mensajes[0].permitido, false);
});

test('los 4 casos del panel responden', async () => {
  for (const id of ['1', '2', '3', '4']) {
    const r = await (await post('/demo/caso/' + id, {})).json();
    assert.ok(r.voz || r.llamada, `caso ${id}`);
  }
});

test('JSON inválido → 400', async () => {
  const r = await fetch(base + '/modulo/evento', { method: 'POST', body: '{no' });
  assert.equal(r.status, 400);
});
