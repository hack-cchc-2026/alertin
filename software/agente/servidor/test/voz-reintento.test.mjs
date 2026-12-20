// Reintento de la llamada de alerta si el teléfono devuelve «ocupado» (19-dic). Sin red: Twilio y la respuesta son falsos.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SECRETO = 's'.repeat(32);
Object.assign(process.env, {
  NODE_ENV: 'test', SIMULAR: 'whatsapp,llamada,correo,claude,bim,drive,stt,vision', MOTOR: 'reglas', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-voz-')), URL_PUBLICA: 'https://alertin.test',
  TWILIO_PARENT_SID: 'ACpadre', TWILIO_VOZ_KEY_SID: 'SKvoz', TWILIO_VOZ_KEY_SECRET: 'x', VOZ_SECRETO: SECRETO, TWILIO_VOICE_FROM: '+56229144549',
  ELEVENLABS_API_KEY: 'x', ELEVENLABS_AGENT_ID: 'agent_x',
});
const { _vaciarMemoria } = await import('../src/almacen.mjs');
const voz = await import('../src/voz.mjs');

let pedidas = [];
const twilio = async (url, op) => { if (String(url).includes('elevenlabs')) return new Response('<?xml version="1.0"?><Response><Connect><Stream url="wss://x"/></Connect></Response>', { status: 200 }); pedidas.push({ url: String(url), form: Object.fromEntries(new URLSearchParams(String(op.body))) }); return new Response(JSON.stringify({ sid: `CA${pedidas.length}`, status: 'queued' }), { status: 201 }); };
const resFalsa = () => { const r = { status: null, writeHead(s) { r.status = s; }, end() {} }; return r; };
const reqForm = (campos) => { const cuerpo = new URLSearchParams(campos).toString(); return { on(ev, fn) { if (ev === 'data') fn(cuerpo); if (ev === 'end') fn(); } }; };
const idDe = (form) => new URL(form.StatusCallback).searchParams.get('id');
const estado = (id, CallStatus, k = SECRETO) => voz.rutaVozEstado(reqForm({ CallStatus, To: '+56996745268' }), resFalsa(), new URL(`https://alertin.test/voz/estado?k=${k}&id=${id}`), twilio);

beforeEach(() => { pedidas = []; _vaciarMemoria?.(); });

test('la llamada de alerta pide a Twilio el aviso de término', async () => {
  const r = await voz.llamarConAlerta({ destino: '+56996745268', alerta: 'prueba' }, twilio);
  assert.equal(r.intento, 1);
  assert.equal(pedidas[0].form.StatusCallbackEvent, 'completed');
  assert.match(pedidas[0].form.Twiml, /<Connect>/, 'el TwiML del agente va dentro de la llamada (sin vuelta por /voz/saliente)');
  assert.equal(pedidas[0].form.Url, undefined);
  assert.match(pedidas[0].form.StatusCallback, /^https:\/\/alertin\.test\/voz\/estado\?k=s+&id=[0-9a-f-]{36}$/);
});

test('ocupado → un reintento inmediato con la misma alerta, y nunca un tercero', async () => {
  await voz.llamarConAlerta({ destino: '+56996745268', alerta: 'conversación sobre fumar marihuana', canal: 'canal de prevención' }, twilio);
  const r1 = await estado(idDe(pedidas[0].form), 'busy');
  assert.equal(r1.reintento, true);
  assert.equal(pedidas.length, 2);
  assert.equal(pedidas[1].form.To, '+56996745268');
  const r2 = await estado(idDe(pedidas[1].form), 'busy');
  assert.equal(r2.reintento, false, 'el 2.º ocupado no vuelve a llamar');
  assert.equal(pedidas.length, 2);
});

test('aviso repetido de Twilio no duplica el reintento', async () => {
  await voz.llamarConAlerta({ destino: '+56996745268', alerta: 'x' }, twilio);
  const id = idDe(pedidas[0].form);
  await estado(id, 'busy');
  assert.equal((await estado(id, 'busy')).reintento, false);
  assert.equal(pedidas.length, 2);
});

test('contestada, sin respuesta o secreto malo → no reintenta', async () => {
  await voz.llamarConAlerta({ destino: '+56996745268', alerta: 'x' }, twilio);
  const id = idDe(pedidas[0].form);
  assert.equal((await estado(id, 'completed')).reintento, false);
  assert.equal((await estado(id, 'no-answer')).reintento, false);
  assert.equal(await estado(id, 'busy', 'm'.repeat(32)), undefined); // 403
  assert.equal(pedidas.length, 1);
});
