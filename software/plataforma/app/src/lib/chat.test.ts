// npm test  (Node con type stripping, sin paquetes nuevos)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatEjemplo, juntarChat, normalizarChat, radioOficial, resumenHoy } from './chat.ts';

test('normalizarChat: limpia, ordena, descarta lo que no calza y no inventa campos', () => {
  const m = normalizarChat({ mensajes: [
    { id: 'b', t: '2026-12-20T10:00:02Z', modulo: 'RAD-2', canal: 'radio', lado: 'alertin', texto: 'V-B8 25x60', accion: { tipo: 'plano', estado: 'hecha' }, telefono: '+56911112222' },
    { id: 'a', t: '2026-12-20T10:00:01Z', modulo: 'RAD-2', canal: 'radio', lado: 'persona', texto: '¿Viga B8?', quien: { nombre: 'Luis', cargo: 'Capataz' } },
    { id: 'c', t: 'no-fecha', canal: 'radio', lado: 'persona', texto: 'x' },
    { id: 'd', t: '2026-12-20T10:00:03Z', canal: 'fax', lado: 'persona', texto: 'x' },
    { id: 'a', t: '2026-12-20T10:00:05Z', canal: 'radio', lado: 'persona', texto: 'duplicado' },
    { id: 'e', t: '2026-12-20T10:00:04Z', modulo: 'rad 2<script>', canal: 'whatsapp', lado: 'persona', texto: 'hola', accion: { tipo: 'transferencia' } },
  ] });
  assert.deepEqual(m.map((x) => x.id), ['a', 'b', 'e']);
  assert.equal(m[1].quien.nombre, 'Alertín');
  assert.deepEqual(m[1].accion, { tipo: 'plano', estado: 'hecha' });
  assert.equal((m[1] as Record<string, unknown>).telefono, undefined);
  assert.equal(m[2].modulo, null);
  assert.equal(m[2].accion, undefined);
  assert.deepEqual(normalizarChat(null), []);
});

test('juntarChat: sin duplicar y máximo 100', () => {
  const uno = normalizarChat([{ id: 'x1', t: '2026-12-20T10:00:00Z', canal: 'radio', lado: 'persona', texto: 'a' }]);
  assert.equal(juntarChat(uno, uno).length, 1);
  const muchos = Array.from({ length: 150 }, (_, i) => ({ id: `m${i}`, t: new Date(1e12 + i * 1000).toISOString(), canal: 'radio', lado: 'persona', texto: String(i) }));
  const j = juntarChat([], normalizarChat(muchos));
  assert.equal(j.length, 100);
  assert.equal(j.at(-1)!.texto, '149');
});

test('radioOficial: la variable manda; si no, el primero en línea; sin nada, null', () => {
  const mods = [{ modulo: 'RAD-4', enLinea: false }, { modulo: 'RAD-2', enLinea: true }];
  assert.equal(radioOficial('rad-9', mods), 'RAD-9');
  assert.equal(radioOficial('', mods), 'RAD-2');
  assert.equal(radioOficial('mal valor!', mods), 'RAD-2');
  assert.equal(radioOficial(undefined, []), null);
});

test('chatEjemplo y resumenHoy: radios de ejemplo con acciones, sin rankear personas', () => {
  const c = [...chatEjemplo(2, Date.now()), ...chatEjemplo(4, Date.now())];
  assert.ok(c.every((m) => m.id.startsWith('ej-')));
  const r = resumenHoy(c);
  assert.equal(r.consultas, 4);
  assert.equal(r.personas, 2);
  assert.equal(r.acciones.correo, 1);
  assert.equal(r.acciones.plano, 1);
});
