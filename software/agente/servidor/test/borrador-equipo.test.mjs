// 20-dic (demo): «prepárame un borrador para enviárselo a Martín…» y «un borrador de lo que sea» dejan borrador (regla 6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificarIntencion } from '../src/clasificar.mjs';

test('borrador: «prepares un borrador» se reconoce como pedido de correo', () => {
  assert.equal(clasificarIntencion('Necesito que solo prepares un borrador con asunto en Gmail')?.tipo, 'correo_contacto');
  assert.equal(clasificarIntencion('preparame un borrador en gmail de lo que sea')?.tipo, 'correo_contacto');
  assert.equal(clasificarIntencion('¿podís prepararme un borrador para enviárselo a Martín diciéndole que venga?')?.tipo, 'correo_contacto');
});

test('borrador al equipo: asunto claro, tuteo y firma con nombre', async () => {
  const { redactarLibre } = await import('../src/herramientas/correo.mjs');
  const ctx = { obra_nombre: 'Obra X', nombre: 'Ana Pérez', cargo_nombre: 'Administrador de obra' };
  const r = redactarLibre(ctx, { llamar: 'Martín', empresa: 'Obra X' }, 'prepárame un borrador para Martín diciéndole que venga a mi oficina urgente');
  assert.equal(r.asunto, 'Urgente: Venga a mi oficina');
  assert.match(r.cuerpo, /Hola Martín:/);
  assert.match(r.cuerpo, /pedirte que vengas a mi oficina\./);
  assert.match(r.cuerpo, /Ana Pérez/);
});
