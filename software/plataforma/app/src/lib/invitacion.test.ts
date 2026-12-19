// npm test  (Node con type stripping, sin paquetes nuevos)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargoCanonico, crearCodigo, leerCodigo, leerCsv, normalizarTelefono, textoWhatsApp } from './invitacion.ts';

test('el código va y vuelve con cargo y nombre (con tildes)', () => {
  const c = crearCodigo('Operador de grúa', '  Vicente   Núñez ', 'ab12cd34');
  assert.match(c, /^[A-Za-z0-9_-]+$/);
  const inv = leerCodigo(c);
  assert.equal(inv?.cargo, 'Operador de grúa');
  assert.equal(inv?.nombre, 'Vicente Núñez');
  assert.equal(inv?.obra, 'CCHC');
});

test('códigos raros no pasan', () => {
  assert.equal(leerCodigo(''), null);
  assert.equal(leerCodigo('no es base64!'), null);
  assert.equal(leerCodigo(Buffer.from('{"v":1,"c":99,"o":"CCHC"}').toString('base64url')), null);
  assert.equal(leerCodigo(Buffer.from('{"v":1,"c":0,"o":"OTRA"}').toString('base64url')), null);
  assert.equal(leerCodigo(Buffer.from('[1,2').toString('base64url')), null);
});

test('el nombre se limpia de etiquetas y se corta', () => {
  const inv = leerCodigo(crearCodigo('Capataz', '<script>x</script>' + 'a'.repeat(100), 'r'));
  assert.ok(inv && !inv.nombre.includes('<') && inv.nombre.length <= 60);
});

test('cargo sin tildes ni mayúsculas', () => {
  assert.equal(cargoCanonico('operador de grua'), 'Operador de grúa');
  assert.equal(cargoCanonico('PREVENCION DE RIESGOS'), 'Prevención de riesgos');
  assert.equal(cargoCanonico('astronauta'), null);
});

test('teléfono chileno opcional', () => {
  assert.deepEqual(normalizarTelefono('+56 9 1234 5678'), { ok: true, valor: '912345678' });
  assert.deepEqual(normalizarTelefono(''), { ok: true, valor: '' });
  assert.equal(normalizarTelefono('12345').ok, false);
});

test('CSV con cabecera, punto y coma, comillas y errores', () => {
  const f = leerCsv('\uFEFFNombre;Cargo;Teléfono\n"Soto, Pedro";capataz;912345678\nAna;Bombero;\n\nLuis Vega;Rigger;123');
  assert.equal(f.length, 3);
  assert.equal(f[0].nombre, 'Soto, Pedro');
  assert.equal(f[0].cargo, 'Capataz');
  assert.deepEqual(f[0].errores, []);
  assert.ok(f[1].errores.some((e) => e.includes('Bombero')));
  assert.ok(f[2].errores.includes('Teléfono no válido'));
  assert.equal(f[2].linea, 5);
});

test('mensaje de WhatsApp con el primer nombre', () => {
  assert.equal(textoWhatsApp('Pedro Soto', 'https://x/y').startsWith('Hola Pedro,'), true);
});
