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

test('correo del equipo desde CORREOS_EQUIPO (nunca del repo)', async () => {
  const { correoEquipo } = await import('../src/agente.mjs');
  assert.equal(correoEquipo('P03', 'P01=a@x.cl, P03=jt@y.cl'), 'jt@y.cl');
  assert.equal(correoEquipo('p03', 'P03=jt@y.cl'), 'jt@y.cl');
  assert.equal(correoEquipo('P02', 'P03=jt@y.cl'), null);
  assert.equal(correoEquipo('P03', 'P03=no-es-correo'), null);
  assert.equal(correoEquipo('P03', undefined), null);
});

test('borrador: «enviar ese plano … en un borrador» pide adjuntar el plano', async () => {
  const { pedidoPlanoEnCorreo } = await import('../src/herramientas/enviar-plano.mjs');
  assert.ok(pedidoPlanoEnCorreo('¿podría enviar ese plano urgente al jefe de terreno? en un correo, en un borrador'));
  assert.ok(pedidoPlanoEnCorreo('déjame un borrador a Martín con el detalle del subterráneo uno'));
  assert.equal(pedidoPlanoEnCorreo('prepárame un borrador para Martín diciéndole que venga'), null);
});
