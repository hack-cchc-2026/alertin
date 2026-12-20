import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodoDeNombre, normalizarActivos } from './activos.ts';

const NODOS = [{ id: 'AO', nombre: 'Rodrigo Requena' }, { id: 'JT', nombre: 'Martín' }, { id: 'CAPH', nombre: 'Jean Pierre Louis' }];

test('el nombre del agente se cruza con el nodo (tildes y «(ficticio)» no importan)', () => {
  assert.equal(nodoDeNombre('Martin', NODOS), 'JT');
  assert.equal(nodoDeNombre('Jean Pierre Louis (ficticio)', NODOS), 'CAPH');
  assert.equal(nodoDeNombre('Alguien', NODOS), null);
});

test('activos por tarjeta y destinatario del aviso; basura se ignora', () => {
  const r = normalizarActivos({ activos: [{ nombre: 'Rodrigo Requena', modulo: 'RAD-2' }, { nombre: 'Rodrigo Requena', modulo: 'PANEL' }, 'x', null], aviso: { nombre: 'Jean Pierre Louis', idioma: 'ht', texto_es: 'Se detiene el izaje', texto: 'Jean, nou kanpe leve chaj yo.', modulo: 'RAD-4' } }, NODOS);
  assert.deepEqual(r.activos.map((a) => [a.nodo, a.tipo]), [['AO', 'tarjeta'], ['CAPH', 'aviso']]);
  assert.equal(r.aviso?.nodo, 'CAPH');
  assert.deepEqual(normalizarActivos(null, NODOS), { activos: [], aviso: null });
});
