// Esquema del módulo (/firmware/esquema): cada fila del CSV tiene su cable dibujado, los pines del layout existen,
// la copia del CSV no se desalinea del original y el filtro y el buscador responden lo esperado.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

Object.assign(process.env, {
  SIMULAR: 'whatsapp,llamada,correo,claude', MOTOR: 'reglas', NODE_ENV: 'test',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-esq-')),
});
const L = await import('../src/firmware/esquema/logica.mjs');
const { modeloEsquema, paginaEsquema } = await import('../src/firmware/esquema/rutas.mjs');
const { crearServidor } = await import('../src/servidor.mjs');

const AQUI = path.join(import.meta.dirname, '..', 'src', 'firmware', 'esquema');
const CSV_REPO = path.resolve(import.meta.dirname, '..', '..', '..', '..', 'firmware', 'plano-conexiones.csv');
const layout = JSON.parse(fs.readFileSync(path.join(AQUI, 'layout.json'), 'utf8'));
const csv = fs.readFileSync(path.join(AQUI, 'plano-conexiones.csv'), 'utf8');
const m = L.construirModelo(csv, layout);

test('la copia del CSV es idéntica a firmware/plano-conexiones.csv', { skip: !fs.existsSync(CSV_REPO) && 'sin firmware/ (despliegue)' }, () => {
  assert.equal(csv, fs.readFileSync(CSV_REPO, 'utf8'), 'copia desalineada: cp firmware/plano-conexiones.csv software/agente/servidor/src/firmware/esquema/');
});

test('48/48: cada fila del CSV tiene un cable dibujado con sus dos extremos', () => {
  const filas = L.leerCsv(csv);
  assert.equal(filas.length, 48);
  assert.deepEqual(m.errores, []);
  assert.equal(m.cables.length, filas.length);
  for (const c of m.cables) {
    assert.match(c.d, /^M[\d.]+ [\d.]+ [LCQ]/, `${c.n} sin trazado`);
    assert.ok(Number.isFinite(c.p1.x) && Number.isFinite(c.p2.y), `${c.n} sin posición`);
    assert.ok(layout.redes[c.red], `${c.n} sin color de red`);
  }
  assert.deepEqual(m.cables.map((c) => c.n).sort(), filas.map((f) => f['N°']).sort());
  // como dice la imagen: A1-A21, B1-B18 sin B10, D1-D10
  assert.equal(m.cables.filter((c) => c.n.startsWith('A')).length, 21);
  assert.equal(m.cables.filter((c) => c.n.startsWith('B')).length, 17);
  assert.equal(m.cables.filter((c) => c.n.startsWith('D')).length, 10);
});

test('ningún agujero ni pin queda usado por dos cables y el layout no nombra cables que no existen', () => {
  assert.deepEqual(m.avisos, []);
});

test('los pines y agujeros del layout existen y caen dentro del lienzo', () => {
  const ids = new Set();
  for (const c of layout.componentes) for (const p of c.pines) {
    const id = `${c.id}.${p.id}`;
    assert.ok(!ids.has(id), `pin repetido ${id}`); ids.add(id);
    assert.ok(['izq', 'der', 'arriba', 'abajo'].includes(p.dir), `${id}: dir inválida`);
    assert.ok(p.x >= 0 && p.x <= layout.lienzo.ancho && p.y >= layout.lienzo.y && p.y <= layout.lienzo.y + layout.lienzo.alto, `${id} fuera del lienzo`);
  }
  for (const ref of Object.values(layout.extremos)) assert.ok(ids.has(ref), `extremo ${ref} no existe`);
  for (const pb of layout.protoboards) for (const b of [...pb.bandas, ...pb.libres]) assert.ok(L.agujero(pb, b.col, b.fila || 'a'), `${pb.id} col ${b.col}`);
  for (const [n, pts] of Object.entries(layout.via)) for (const [x, y] of pts) assert.ok(x >= 0 && x <= 1600 && y >= 0 && y <= 900, `via ${n}`);
  for (const a of layout.antes_de_energizar) for (const n of a.cables) assert.ok(m.cables.some((c) => c.n === n), `tarjeta ${a.titulo}: ${n}`);
});

test('resolver extremos: texto del CSV → pin o agujero correcto', () => {
  const r = (t, z = 'Directo al ESP32') => L.resolverExtremo(t, z, layout);
  assert.equal(r('ESP32 5V (o VIN)').id, 'esp32.VIN');
  assert.equal(r('Módulo batería 18650 OUT−').id, 'bateria.OUT-');
  assert.equal(r('HW-104 (PAM8403) 5V −').id, 'pam.5V-');
  assert.equal(r('UDA1334A GND').id, 'uda.GND');
  assert.equal(r('UDA1334A (WCMCU-1334) GND').id, 'uda.GNDa');
  assert.equal(r('Botón Terminal 2 R (abajo derecha, diagonal)').id, 'boton.2R');
  assert.equal(r('Columna 6, Fila c', 'Protoboard A').id, 'PA:6:c');
  assert.equal(r('Protoboard B, Columna 4, Fila e', 'Protoboard A').id, 'PB:4:e');
  assert.ok(r('ESP32 D99').error);
  assert.ok(r('Columna 19, Fila a', 'Protoboard A').error);
});

test('filtro por red y buscador', () => {
  const f = (o) => [...L.filtrar(m.cables, o)].sort();
  assert.deepEqual(f({ redes: new Set(['i2s']) }), ['B11', 'B12', 'B13', 'B14', 'B15', 'B16', 'D1', 'D2']);
  assert.equal(f({ redes: new Set(['gnd']) }).length, 13);
  assert.equal(f({ redes: new Set(['3v3', '5v']) }).length, 8);
  assert.deepEqual(f({ q: 'D25' }), ['B14']);
  assert.deepEqual(f({ q: 'd2' }), ['D2']); // pin corto: igual exacto, no prefijo de D22/D23/D25/D26/D27
  assert.deepEqual(f({ q: 'RC522' }), ['A15', 'A18', 'A21', 'A4', 'A8', 'D4', 'D5']);
  assert.deepEqual(f({ q: 'inmp' }), ['A10', 'A2', 'A6', 'B12', 'B15', 'D1']);
  assert.deepEqual(f({ q: 'GND-C' }), ['A11', 'B18', 'B2', 'B6', 'B9']);
  assert.deepEqual(f({ q: 'RC522', redes: new Set(['spi']) }), ['A15', 'A18', 'A21']);
  assert.deepEqual(f({ q: 'nada-que-calce' }), []);
  assert.equal(f({}).length, 48);
  assert.deepEqual([...L.cablesDe(m.cables, 'inmp')].sort(), ['A10', 'A2', 'A6', 'B12', 'B15', 'D1']);
});

test('la página incrusta datos y lógica sin dejar marcadores', () => {
  const html = paginaEsquema();
  assert.ok(!html.includes('__DATOS__') && !html.includes('/*__LOGICA__*/'));
  assert.ok(!/^export /m.test(html));
  assert.equal(modeloEsquema().cables.length, 48);
  // autocontenida: nada se carga de otro dominio
  assert.ok(!/(src|href)="https?:/i.test(html));
});

let srv, base;
before(async () => { srv = crearServidor(); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => srv.close());

test('GET /firmware/esquema: solo local o con token, como /firmware', async () => {
  const r = await fetch(`${base}/firmware/esquema`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.match(await r.text(), /Esquema de conexiones/);
  const img = await fetch(`${base}/firmware/esquema/original.jpg`);
  assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/jpeg'); await img.arrayBuffer();
  const j = await (await fetch(`${base}/firmware/esquema/datos.json`)).json();
  assert.equal(j.cables.length, 48);
  for (const u of ['/firmware/esquema', '/firmware/esquema/original.jpg', '/firmware/esquema/datos.json']) {
    const x = await fetch(base + u, { headers: { 'x-forwarded-for': '203.0.113.9' } });
    assert.equal(x.status, 403, u); await x.text();
  }
  const no = await fetch(`${base}/firmware/esquema/otra`); assert.equal(no.status, 404); await no.text();
});
