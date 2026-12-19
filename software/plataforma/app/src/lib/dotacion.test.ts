// npm test · API de dotación (conteos por cargo, datos de ejemplo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responderDotacion } from './dotacion.ts';
import { PROYECTO_DEMO, diaDotacion } from './proyecto.ts';

const TOKEN = 'token-de-prueba-123';
const ok = `Bearer ${TOKEN}`;
const q = (s: string) => new URLSearchParams(s);

test('sin token del servidor 503, token malo 401, otra obra 404, fecha mala 400', () => {
  assert.equal(responderDotacion(q('obra=CCHC'), ok, undefined).status, 503);
  assert.equal(responderDotacion(q('obra=CCHC'), 'Bearer otro', TOKEN).status, 401);
  assert.equal(responderDotacion(q('obra=A'), ok, TOKEN).status, 404);
  assert.equal(responderDotacion(q('obra=CCHC&fecha=ayer'), ok, TOKEN).status, 400);
});

test('domingo 20: 42 en la jornada de hormigonado, 38 antes de las 8, por cargo y sin nombres', () => {
  const r = responderDotacion(q('obra=CCHC&fecha=2026-12-20'), ok, TOKEN);
  assert.equal(r.status, 200);
  const b = r.body as Record<string, any>;
  assert.equal(b.total, 42); assert.equal(b.antes_de_las_8, 38); assert.equal(b.dia, 'domingo'); assert.equal(b.ficticio, true);
  assert.equal(b.por_cargo.reduce((s: number, c: any) => s + c.presentes, 0), 42);
  const txt = JSON.stringify(b);
  for (const nombre of ['Camila', 'Rojas', 'Pedro', 'rut', 'RUT']) assert.equal(txt.includes(nombre), false, nombre);
});

test('cada día cuadra: suma por cargo = total y ≤ contratada; los con nombre presentes ≤ total', () => {
  for (const d of PROYECTO_DEMO.dotacion) {
    assert.equal(d.por_cargo.reduce((s, c) => s + c.presentes, 0), d.total, d.fecha);
    for (const c of d.por_cargo) assert.ok(c.presentes <= c.contratada, `${d.fecha} ${c.cargo}`);
    const a = PROYECTO_DEMO.asistencia.find((x) => x.fecha === d.fecha)!;
    assert.ok(a.marcas.filter((m) => m.presente).length <= d.total, d.fecha);
  }
});

test('fecha sin datos → la jornada de la demo, y lo dice', () => {
  const d = diaDotacion('2027-01-04');
  assert.equal(d.fecha, PROYECTO_DEMO.ficha.fecha_demo); assert.equal(d.de_la_demo, true);
  assert.equal(diaDotacion('2026-12-18').de_la_demo, false);
});
