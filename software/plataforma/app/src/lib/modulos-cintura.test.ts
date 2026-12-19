// npm test  (Node con type stripping, sin paquetes nuevos)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esIdModulo, normalizarModulos, origenAgente, ultimaSenalTexto, urlEsquema, urlMonitor, wifiTexto } from './modulos-cintura.ts';

test('esIdModulo: solo mayúsculas, dígitos y guion, hasta 16', () => {
  assert.ok(esIdModulo('RAD-2'));
  assert.ok(esIdModulo('A'));
  for (const malo of ['', 'rad-2', 'RAD 2', 'RAD-2/../x', 'A'.repeat(17), '<script>', 'RAD_2', 2]) assert.equal(esIdModulo(malo), false, String(malo));
});

test('origenAgente: https o localhost; nada más', () => {
  assert.equal(origenAgente('https://agente.ejemplo.cl/firmware?x=1'), 'https://agente.ejemplo.cl');
  assert.equal(origenAgente('http://localhost:8799'), 'http://localhost:8799');
  assert.equal(origenAgente('http://agente.ejemplo.cl'), null);
  assert.equal(origenAgente('javascript:alert(1)'), null);
  assert.equal(origenAgente(''), null);
  assert.equal(origenAgente(undefined), null);
});

test('normalizarModulos: contrato del agente, arreglo u objeto, descarta basura y duplicados', () => {
  const fila = { modulo: 'RAD-2', en_linea: true, ultima_senal: '2026-12-19T12:00:00Z', version_firmware: '0.4.1', estado_version: 'al_dia', wifi_rssi: -58.4, maquina: 'reposo' };
  const xs = normalizarModulos([fila, { ...fila }, { modulo: 'malo id' }, null, 'x', { modulo: 'RAD-9', en_linea: 'true', estado_version: 'desactualizada' }]);
  assert.equal(xs.length, 2);
  assert.deepEqual(xs[0], { modulo: 'RAD-2', enLinea: true, ultimaSenal: Date.parse('2026-12-19T12:00:00Z'), versionFirmware: '0.4.1', estadoVersion: 'al_dia', wifiRssi: -58, maquina: 'reposo' });
  assert.equal(xs[1].enLinea, false, 'solo true literal cuenta como en línea');
  assert.equal(xs[1].estadoVersion, 'desactualizada');
  assert.equal(xs[1].ultimaSenal, null);
  assert.equal(normalizarModulos({ modulos: [fila] }).length, 1);
  assert.deepEqual(normalizarModulos({ error: 'x' }), []);
  assert.deepEqual(normalizarModulos(null), []);
});

test('normalizarModulos: en línea primero y fecha en segundos o ms', () => {
  const xs = normalizarModulos([
    { modulo: 'RAD-1', en_linea: false, ultima_senal: 1_766_145_600 },
    { modulo: 'RAD-3', en_linea: true, ultima_senal: 1_766_145_600_000 },
  ]);
  assert.deepEqual(xs.map((m) => m.modulo), ['RAD-3', 'RAD-1']);
  assert.equal(xs[0].ultimaSenal, xs[1].ultimaSenal);
});

test('textos: última señal y wifi', () => {
  assert.equal(ultimaSenalTexto({ ultimaSenal: null }, 0), 'sin señal todavía');
  assert.equal(ultimaSenalTexto({ ultimaSenal: 1000 }, 4000), 'hace 3 s');
  assert.equal(wifiTexto(-55).nivel, 'buena');
  assert.equal(wifiTexto(-70).nivel, 'media');
  assert.equal(wifiTexto(-80).texto, 'débil · -80 dBm');
  assert.equal(wifiTexto(null).texto, 'sin dato');
});

test('urlMonitor y urlEsquema: parámetros codificados', () => {
  assert.equal(urlMonitor('https://a.cl', 'RAD-2', 't&k=1'), 'https://a.cl/firmware?vista=monitor&modulo=RAD-2&token=t%26k%3D1');
  assert.equal(urlEsquema('https://a.cl', 'tok'), 'https://a.cl/firmware/esquema?vista=monitor&token=tok');
});

test('el agente dice «atrasado» → se muestra «actualizar»', () => {
  const [m] = normalizarModulos({ modulos: [{ modulo: 'RAD-2', en_linea: true, estado_version: 'atrasado' }] });
  assert.equal(m.estadoVersion, 'desactualizada');
});
