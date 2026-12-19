// node --test software/telefono/   (sin red: fetch simulado)
import test from 'node:test';
import assert from 'node:assert/strict';
import { llamarConversacional, primerMensaje, cuerpoLlamada } from './llamar.mjs';

const ENV = { ELEVENLABS_API_KEY: 'k', ELEVENLABS_AGENT_ID: 'agent_x', ELEVENLABS_PHONE_NUMBER_ID: 'phnum_x' };
const ALERTA = { destino: '+56 9 5555 0101', alerta: 'conversación sobre fumar marihuana, en la bodega del subterráneo 1', canal: 'en el canal prevención de riesgos', hora: '12:40' };

test('primer mensaje: qué, dónde y canal, sin nombres', () => {
  assert.equal(primerMensaje(ALERTA),
    'Hola, habla Alertín. Alerta en el canal prevención de riesgos: conversación sobre fumar marihuana, en la bodega del subterráneo 1. ¿Quieres que te diga dónde están y qué hago?');
  assert.match(primerMensaje({ alerta: 'carga pendulando', canal: 'canal grúa' }), /Alerta en el canal grúa: carga pendulando\./);
  assert.match(primerMensaje({}), /hay una alerta de seguridad/);
});

test('cuerpo: E.164, variables dinámicas y override del primer mensaje', () => {
  const c = cuerpoLlamada(ALERTA, ENV);
  assert.equal(c.to_number, '+56955550101');
  assert.equal(c.agent_id, 'agent_x');
  assert.equal(c.agent_phone_number_id, 'phnum_x');
  assert.equal(c.conversation_initiation_client_data.dynamic_variables.tipo_llamada, 'saliente_alerta');
  assert.equal(c.conversation_initiation_client_data.dynamic_variables.hora_alerta, '12:40');
  assert.throws(() => cuerpoLlamada({ ...ALERTA, destino: '5555' }, ENV), /E\.164/);
});

test('llama a ElevenLabs y devuelve ids', async () => {
  let pedido;
  const fetchImpl = async (url, opts) => { pedido = { url, opts }; return new Response(JSON.stringify({ success: true, conversation_id: 'conv_1', callSid: 'CA1' }), { status: 200 }); };
  const r = await llamarConversacional(ALERTA, { env: ENV, fetchImpl });
  assert.equal(r.conversation_id, 'conv_1');
  assert.equal(r.call_sid, 'CA1');
  assert.match(pedido.url, /convai\/twilio\/outbound-call$/);
  assert.equal(pedido.opts.headers['xi-api-key'], 'k');
});

test('falla con error claro: sin variables o respuesta mala (el servidor cae al mensaje fijo)', async () => {
  await assert.rejects(llamarConversacional(ALERTA, { env: {}, fetchImpl: async () => { throw new Error('no debe llamar'); } }), /falta ELEVENLABS_API_KEY/);
  const malo = async () => new Response(JSON.stringify({ detail: { message: 'phone number not found' } }), { status: 404 });
  await assert.rejects(llamarConversacional(ALERTA, { env: ENV, fetchImpl: malo }), /ElevenLabs 404: phone number not found/);
  const sinExito = async () => new Response(JSON.stringify({ success: false, message: 'busy' }), { status: 200 });
  await assert.rejects(llamarConversacional(ALERTA, { env: ENV, fetchImpl: sinExito }), /busy/);
});
