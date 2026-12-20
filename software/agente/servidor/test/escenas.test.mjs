// Escenas del pitch (20-dic): aprobación por voz con la misma tarjeta, suplantación negada, parte diario y «Reiniciar datos».
// SIMULADO, motor reglas, obra Sede CChC (demo). Sin red.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-escenas-'));
Object.assign(process.env, { SIMULAR: 'todo', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria', ALERTIN_ASISTENCIA_RESPALDO: 'demo' });
const { resolverTarjeta } = await import('../src/pasarela.mjs');
const { responder } = await import('../src/agente.mjs');
const { COMANDO_APROBAR_VOZ, ultimaPendiente } = await import('../src/propuestas.mjs');
const { correrEscena, reiniciarDemo, escenasEstado, ESCENAS, crearServidor } = await import('../src/servidor.mjs');
const ctx = (uid) => resolverTarjeta(uid).ctx;
const JEFE = '04B211', CAPATAZ = '04C35A', ADMIN = '04A17F', MAESTRO = '04D49C';
const palabras = (s) => s.trim().split(/\s+/).length;

before(async () => { await reiniciarDemo(); });

test('el comando de aprobación por voz reconoce las formas de decirlo y nada más', () => {
  for (const f of ['Sí, confirma lo último.', 'sí confirma lo ultimo', 'Alertín, confirma lo último', 'Confírmalo', 'Sí, apruébalo']) assert.ok(COMANDO_APROBAR_VOZ.test(f), f);
  for (const f of ['confirma que llegó el camión', 'no confirmes nada', '¿Qué hay por confirmar?']) assert.ok(!COMANDO_APROBAR_VOZ.test(f), f);
});

test('una propuesta por radio queda pendiente con la tarjeta que la pidió', async () => {
  await reiniciarDemo();
  const r = await responder(ctx(JEFE), 'Prepara un correo a Fabián diciéndole que tiene que detener la faena de terminaciones del S-1 hasta recibir la lámina actualizada.');
  assert.equal(r.decision, 'propuesta');
  const p = await ultimaPendiente('CCHC');
  assert.equal(p.uid, JEFE); assert.equal(p.cargo, 'jefe_terreno'); assert.equal(p.estado, 'pendiente');
  assert.ok(!/@/.test(JSON.stringify(p)), 'sin correos en la propuesta guardada');
});

test('otra tarjeta, aunque sea de administradora, no puede aprobarla (suplantación negada)', async () => {
  for (const uid of [CAPATAZ, ADMIN]) {
    const r = await responder(ctx(uid), 'Sí, confirma lo último.');
    assert.equal(r.decision, 'denegada'); assert.equal(r.regla, 'misma_tarjeta');
    assert.match(r.voz, /otra tarjeta/);
    assert.equal(r.acciones.length, 0, 'no avisa nada a quien no corresponde');
  }
  assert.equal((await ultimaPendiente('CCHC')).estado, 'pendiente');
});

test('la misma tarjeta la aprueba por voz: queda aprobada, WhatsApp a quien la pidió, sin enviar el correo', async () => {
  const r = await responder(ctx(JEFE), 'Sí, confirma lo último.');
  assert.equal(r.decision, 'aprobada');
  assert.ok(palabras(r.voz) <= 15, r.voz);
  assert.equal(r.acciones[0].herramienta, 'whatsapp.enviar');
  assert.match(r.acciones[0].texto, /no envía correos/);
  assert.equal(await ultimaPendiente('CCHC'), null);
  const otra = await responder(ctx(JEFE), 'Sí, confirma lo último.');
  assert.equal(otra.decision, 'sin_fuente', 'no confirma a ciegas una propuesta vieja ni dos veces');
});

test('por WhatsApp «confirma lo último» sigue siendo el comando de lo aprendido (no aprueba propuestas)', async () => {
  await responder(ctx(JEFE), 'Alertín, genera una anotación en la lámina S01, en el cruce del eje C con el eje 4, indicando que se actualizaron las medidas.');
  const r = await responder(ctx(JEFE), 'confirma lo último', { canal: 'whatsapp' });
  assert.equal(r.tipo, 'memoria_confirmar');
  assert.equal((await ultimaPendiente('CCHC')).estado, 'pendiente');
});

test('parte diario: el maestro no lo recibe; el administrador recibe cifras por voz y el detalle por WhatsApp, sin nombres', async () => {
  const no = await responder(ctx(MAESTRO), 'Alertín, mándame el parte diario.');
  assert.equal(no.decision, 'denegada');
  const r = await responder(ctx(ADMIN), 'Alertín, mándame el parte diario.');
  assert.equal(r.decision, 'whatsapp'); assert.equal(r.tipo, 'parte_diario');
  assert.ok(palabras(r.voz) <= 15, r.voz);
  assert.ok(r.cifras.consultas >= 2, JSON.stringify(r.cifras));
  assert.ok(r.cifras.aprobadas >= 1 && r.cifras.aprobaciones_negadas >= 2, JSON.stringify(r.cifras));
  assert.deepEqual(r.cifras.asistencia, { presentes: 9, total: 10, fuente: 'asistencia de ejemplo de la obra demo' });
  for (const nombre of ['Pedro Soto', 'Rosa Díaz', 'Martín', 'Rodrigo', '07:42']) assert.ok(!r.parte.includes(nombre), nombre);
});

test('las escenas disponibles corren en orden y quedan ok con milisegundos; la 4 (traducción) ya está lista; reiniciar deja «listo»', async () => {
  await reiniciarDemo();
  const e0 = escenasEstado();
  assert.equal(e0[4].estado, 'listo', 'la traducción (demo 4) existe');
  assert.match(e0[4].frases[0], /Administrador · Rodrigo Requena: «Alertín, avísale a Jean, el capataz de moldaje/);
  assert.equal(e0.asistencia.extra, true);
  assert.match(e0[1].frases[0], /Jefe de terreno · Martín: «Alertín, mándame la planta del subterráneo menos uno/);
  assert.match(e0[3].frases[0], /Canal de grua: «Ojo, hay viento/);
  for (const n of Object.keys(ESCENAS).filter((k) => e0[k].disponible)) {
    const r = await correrEscena(n);
    assert.equal(r.estado, 'ok', `escena ${n}: ${JSON.stringify(r.pasos)}`);
    assert.equal(typeof r.ms, 'number');
    if (n === '4') assert.match(r.pasos[0].traduccion.texto, /^Jean, nou kanpe leve chaj yo jiskaske van an bese\.$/);
  }
  const e = escenasEstado();
  assert.ok(Object.values(e).every((x) => x.estado === 'ok' || x.estado === 'pendiente'));
  await reiniciarDemo();
  assert.ok(Object.values(escenasEstado()).every((x) => x.estado === 'listo' || x.estado === 'pendiente'));
  assert.equal(await ultimaPendiente('CCHC'), null);
});

test('la escena 2 sin la 1 antes falla a la vista (no inventa anotaciones)', async () => {
  await reiniciarDemo();
  const r = await correrEscena(2);
  assert.equal(r.estado, 'fallo');
  assert.equal(r.pasos[0].decision, 'aclarar');
});

test('rutas: /demo/escena, /demo/reiniciar y el control remoto en /firmware, solo desde el PC', async () => {
  const srv = crearServidor();
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const r1 = await fetch(`${base}/demo/escena/1`, { method: 'POST' });
    assert.equal(r1.status, 200); assert.equal((await r1.json()).estado, 'ok');
    assert.equal((await fetch(`${base}/demo/escena/9`, { method: 'POST' })).status, 404);
    const r2 = await fetch(`${base}/demo/reiniciar`, { method: 'POST' });
    assert.equal((await r2.json()).ok, true);
    const r4 = await fetch(`${base}/demo/escena/4`, { method: 'POST' });
    assert.equal(r4.status, 200); assert.equal((await r4.json()).estado, 'ok', 'escena 4 (traducción) operativa');
    const f = await fetch(`${base}/firmware`);
    assert.equal(f.status, 200); assert.match(await f.text(), /id="control"[\s\S]*Control remoto/);
    assert.equal((await fetch(`${base}/mesa`)).status, 404, 'la mesa se sacó (20-dic)');
    const lejos = await fetch(`${base}/demo/escena/1`, { method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' } });
    assert.equal(lejos.status, 403);
  } finally { srv.close(); }
});
