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
