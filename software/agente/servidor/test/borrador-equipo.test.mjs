// 20-dic (demo): «prepárame un borrador para enviárselo a Martín…» y «un borrador de lo que sea» dejan borrador (regla 6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarIntencion } from '../src/clasificar.mjs';

test('borrador: «prepares un borrador» se reconoce como pedido de correo', () => {
  assert.equal(clasificarIntencion('Necesito que solo prepares un borrador con asunto en Gmail')?.tipo, 'correo_contacto');
  assert.equal(clasificarIntencion('preparame un borrador en gmail de lo que sea')?.tipo, 'correo_contacto');
  assert.equal(clasificarIntencion('¿podís prepararme un borrador para enviárselo a Martín diciéndole que venga?')?.tipo, 'correo_contacto');
});
