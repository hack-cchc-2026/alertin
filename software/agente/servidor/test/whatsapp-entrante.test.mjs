// WhatsApp entrante: firma Twilio, identificación por número (regla 3), pasarela y TwiML con el plano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-wa-'));
Object.assign(process.env, {
  SIMULAR: 'todo', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test', OBRA_DEMO: 'CCHC',
  TWILIO_AUTH_TOKEN: 'token-de-prueba', URL_PUBLICA: 'https://tunel.ejemplo.test', DEMO_TOKEN: '',
  WHATSAPP_ACREDITADOS: '+56911112222=P04,+56933334444=P01,mal=formato',
});
const { firmaTwilio } = await import('../../whatsapp/twilio.mjs');
const { crearServidor } = await import('../src/servidor.mjs');
const { atenderEntrante, twiml } = await import('../src/whatsapp-entrante.mjs');

async function post(ruta, params, { firmar = true } = {}) {
  const srv = crearServidor().listen(0);
  await new Promise((ok) => srv.once('listening', ok));
  const firma = firmaTwilio('token-de-prueba', 'https://tunel.ejemplo.test' + ruta, params);
  const r = await fetch(`http://127.0.0.1:${srv.address().port}${ruta}`, {
    method: 'POST', body: new URLSearchParams(params).toString(),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(firmar ? { 'X-Twilio-Signature': firma } : {}) },
  });
  const cuerpo = await r.text(); srv.close();
  return { status: r.status, cuerpo, tipo: r.headers.get('content-type') };
}

test('sin firma o con firma mala: 403', async () => {
  const p = { From: 'whatsapp:+56933334444', Body: 'hola' };
  assert.equal((await post('/whatsapp/entrante', p, { firmar: false })).status, 403);
  const srv = crearServidor().listen(0); await new Promise((ok) => srv.once('listening', ok));
  const r = await fetch(`http://127.0.0.1:${srv.address().port}/whatsapp/entrante`, { method: 'POST', body: new URLSearchParams(p).toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Twilio-Signature': 'falsa' } });
  srv.close(); assert.equal(r.status, 403);
});

test('número no acreditado: «no está registrado en la obra»', async () => {
  const r = await post('/whatsapp/entrante', { From: 'whatsapp:+56900000000', Body: '¿cuánto cuesta el moldaje?', MessageSid: 'SM1' });
  assert.equal(r.status, 200); assert.match(r.tipo, /xml/);
  assert.match(r.cuerpo, /no está registrado en la obra/);
});

test('capataz acreditado por .env pide un costo: denegado, sin montos', async () => {
  const a = await atenderEntrante({ From: 'whatsapp:+56911112222', Body: '¿Cuánto cuesta la partida de moldaje?' });
  assert.equal(a.ctx.cargo, 'capataz'); assert.equal(a.ctx.obra_id, 'CCHC'); assert.equal(a.ctx.telefono, '+56911112222');
  assert.equal(a.decision, 'denegada');
  assert.doesNotMatch(JSON.stringify(a.mensajes), /\$\d/);
});

test('administradora pide el costo por WhatsApp: llega el monto en la respuesta, a su número', async () => {
  const a = await atenderEntrante({ From: 'whatsapp:+56933334444', Body: '¿Cuánto cuesta la partida de moldaje?' });
  assert.equal(a.ctx.cargo, 'administrador_obra');
  assert.match(a.mensajes[0].texto, /presupuesto \$/);
});

test('plano por WhatsApp: TwiML con texto y <Media> pública de S01 rev. R03', async () => {
  const r = await post('/whatsapp/entrante', { From: 'whatsapp:+56955550103', Body: 'mándame la planta del subterráneo menos uno', MessageSid: 'SM2' });
  assert.equal(r.status, 200);
  assert.match(r.cuerpo, /<Media>https:\/\/tunel\.ejemplo\.test\/planos\/S01-revR03\.png<\/Media>/);
  assert.match(r.cuerpo, /S01 rev\. R03/);
  const wa = fs.readFileSync(path.join(SALIDA, 'whatsapp.jsonl'), 'utf8');
  assert.match(wa, /"modo":"respuesta"/, 'no se manda un segundo WhatsApp por la API');
});

test('estado con firma: 204', async () => {
  const r = await post('/whatsapp/estado', { MessageSid: 'SM2', MessageStatus: 'delivered', To: 'whatsapp:+56955550103' });
  assert.equal(r.status, 204);
});

test('TwiML escapa el texto', () => {
  assert.equal(twiml([{ texto: 'a < b & "c"' }]), '<?xml version="1.0" encoding="UTF-8"?><Response><Message><Body>a &lt; b &amp; &quot;c&quot;</Body></Message></Response>');
});
