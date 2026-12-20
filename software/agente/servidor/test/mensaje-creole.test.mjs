import test from 'node:test';
import assert from 'node:assert/strict';
import { idiomaDelMensaje, pedidoMensaje } from '../src/herramientas/mensaje-persona.mjs';

test('mensaje en creole: detecta el idioma y limpia el texto', () => {
  assert.deepEqual(idiomaDelMensaje('en creole: llegó el hormigón'), { idioma: 'ht', texto: 'llegó el hormigón' });
  assert.deepEqual(idiomaDelMensaje('en kreyòl que se detiene el izaje'), { idioma: 'ht', texto: 'se detiene el izaje' });
  assert.equal(idiomaDelMensaje('en creole haitiano que mañana hormigonamos').texto, 'mañana hormigonamos');
  assert.equal(idiomaDelMensaje('llegó el hormigón').idioma, null);
  const p = pedidoMensaje('dile a Martín en kreyòl que llegó el hormigón');
  assert.equal(p.quien, 'Martín');
  assert.equal(idiomaDelMensaje(p.texto).texto, 'llegó el hormigón');
});

import { pedidoLlamada } from '../src/herramientas/mensaje-persona.mjs';
test('llama a Martín y dile que…: persona y recado', () => {
  assert.deepEqual(pedidoLlamada('llama a Martín y dile que venga a mi oficina'), { quien: 'Martín', texto: 'venga a mi oficina' });
  assert.equal(pedidoLlamada('llámale al jefe de terreno: que baje a la losa').quien, 'jefe de terreno');
  assert.equal(pedidoLlamada('Alertín, llama a Martín').texto, null);
  assert.equal(pedidoLlamada('mándame el plano S01'), null);
});

test('también en inglés', () => {
  assert.deepEqual(idiomaDelMensaje('en inglés que venga a mi oficina'), { idioma: 'en', texto: 'venga a mi oficina' });
});
