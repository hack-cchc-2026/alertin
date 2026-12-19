import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolverTarjeta, decidir, herramientasPermitidas, normalizarUid, administradorDeObra, filtrarCampos } from '../src/pasarela.mjs';

const ctxDe = (uid) => { const r = resolverTarjeta(uid); assert.ok(r.ok, `tarjeta ${uid} debería ser válida`); return r.ctx; };
const MAESTRO = '04:D4:9C', CAPATAZ = '04:C3:5A', ADMIN = '04:A1:7F', BODEGUERO = '04:F1:07';

test('UID del ESP32 (hex sin dos puntos) y del JSON (con dos puntos) son la misma tarjeta', () => {
  assert.equal(normalizarUid('04:d4:9c'), '04D49C');
  assert.equal(resolverTarjeta('04D49C').ctx.nombre, 'Rosa Díaz');
});

test('tarjeta → persona → cargo → obra', () => {
  const c = ctxDe(CAPATAZ);
  assert.equal(c.cargo, 'capataz'); assert.equal(c.obra_id, 'A'); assert.equal(c.nombre, 'Luis Paredes');
  assert.ok(Object.isFrozen(c), 'el contexto es inmutable');
});

test('tarjeta revocada y desconocida: no válida', () => {
  for (const uid of ['04:99:01', '04:00:00', 'FFFFFF', '']) {
    const r = resolverTarjeta(uid);
    assert.equal(r.ok, false); assert.equal(r.texto, 'Tarjeta no válida. Habla con tu administrador de obra.');
  }
});

test('caso 4: capataz pregunta costo de partida → denegado con texto amable, sin cifra', () => {
  const r = decidir(ctxDe(CAPATAZ), 'costo_directo', 'radio');
  assert.equal(r.decision, 'denegada');
  assert.match(r.texto, /^Eso no lo puedo contar con tu cargo\. Pregúntale a oficina técnica\.$/);
  assert.ok(r.texto.split(/\s+/).length <= 15);
  assert.ok(!herramientasPermitidas(ctxDe(CAPATAZ)).has('costos.consultar'), 'la herramienta ni se ofrece');
});

test('caso 1: maestro pide plano → permitido', () => {
  const c = ctxDe(MAESTRO);
  assert.equal(decidir(c, 'planos_vigentes', 'radio').decision, 'permitida');
  assert.ok(herramientasPermitidas(c).has('planos.buscar'));
  assert.ok(!herramientasPermitidas(c).has('correo.borrador'));
});

test('C0 seguridad siempre pasa a cualquier cargo activo, por radio', () => {
  for (const uid of ['04:A1:7F', '04:B2:11', CAPATAZ, MAESTRO, BODEGUERO, '04:F2:08', '04:F3:09', '04:E5:21']) {
    const c = ctxDe(uid);
    assert.equal(decidir(c, 'seguridad', 'radio').decision, 'permitida', c.cargo);
    assert.ok(herramientasPermitidas(c).has('llamada.hacer'), c.cargo);
  }
  // un cargo sin ningún permiso (subcontratista) también recibe C0
  assert.equal(decidir({ cargo: 'subcontratista', obra_id: 'A' }, 'seguridad', 'radio').decision, 'permitida');
});

test('denegación por defecto: tipo o cargo desconocido', () => {
  assert.equal(decidir(ctxDe(MAESTRO), 'remuneraciones', 'radio').decision, 'denegada');
  assert.equal(decidir({ cargo: 'cargo_inventado' }, 'planos_vigentes', 'radio').decision, 'denegada');
  assert.equal(decidir(null, 'seguridad', 'radio').decision, 'denegada');
  assert.equal(decidir(ctxDe(BODEGUERO), 'planos_vigentes', 'radio').decision, 'denegada');
});

test('C4 nunca por voz: administrador pregunta costo por radio → solo WhatsApp', () => {
  const c = ctxDe(ADMIN);
  assert.equal(decidir(c, 'costo_directo', 'radio').decision, 'solo_whatsapp');
  assert.equal(decidir(c, 'costo_directo', 'whatsapp').decision, 'permitida');
});

test('bodega sin campos de precio', () => {
  assert.deepEqual(Object.keys(filtrarCampos('bodega', { material: 'Cemento', stock: 4, precio_unitario_clp: 6900 })), ['material', 'stock']);
});

test('el administrador de la obra A es quien recibe las llamadas', () => {
  assert.equal(administradorDeObra('A').nombre, 'Camila Rojas');
  assert.equal(administradorDeObra('B').nombre, 'Patricio Lagos');
});
