import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nodoDeNombre, normalizarActivos } from './activos.ts';

const NODOS = [{ id: 'AO', nombre: 'Rodrigo Requena' }, { id: 'JT', nombre: 'Martín' }, { id: 'SUPK', nombre: 'Park Ji-ho' }];

test('el nombre del agente se cruza con el nodo (tildes y «(ficticio)» no importan)', () => {
  assert.equal(nodoDeNombre('Martin', NODOS), 'JT');
  assert.equal(nodoDeNombre('Park Ji-ho (ficticio)', NODOS), 'SUPK');
  assert.equal(nodoDeNombre('Alguien', NODOS), null);
});

test('activos por tarjeta y destinatario del aviso; basura se ignora', () => {
  const r = normalizarActivos({ activos: [{ nombre: 'Rodrigo Requena', modulo: 'RAD-2' }, { nombre: 'Rodrigo Requena', modulo: 'PANEL' }, 'x', null], aviso: { nombre: 'Park Ji-ho', idioma: 'ko', texto_es: 'Se detiene el izaje', texto: '인양 작업을 중지합니다.', modulo: 'RAD-4' } }, NODOS);
  assert.deepEqual(r.activos.map((a) => [a.nodo, a.tipo]), [['AO', 'tarjeta'], ['SUPK', 'aviso']]);
  assert.equal(r.aviso?.nodo, 'SUPK');
  assert.deepEqual(normalizarActivos(null, NODOS), { activos: [], aviso: null });
});
