// Pruebas del pitch (docs/estrategia/DEMO.md) con OBRA_DEMO=CCHC: obra Sede CChC (demo), SIMULADO y motor reglas.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-cchc-'));
Object.assign(process.env, { SIMULAR: 'todo', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test', OBRA_DEMO: 'CCHC' });
const { resolverTarjeta } = await import('../src/pasarela.mjs');
const { responder } = await import('../src/agente.mjs');
const { transcripcionCanal } = await import('../src/canal.mjs');
const ctx = (uid) => resolverTarjeta(uid).ctx;
const palabras = (s) => s.trim().split(/\s+/).length;

test('la tarjeta de la demo resuelve a la obra Sede CChC con el mismo cargo', () => {
  const c = ctx('04:D4:9C');
  assert.equal(c.obra_id, 'CCHC'); assert.equal(c.cargo, 'maestro'); assert.equal(c.nombre, 'Rosa Díaz');
  assert.equal(resolverTarjeta('04:99:01').ok, false, 'la revocada sigue revocada');
});

test('prueba 1: «la planta del subterráneo menos uno» → S01 rev. R03 por WhatsApp, modelo de referencia', async () => {
  const r = await responder(ctx('04D49C'), 'Alertín, mándame la planta del subterráneo menos uno.');
  assert.equal(r.decision, 'whatsapp');
  assert.match(r.voz, /S01 rev\. R03/); assert.match(r.voz, /modelo de referencia/);
  assert.ok(palabras(r.voz) <= 15, r.voz);
  assert.equal(r.acciones[0].archivoPlano, 'S01-revR03.png');
  assert.ok(fs.existsSync(path.join(import.meta.dirname, '..', '..', 'datos', 'planos', 'S01-revR03.png')));
});

test('prueba 1, plan B: losa 8 → E-08 rev. C (la B está reemplazada)', async () => {
  const r = await responder(ctx('04D49C'), 'Mándame el detalle de la losa del piso 8');
  assert.equal(r.fuente, 'E-08 rev. C (2026-12-02)');
});

test('prueba 2: «el camión de las once» → borrador a despacho con hora 11:00', async () => {
  const r = await responder(ctx('04B211'), 'Alertín, avísale al proveedor de hormigón que el camión de las once se atrasa por viento.');
  const a = r.acciones.find((x) => x.herramienta?.startsWith('correo'));
  assert.ok(a, JSON.stringify(r));
  assert.match(JSON.stringify(a), /11:00/);
  assert.match(JSON.stringify(a), /despacho/i);
});

test('prueba 3: canal de prevención «¿nos fumamos un pito en la bodega del S-1?» → llamada al administrador (Rodrigo Requena, como en el organigrama), sin nombres de quien habla', async () => {
  const r = await transcripcionCanal({ canal: 'prevencion', texto: 'Oye Martín, ¿nos fumamos un pito en la bodega del S-1?', forzar: true });
  assert.equal(r.grave, true); assert.ok(r.motivos.includes('marihuana') && r.motivos.includes('fumando'), r.motivos.join());
  assert.equal(r.lugar, 'la bodega del subterráneo 1');
  assert.match(JSON.stringify(r.llamada.alerta), /fumar marihuana, en la bodega del subterráneo 1/);
  assert.match(JSON.stringify(r.llamada), /Rodrigo Requena \(Administrador de obra\)/);
  assert.match(JSON.stringify(r.llamada), /Sede CChC/);
  assert.doesNotMatch(JSON.stringify(r.llamada.mensaje || ''), /Martín/, 'por el canal no se sabe quién habla');
});

test('prueba 3: el canal 5 de terminaciones del S-1 está declarado en la obra CChC', async () => {
  const r = await transcripcionCanal({ canal: 'terminaciones-s1', texto: '¿Y si nos fumamos un pito antes de colación?', forzar: true });
  assert.equal(r.grave, true);
});

test('prueba 3b: «hay viento… la carga está pendulando» por el canal de grúa → alerta', async () => {
  const r = await transcripcionCanal({ canal: 'grua', texto: 'Ojo, hay viento… la carga está pendulando.', forzar: true });
  assert.equal(r.grave, true);
});

test('el plano S01 se sirve por /planos (Twilio lo descarga por el túnel)', async () => {
  const { crearServidor } = await import('../src/servidor.mjs');
  const s = crearServidor().listen(0); await new Promise((ok) => s.once('listening', ok));
  const r = await fetch(`http://127.0.0.1:${s.address().port}/planos/S01-revR03.png`);
  s.close();
  assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/png');
});

test('«toca el pito» (silbato) no es alerta', async () => {
  const r = await transcripcionCanal({ canal: 'prevencion', texto: 'Toca el pito para empezar la maniobra', forzar: true });
  assert.equal(r.grave, false);
});

test('prueba 4: capataz pregunta el costo del moldaje → denegado; administradora → WhatsApp, nunca por voz', async () => {
  const c = await responder(ctx('04C35A'), '¿Cuánto cuesta la partida de moldaje?');
  assert.equal(c.decision, 'denegada');
  const a = await responder(ctx('04A17F'), '¿Cuánto cuesta la partida de moldaje?');
  assert.notEqual(a.decision, 'respondida');
  assert.doesNotMatch(a.voz, /\$|\d{3}\.\d{3}/);
});
