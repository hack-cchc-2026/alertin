// Chat de la obra para el Monitor (GET /firmware/api/conversaciones): lectura con MONITOR_TOKEN, sin datos de contacto.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MON = 'monitor-de-pruebas-0123456789abcdef-xyz';
delete process.env.ANTHROPIC_API_KEY;
Object.assign(process.env, {
  SIMULAR: 'todo', MOTOR: 'reglas', NODE_ENV: 'test', OBRA_DEMO: 'CCHC', ALMACEN: 'local',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-chat-')), MONITOR_TOKEN: MON,
});
const { crearServidor } = await import('../src/servidor.mjs');
const { eventoModulo } = await import('../src/modulo.mjs');
const C = await import('../src/conversaciones.mjs');

let srv, base;
before(async () => { srv = crearServidor(); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => srv.close());
beforeEach(() => { process.env.MONITOR_TOKEN = MON; });
const TUNEL = { 'x-forwarded-for': '203.0.113.9' };
const get = (ruta, tok = MON) => fetch(base + ruta, { headers: { 'x-alertin-token': tok, ...TUNEL } });

test('chat: una consulta por radio deja persona + Alertín, filtrable por módulo', async () => {
  await eventoModulo({ modulo: 'RAD-7', tipo: 'tarjeta', uid: '04C35A' });
  await eventoModulo({ modulo: 'RAD-7', tipo: 'consulta', texto: 'Mándame el detalle de la viga del eje B piso 8' });
  const r = await get('/firmware/api/conversaciones?modulo=rad-7');
  assert.equal(r.status, 200);
  const { mensajes } = await r.json();
  assert.equal(mensajes.length, 2);
  const [p, a] = mensajes;
  assert.equal(p.lado, 'persona'); assert.equal(p.canal, 'radio'); assert.equal(p.modulo, 'RAD-7');
  assert.match(p.texto, /viga/); assert.ok(p.quien.nombre && p.quien.cargo);
  assert.equal(a.lado, 'alertin'); assert.ok(a.texto.length > 0);
  for (const m of mensajes) assert.deepEqual(Object.keys(m).filter((k) => !['id', 't', 'modulo', 'canal', 'quien', 'lado', 'texto', 'accion'].includes(k)), []);
  const json = JSON.stringify(mensajes);
  assert.doesNotMatch(json, /04C35A|\+?569\d{8}|@/, 'sin UID, teléfono ni correo');
  const otro = await (await get('/firmware/api/conversaciones?modulo=RAD-9')).json();
  assert.equal(otro.mensajes.length, 0);
  const despues = await (await get(`/firmware/api/conversaciones?modulo=RAD-7&desde=${encodeURIComponent(a.t)}`)).json();
  assert.equal(despues.mensajes.length, 0, '`desde` devuelve solo lo nuevo');
});

test('chat: tapa teléfonos y correos, descarta canales raros y limita a 100', () => {
  const m = C.limpiarMensaje({ canal: 'radio', lado: 'persona', texto: 'llámame al +56 9 1234 5678 o a juan@obra.cl', quien: { nombre: 'X', cargo: 'Y' } });
  assert.doesNotMatch(m.texto, /1234|juan@/);
  assert.equal(C.limpiarMensaje({ canal: 'fax', lado: 'persona', texto: 'x' }), null);
  assert.deepEqual(C.accionDe([{ herramienta: 'correo.borrador' }]), { tipo: 'correo', estado: 'borrador' });
  assert.deepEqual(C.accionDe([{ herramienta: 'whatsapp.enviar', archivoPlano: 'E-08.png', modo: 'simulado' }]), { tipo: 'plano', estado: 'simulada' });
  assert.equal(C.MAX_CHAT, 100);
});

test('chat: solo con token del monitor válido (fail-closed) y solo GET', async () => {
  assert.equal((await get('/firmware/api/conversaciones', MON.replace(/.$/, 'q'))).status, 403);
  delete process.env.MONITOR_TOKEN;
  assert.equal((await get('/firmware/api/conversaciones', '')).status, 403);
  process.env.MONITOR_TOKEN = MON;
  const p = await fetch(base + '/firmware/api/conversaciones', { method: 'POST', headers: { 'x-alertin-token': MON, ...TUNEL } });
  assert.equal(p.status, 403);
});
