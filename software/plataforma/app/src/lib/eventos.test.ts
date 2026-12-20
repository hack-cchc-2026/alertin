import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, esAlmacen, esGmail, haceCuanto, juntarEventos, normalizarEventos, tarjetasNuevas, urlSegura } from './eventos.ts';

const T = '2026-12-20T15:00:00.000Z';
const ev = (x: Record<string, unknown>) => ({ id: 'e1', t: T, tipo: 'consulta', titulo: '¿Revisión del S01?', ...x });

test('normaliza eventos del contrato y descarta lo que no calza', () => {
  const r = normalizarEventos({ eventos: [
    ev({}), ev({ id: 'e1' }),                     // duplicado
    ev({ id: 'e2', tipo: 'inventado' }),          // tipo fuera del contrato
    ev({ id: 'e3', t: 'ayer' }),                  // fecha inválida
    ev({ id: 'e4', titulo: '' }),                 // sin título
    ev({ id: 'e5', tipo: 'borrador', titulo: '', borrador: { para: 'Oficina técnica', asunto: 'Pilares S01', gmail_url: 'javascript:alert(1)' },
      adjunto: { tipo: 'plano', url_firmada: 'https://x.blob.vercel-storage.com/a.png', miniatura: 'http://inseguro/a.png' } }),
  ] });
  assert.deepEqual(r.map((e) => e.id), ['e1', 'e5']);
  const b = r[1];
  assert.equal(b.titulo, 'Pilares S01');                // título cae al asunto
  assert.equal(b.borrador?.gmail_url, null);            // javascript: no pasa
  assert.equal(b.adjunto?.miniatura, null);             // http plano no pasa
  assert.equal(b.adjunto?.url, 'https://x.blob.vercel-storage.com/a.png');
});

test('urlSegura: solo https y solo los hosts permitidos', () => {
  assert.equal(urlSegura('/logos/a.svg', esGmail), null);
  assert.equal(urlSegura('/\\evil.com/a', esGmail), null);
  assert.equal(urlSegura('data:image/png;base64,xx', esAlmacen), null);
  assert.equal(urlSegura('https://evil.com/#drafts', esGmail), null);
  assert.equal(urlSegura('https://mail.google.com/mail/u/0/#drafts', esGmail), 'https://mail.google.com/mail/u/0/#drafts');
  assert.equal(urlSegura('https://abc.private.blob.vercel-storage.com/p.png', esAlmacen), 'https://abc.private.blob.vercel-storage.com/p.png');
});

test('derivado y real se reconocen aunque el agente mande solo el nombre', () => {
  const ahora = Date.parse(T);
  const d = tarjetasNuevas(new Set(), [{ nodo: 'AO', modulo: 'RAD-2', tipo: 'tarjeta' }], [{ id: 'AO', nombre: 'Rodrigo Requena', cargo: 'Administrador de obra' }], ahora);
  const real = normalizarEventos([ev({ id: 'r2', tipo: 'tarjeta', titulo: 'Rodrigo validado', quien: { nombre: 'Rodrigo' } })]);
  assert.deepEqual(juntarEventos(d, real).map((e) => e.id), ['r2']);
});

test('tarjetas nuevas: solo las que aparecen, y el evento real reemplaza al derivado', () => {
  const personas = [{ id: 'JT', nombre: 'Martín', cargo: 'Jefe de terreno' }, { id: 'AO', nombre: 'Rodrigo Requena', cargo: 'Administrador de obra' }];
  const ahora = Date.parse(T);
  const d = tarjetasNuevas(new Set(['AO']), [{ nodo: 'AO', modulo: 'RAD-2', tipo: 'tarjeta' }, { nodo: 'JT', modulo: 'RAD-2', tipo: 'tarjeta' }], personas, ahora);
  assert.equal(d.length, 1);
  assert.equal(d[0].titulo, 'Martín pasó su tarjeta en RAD-2');
  const real = normalizarEventos([ev({ id: 'r1', tipo: 'tarjeta', titulo: 'Martín validado', quien: { nombre: 'Martín', modulo: 'RAD-2' }, t: new Date(ahora + 1500).toISOString() })]);
  const juntos = juntarEventos(d, real);
  assert.deepEqual(juntos.map((e) => e.id), ['r1']);
});

test('clasificar: alertas por severidad, borradores y propuestas aparte, contadores del día', () => {
  const ahora = Date.parse(T) + 60_000;
  const lista = normalizarEventos([
    ev({ id: 'a1', tipo: 'alerta', severidad: 'aviso', titulo: 'Viento 38 km/h' }),
    ev({ id: 'a2', tipo: 'alerta', severidad: 'critica', titulo: 'Fumando en bodega', t: '2026-12-20T14:59:00.000Z' }),
    ev({ id: 'c1', tipo: 'consulta' }),
    ev({ id: 'w1', tipo: 'whatsapp', canal: 'whatsapp', titulo: 'Plano S01 a Martín' }),
    ev({ id: 'p1', tipo: 'propuesta', estado: 'pendiente', titulo: 'Pedir 2 t de fierro', propuesta: { texto: 'Pedir 2 t de fierro' } }),
    ev({ id: 'b1', tipo: 'borrador', titulo: 'x', borrador: { para: 'OT', asunto: 'x' } }),
  ]);
  const c = clasificar(lista, ahora);
  assert.deepEqual(c.alertas.map((e) => e.id), ['a2', 'a1']);
  assert.deepEqual(c.propuestas.map((e) => e.id), ['p1']);
  assert.deepEqual(c.borradores.map((e) => e.id), ['b1']);
  assert.ok(!c.actividad.some((e) => e.tipo === 'borrador' || e.tipo === 'propuesta'));
  assert.deepEqual(c.contadores, { consultas: 1, tarjetas: 0, whatsapp: 1, llamadas: 0 });
});

test('haceCuanto', () => {
  const t = Date.parse(T);
  assert.equal(haceCuanto(T, t + 3000), 'ahora');
  assert.equal(haceCuanto(T, t + 42_000), 'hace 42 s');
  assert.equal(haceCuanto(T, t + 5 * 60_000), 'hace 5 min');
});
