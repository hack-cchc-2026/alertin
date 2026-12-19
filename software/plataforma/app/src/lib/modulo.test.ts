// npm test  (Node con type stripping, sin paquetes nuevos)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarEvento, aplicarEstado, conexionModulo, describirEvento, fallasDe, haceCuanto, nombreMaquina, segundos,
  semaforoLatencia, ultimaTarjeta, MAX_EVENTOS,
} from './modulo.ts';
import type { EstadoModulo, EventoModulo } from './tipos.ts';

const ev = (id: string, tipo: EventoModulo['tipo'], extra: Partial<EventoModulo> = {}): EventoModulo => ({
  id, obra_id: 'A', dispositivo_id: 'RAD-2', tipo, payload: {}, uid: null, membresia_id: null, cargo: null, permitido: null,
  ocurrido_en: '2026-12-19T12:00:00Z', creado_en: '2026-12-19T12:00:00Z', ...extra,
});
const est = (id: string, visto: string, extra: Partial<EstadoModulo> = {}): EstadoModulo => ({
  obra_id: 'A', dispositivo_id: id, maquina: 'reposo', version: '0.1.0', heap: null, uptime_s: null, wifi_rssi: null,
  bateria_mv: null, latencia_tarjeta_ms: null, capturas: null, fallas: {}, visto_en: visto, ocurrido_en: visto, ...extra,
});

test('describirEvento: cada tipo en español y sin inventar', () => {
  assert.equal(describirEvento(ev('1', 'hola', { payload: { version: '0.1.0' } })), 'Módulo encendido · v0.1.0');
  assert.equal(describirEvento(ev('1', 'hola')), 'Módulo encendido');
  assert.equal(describirEvento(ev('2', 'tarjeta', { uid: '****7F', permitido: true })), 'Tarjeta ****7F');
  assert.equal(describirEvento(ev('2', 'tarjeta', { uid: '****01', permitido: false })), 'Tarjeta ****01 · no válida');
  assert.equal(describirEvento(ev('3', 'boton', { payload: { boton: 'consulta', estado: 'apretado' } })), 'CONSULTA apretado');
  assert.equal(describirEvento(ev('3', 'boton', { payload: { boton: 'consulta', estado: 'suelto' } })), 'CONSULTA suelto');
  assert.equal(describirEvento(ev('4', 'audio_fin', { payload: { motivo: 'soltó', duracion_ms: 2400 } })), 'Fin de la captura · soltó · 2,40 s');
  assert.equal(describirEvento(ev('4', 'audio_fin')), 'Fin de la captura');
  assert.equal(describirEvento(ev('5', 'error', { payload: { pieza: 'nfc', detalle: 'RC522 no responde' } })), 'Falla en lector de tarjetas: RC522 no responde');
  assert.equal(describirEvento(ev('5', 'error', { payload: { pieza: 'rara' } })), 'Falla en rara');
});

test('describirEvento: un payload raro no rompe ni se cuela como HTML', () => {
  assert.equal(describirEvento(ev('6', 'hola', { payload: { version: { x: 1 } } })), 'Módulo encendido');
  assert.equal(describirEvento(ev('6', 'error', { payload: { pieza: ['a'], detalle: null } })), 'Falla en otra pieza');
});

test('conexionModulo: 15 s es el borde', () => {
  const ahora = Date.parse('2026-12-19T12:00:30Z');
  assert.equal(conexionModulo('2026-12-19T12:00:30Z', ahora).estado, 'en_linea');
  assert.equal(conexionModulo('2026-12-19T12:00:15Z', ahora).estado, 'en_linea');   // justo 15 s
  assert.equal(conexionModulo('2026-12-19T12:00:14Z', ahora).estado, 'sin_senal');  // 16 s
  assert.equal(conexionModulo(null, ahora).estado, 'sin_senal');
  assert.equal(conexionModulo('basura', ahora).estado, 'sin_senal');
  assert.equal(conexionModulo('2026-12-19T12:05:00Z', ahora).haceMs, 0, 'reloj adelantado: nunca tiempo negativo');
});

test('haceCuanto', () => {
  assert.equal(haceCuanto(4_000), 'hace 4 s');
  assert.equal(haceCuanto(125_000), 'hace 2 min');
  assert.equal(haceCuanto(3 * 3600_000), 'hace 3 h');
  assert.equal(haceCuanto(null), 'sin datos');
});

test('semaforoLatencia: meta < 1 s; sin dato dice «sin medir», no 0', () => {
  assert.deepEqual(semaforoLatencia(640), { nivel: 'ok', texto: '0,64 s' });
  assert.equal(semaforoLatencia(999).nivel, 'ok');
  assert.equal(semaforoLatencia(1000).nivel, 'lento');
  assert.equal(semaforoLatencia(1999).nivel, 'lento');
  assert.equal(semaforoLatencia(2000).nivel, 'muy_lento');
  assert.deepEqual(semaforoLatencia(null), { nivel: 'sin_medir', texto: 'sin medir' });
  assert.deepEqual(semaforoLatencia(undefined), { nivel: 'sin_medir', texto: 'sin medir' });
  assert.equal(semaforoLatencia(0).nivel, 'ok', 'cero medido es un dato');
});

test('segundos y nombreMaquina', () => {
  assert.equal(segundos(1250), '1,25 s');
  assert.equal(nombreMaquina('captando'), 'Escuchando');
  assert.equal(nombreMaquina('con tarjeta'), 'Con tarjeta');
  assert.equal(nombreMaquina(null), 'Sin datos');
  assert.equal(nombreMaquina('inventada'), 'inventada');
});

test('fallasDe: la última por pieza, la más nueva primero; vacío = sin fallas', () => {
  assert.deepEqual(fallasDe({ fallas: {} }), []);
  const f = fallasDe({ fallas: { nfc: { detalle: 'a', en: '2026-12-19T12:00:00Z' }, wifi: { detalle: 'b', en: '2026-12-19T12:05:00Z' } } });
  assert.deepEqual(f.map((x) => x.pieza), ['wifi', 'nfc']);
  assert.equal(f[1].nombre, 'lector de tarjetas');
});

test('la última tarjeta sigue ahí aunque lleguen muchos hechos después', () => {
  let xs: EventoModulo[] = [ev('t', 'tarjeta', { uid: '****7F', permitido: true })];
  assert.equal(ultimaTarjeta(xs)?.uid, '****7F');
  for (let i = 0; i < 30; i++) xs = agregarEvento(xs, ev(`b${i}`, 'boton'));
  assert.equal(ultimaTarjeta(xs)?.uid, '****7F');
  assert.equal(ultimaTarjeta([]), null);
});

test('agregarEvento: sin repetidos y con tope', () => {
  let xs: EventoModulo[] = [];
  xs = agregarEvento(xs, ev('a', 'hola'));
  xs = agregarEvento(xs, ev('a', 'hola'));
  assert.equal(xs.length, 1);
  for (let i = 0; i < 100; i++) xs = agregarEvento(xs, ev(`x${i}`, 'boton'));
  assert.equal(xs.length, MAX_EVENTOS);
  assert.equal(xs[0].id, 'x99');
});

test('aplicarEstado: una fila por módulo, y una más vieja no pisa a la nueva', () => {
  let xs = aplicarEstado([], est('RAD-4', '2026-12-19T12:00:10Z'));
  xs = aplicarEstado(xs, est('RAD-2', '2026-12-19T12:00:10Z'));
  assert.deepEqual(xs.map((x) => x.dispositivo_id), ['RAD-2', 'RAD-4']);
  xs = aplicarEstado(xs, est('RAD-2', '2026-12-19T12:00:20Z', { maquina: 'captando' }));
  assert.equal(xs.length, 2);
  xs = aplicarEstado(xs, est('RAD-2', '2026-12-19T12:00:05Z', { maquina: 'reposo' }));
  assert.equal(xs.find((x) => x.dispositivo_id === 'RAD-2')?.maquina, 'captando');
});
