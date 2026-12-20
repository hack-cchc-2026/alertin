// npm test · API de asistencia (datos de ejemplo)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buscarPersona, responderAsistencia, tokenCorrecto } from './asistencia.ts';
import { rutaInterna, puedeVer, rolValido } from './demo/roles.ts';

const TOKEN = 'token-de-prueba-123';
const q = (s: string) => new URLSearchParams(s);
const ok = `Bearer ${TOKEN}`;

test('sin variable de entorno responde 503', () => {
  assert.equal(responderAsistencia(q('obra=CCHC&persona=camila'), ok, undefined).status, 503);
  assert.equal(responderAsistencia(q('obra=CCHC&persona=camila'), ok, '').status, 503);
});

test('token faltante o erróneo responde 401', () => {
  assert.equal(responderAsistencia(q('obra=CCHC&persona=camila'), null, TOKEN).status, 401);
  assert.equal(responderAsistencia(q('obra=CCHC&persona=camila'), 'Bearer otro', TOKEN).status, 401);
  assert.equal(responderAsistencia(q('obra=CCHC&persona=camila'), TOKEN, TOKEN).status, 401); // sin «Bearer »
  assert.equal(tokenCorrecto(`Bearer ${TOKEN}x`, TOKEN), false);
});

test('token correcto: una persona, con el contrato exacto y sin RUT', () => {
  const r = responderAsistencia(q('obra=CCHC&persona=Rodrigo Requena'), ok, TOKEN);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {
    ficticio: true, obra: 'CCHC', persona: 'Rodrigo Requena', cargo: 'administrador de obra', presente: true,
    hora_entrada: '07:42', fuente: 'control de acceso (datos de ejemplo)',
  });
  assert.equal(JSON.stringify(r.body).toLowerCase().includes('rut'), false);
});

// El jefe de terreno pasó a ser Martín (integrante del equipo) y la practicante, Javiera Leiva, el 19-dic; el respaldo
// del agente aún dice «Andrés Soto» y «Martina Leiva»
// (software/agente/datos/asistencia-demo.json, fuera del alcance de la plataforma): se alinea en un PR del agente.
test('mismo dato que el respaldo del agente (asistencia-demo.json)', () => {
  const esperado: [string, string, boolean, string | null][] = [
    ['Pedro Soto', 'capataz de moldaje', true, '07:42'],
    ['Martín', 'jefe de terreno', true, '07:15'],
    ['Luis Paredes', 'capataz de enfierradura', true, '07:38'],
    ['Rosa Díaz', 'maestra de enfierradura', true, '07:51'],
    ['Jorge Muñoz', 'bodeguero', false, null],
    ['Javiera Leiva', 'practicante', true, '08:30'],
  ];
  for (const [persona, cargo, presente, hora] of esperado) {
    const r = responderAsistencia(q(`obra=CCHC&persona=${encodeURIComponent(persona.toUpperCase())}`), ok, TOKEN);
    assert.equal(r.status, 200, persona);
    assert.deepEqual(r.body, { ficticio: true, obra: 'CCHC', persona, cargo, presente, hora_entrada: hora, fuente: 'control de acceso (datos de ejemplo)' });
  }
  // «martin» sin tilde encuentra a Martín; «capataz» solo es ambiguo.
  assert.equal(responderAsistencia(q('obra=CCHC&persona=martin'), ok, TOKEN).body.persona, 'Martín');
  assert.equal(responderAsistencia(q('obra=CCHC&persona=capataz'), ok, TOKEN).body.ambigua, true);
});

test('búsqueda por cargo y sin tildes', () => {
  const r = responderAsistencia(q('obra=CCHC&persona=operador de grua'), ok, TOKEN);
  assert.equal(r.status, 200);
  assert.equal(r.body.persona, 'Vicente');
});

test('ausente: presente false y hora null', () => {
  const r = responderAsistencia(q('obra=CCHC&persona=rigger'), ok, TOKEN);
  assert.equal(r.body.presente, false);
  assert.equal(r.body.hora_entrada, null);
});

test('búsqueda ambigua devuelve candidatos sin horas ni presencia', () => {
  const r = responderAsistencia(q('obra=CCHC&persona=capataz'), ok, TOKEN);
  assert.equal(r.status, 200);
  assert.equal(r.body.ambigua, true);
  assert.equal(r.body.ficticio, true);
  assert.equal(r.body.obra, "CCHC"); // el agente descarta toda respuesta 200 sin la misma obra (PR #28)
  const c = r.body.candidatos as Record<string, unknown>[];
  assert.equal(c.length, 4); // 3 capataces + Jean Pierre Louis (demo 4, creole)
  for (const x of c) {
    assert.deepEqual(Object.keys(x).sort(), ['cargo', 'persona']);
  }
});

test('obra desconocida, texto corto o sin coincidencia', () => {
  assert.equal(responderAsistencia(q('obra=A&persona=camila'), ok, TOKEN).status, 404);
  assert.equal(responderAsistencia(q('obra=CCHC&persona=a'), ok, TOKEN).status, 400);
  assert.equal(responderAsistencia(q('obra=CCHC'), ok, TOKEN).status, 400);
  assert.equal(responderAsistencia(q('obra=CCHC&persona=zzzz'), ok, TOKEN).status, 404);
  assert.equal(buscarPersona('').tipo, 'ninguna');
});

test('roles de demo: menú por rol y redirección solo interna', () => {
  assert.equal(puedeVer('CAP', 'asistencia'), false);
  assert.equal(puedeVer('AO', 'asistencia'), true);
  assert.equal(puedeVer('GRU', 'monitor'), false);
  assert.equal(rolValido('X'), 'AO');
  assert.equal(rutaInterna('//evil.com'), '/');
  assert.equal(rutaInterna('/\\evil.com'), '/');
  assert.equal(rutaInterna('https://evil.com'), '/');
  assert.equal(rutaInterna('/organigrama'), '/organigrama');
  assert.equal(rutaInterna('/organigrama?obra=A'), '/organigrama?obra=A');
  for (const malo of ['/\t/evil.com', '/\n/evil.com', '/\r/evil.com', '/%09/evil.com'.replace('%09', '\t'), '\\evil.com', '/\\/evil.com', 'https://evil.com', '//evil.com', '/\u007f/evil.com']) {
    assert.equal(rutaInterna(malo), '/', JSON.stringify(malo));
  }
  // Como llega de verdad: searchParams decodifica %09 y %0a antes de validar.
  for (const q of ['/%09/evil.com', '/%0a/evil.com', '/%0d/evil.com', '%2F%2Fevil.com', '/%5C/evil.com']) {
    assert.equal(rutaInterna(new URLSearchParams(`volver=${q}`).get('volver')), '/', q);
  }
});
