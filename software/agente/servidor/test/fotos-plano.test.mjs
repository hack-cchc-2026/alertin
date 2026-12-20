// 20-dic: Rodrigo pidió por audio nubes sobre «ese último plano» y reenvió la lámina. Alertín no la tomaba y la foto
// quedaba sin revisar (producción sin ANTHROPIC_API_KEY). Sin red: plataforma BIM simulada y OpenRouter falso.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

Object.assign(process.env, {
  SIMULAR: 'whatsapp,llamada,voz,correo,claude,drive,bim', MOTOR: 'reglas', NODE_ENV: 'test', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-fp-')), URL_PUBLICA: 'https://tunel.ejemplo.test', DEMO_TOKEN: '',
});
const { resolverTarjeta } = await import('../src/pasarela.mjs');
const { responder, retomarAnotacion } = await import('../src/agente.mjs');
const mem = await import('../src/conectores/memoria.mjs');
const { clienteOpenRouter } = await import('../src/medios/interpretar.mjs');
const ctx = () => ({ ...resolverTarjeta('04B211').ctx, telefono: '+56900000001' });
beforeEach(() => mem._olvidarTodo());

const PIE = 'Alertín · Obra Sede CChC (demo): lámina S01 rev. R03, Planta subterráneo -1 · lobby, auditorio (nivel alto), cafetería y salones; NPT −4,88';

test('la lámina se lee del pie de un plano de Alertín reenviado', () => {
  assert.deepEqual(mem.laminaEnTexto(PIE), { codigo: 'S01', revision: 'R03' });
  assert.equal(mem.laminaEnTexto('hola, ¿cómo va todo?'), null);
});

test('sin lámina, la anotación queda esperando y «ese plano» la retoma con la lámina reenviada', async () => {
  const c = ctx();
  const r1 = await responder(c, 'anota en los pilares C3, C4 y C5 que falta revisar el moldaje', { canal: 'whatsapp' });
  assert.equal(r1.decision, 'aclarar');
  assert.match(r1.voz, /Reenvíame el plano/);
  assert.equal(await mem.hayAnotacionPendiente(c), true);
  await mem.recordarLamina(c, { codigo: 'S01', revision: 'R03', origen: 'reenvio' }); // lo hace medios al ver el pie
  const r2 = await responder(c, 'Ese plano', { canal: 'whatsapp' });
  assert.equal(r2.decision, 'propuesta', r2.voz);
  assert.match(r2.voz, /S01/);
  assert.equal(await mem.hayAnotacionPendiente(c), false);
});

test('«en la S01» también retoma; sin pendiente, «ese plano» pregunta qué anotar', async () => {
  const c = ctx();
  await responder(c, 'anota en los pilares C3 y C4 que hubo un problema en el hormigonado', { canal: 'whatsapp' });
  const r = await responder(c, 'en la S01', { canal: 'whatsapp' });
  assert.equal(r.decision, 'propuesta', r.voz);
  const r3 = await retomarAnotacion(c, 'ese plano');
  assert.match(r3.voz, /Tengo la lámina S01/);
});

test('visión por OpenRouter: misma forma que el SDK, imagen en formato image_url y JSON limpio', async () => {
  let cuerpo;
  const c = clienteOpenRouter(async (_u, op) => { cuerpo = JSON.parse(op.body); return new Response(JSON.stringify({ choices: [{ message: { content: '```json\n{"clase":"plano_o_documento","riesgos":[],"descripcion":"Planta","respuesta":null}\n```' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200 }); });
  const r = await c.messages.create({ system: 's', max_tokens: 100, output_config: { format: { schema: { type: 'object' } } }, messages: [{ role: 'user', content: [{ type: 'image', source: { media_type: 'image/png', data: 'QUJD' } }, { type: 'text', text: 'hola' }] }] });
  assert.equal(cuerpo.messages[1].content[0].image_url.url, 'data:image/png;base64,QUJD');
  assert.equal(JSON.parse(r.content[0].text).clase, 'plano_o_documento');
  assert.equal(r.usage.input_tokens, 10);
});
