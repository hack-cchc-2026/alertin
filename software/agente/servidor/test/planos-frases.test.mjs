// Frases reales de terreno para pedir planos y anotar (19-dic, pedido de Martín por WhatsApp).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clasificarIntencion, extraerLugar, extraerCruces, textoAnotacion } from '../src/clasificar.mjs';

const PLANOS = [
  ['Alertin necesito el detalle del plano planta del piso -1 de la cámara chilena de la construcción', -1],
  ['Necesito la losa subterránea 01', -1], ['Mándame la S01', -1], ['la lámina del subterráneo 01', -1],
  ['mándame la planta S-1', -1], ['el plano del sótano 1', -1], ['nivel menos 1', -1], ['plano del subterráneo menos uno', -1],
  ['Necesito la planta del piso 4', 4], ['el cuarto piso', 4], ['pásame el nivel 4', 4], ['Necesito el plano de la losa del piso 4', 4], ['mándame la P04', 4],
];
for (const [f, piso] of PLANOS) test(`plano: «${f}» → piso ${piso}`, () => {
  const r = clasificarIntencion(f);
  assert.equal(r.tipo, 'planos_vigentes');
  assert.equal(r.args.piso, piso);
});

test('lugar: piso -1 y subterráneo 01 son el mismo nivel', () => {
  assert.equal(extraerLugar('piso -1').piso, -1);
  assert.equal(extraerLugar('losa subterránea 01').piso, -1);
  assert.equal(extraerLugar('piso 4').piso, 4);
});

test('anotación en varios pilares: cruces y texto', () => {
  const f = 'Anota en los pilares C3 y C4 que hubo un problema en el hormigonado';
  const r = clasificarIntencion(f);
  assert.equal(r.tipo, 'anotacion_plano');
  assert.deepEqual(extraerCruces(f), [{ letra: 'C', numero: '3' }, { letra: 'C', numero: '4' }]);
  assert.equal(textoAnotacion(f), 'Hubo un problema en el hormigonado');
  assert.equal(textoAnotacion('Anota en el pilar D5 que el avance está al 80%'), 'El avance está al 80%');
});

test('borrador al administrador con las anotaciones', () => {
  assert.equal(clasificarIntencion('Prepara un borrador al administrador de obra con las anotaciones para que apruebe el nuevo plano').tipo, 'borrador_anotaciones');
  assert.equal(clasificarIntencion('Prepara un correo a Fabián diciéndole que tiene que detener la faena hasta recibir la lámina actualizada.').tipo, 'correo_contacto');
});

test('tarjetas físicas: alias UID real>ficticio en MODULOS_TARJETAS', async () => {
  const { tarjetasDe, aliasTarjeta, } = await import('../src/firmware/modulos.mjs');
  const v = 'RAD-2=AA0000B1>04D49C|AA0000C2>04B211|AA0000D3>04C35A|04D49C,RAD-4=04C35A';
  assert.deepEqual([...tarjetasDe('RAD-2', v)].sort(), ['04B211', '04C35A', '04D49C']);
  assert.equal(aliasTarjeta('RAD-2', 'aa0000b1', v), '04D49C');
  assert.equal(aliasTarjeta('RAD-2', '04B211', v), '04B211');
  assert.equal(aliasTarjeta('RAD-4', 'AA0000B1', v), 'AA0000B1', 'el alias es por módulo');
  assert.equal(tarjetasDe('RAD-4', v).has('AA0000B1'), false);
});
