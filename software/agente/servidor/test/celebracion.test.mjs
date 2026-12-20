import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esCelebracion, MENSAJE_CELEBRACION } from '../src/herramientas/celebracion.mjs';

test('detecta que ganamos el hack', () => {
  for (const t of ['Alertín, ganamos la hackathon', 'ganamos el hack!', 'Alertín ganamos', 'somos los ganadores del concurso', 'ganamos el primer lugar']) assert.ok(esCelebracion(t), t);
  for (const t of ['¿quién ganó la licitación?', 'manda el plano S01', 'ganamos tiempo en el piso 3']) assert.ok(!esCelebracion(t), t);
  assert.match(MENSAJE_CELEBRACION, /lo vi venir/i);
});
