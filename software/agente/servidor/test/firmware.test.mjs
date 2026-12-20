// Módulo directo por wifi e interfaz de firmware: token por módulo, telemetría con historial acotado y desconexiones,
// versiones, consulta por voz (Scribe → pasarela → texto a voz PCM 16 kHz → WAV), audio de un solo uso y respaldo.
// Sin red ni créditos: fetch de ElevenLabs falso.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const TOK_A = 'tok-modulo-rad2-0123456789abcdef', TOK_B = 'tok-modulo-rad4-0123456789abcdef';
delete process.env.ANTHROPIC_API_KEY;
Object.assign(process.env, {
  SIMULAR: 'whatsapp,llamada,correo,claude', MOTOR: 'reglas', NODE_ENV: 'test', OBRA_DEMO: 'CCHC',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-fw-')),
  ELEVENLABS_API_KEY: 'llave-falsa', ELEVENLABS_VOICE_ID: 'voz-falsa',
  MODULOS_TOKENS: `RAD-2=${TOK_A}, RAD-4=${TOK_B}, MAL=corto`,
  MODULOS_TARJETAS: 'RAD-2=04D49C|04B211|049901|a1b2c3d4>04C35A', ELEVENLABS_TOPE_DIA: '1000', DEMO_TOKEN: 'token-del-panel-de-pruebas-0123456789',
});
const { crearServidor } = await import('../src/servidor.mjs');
const A = await import('../src/firmware/audio.mjs');
const T = await import('../src/firmware/telemetria.mjs');
const M = await import('../src/firmware/modulos.mjs');
const { _olvidarTarjetasVistas } = await import('../src/firmware/rutas.mjs');

// ElevenLabs falso: registra las llamadas; el comportamiento se elige por prueba.
let llamadas = [], sttTexto = 'mándame el plano de la losa 8', ttsFalla = false;
A._usarFetch(async (url, op) => {
  llamadas.push(String(url));
  if (String(url).includes('speech-to-text')) return new Response(JSON.stringify({ text: sttTexto, language_code: 'spa' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  if (String(url).includes('text-to-speech')) {
    if (ttsFalla && !JSON.parse(op.body).text.startsWith('Lo busco')) return new Response('caído', { status: 503 });
    assert.match(String(url), /output_format=pcm_16000/);
    return new Response(A.tono(300), { status: 200 });
  }
  return new Response('no', { status: 404 });
});

let srv, base;
before(async () => { srv = crearServidor(); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => srv.close());
beforeEach(() => { llamadas = []; sttTexto = 'mándame el plano de la losa 8'; ttsFalla = false; M._olvidarFrecuencias(); _olvidarTarjetasVistas(); });

const TUNEL = { 'x-forwarded-for': '203.0.113.9' }; // como si viniera de afuera (no loopback)
const bearer = (t) => ({ Authorization: `Bearer ${t}`, ...TUNEL });
const tel = (cuerpo, h = bearer(TOK_A)) => fetch(base + '/modulo/telemetria', { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(cuerpo) });
const wav = (seg) => A.pcmAWav(A.tono(seg * 1000, 523));
// Las pruebas no esperan 1,5 s entre consultas: se olvida el límite antes de cada una (el límite se prueba aparte).
const audio = (buf, h = bearer(TOK_A), extra = {}) => { M._olvidarFrecuencias(); return fetch(base + '/modulo/audio', { method: 'POST', headers: { 'Content-Type': 'audio/wav', ...h, ...extra }, body: buf }); };
const tarjeta = (uid, tok = TOK_A) => fetch(base + '/modulo/evento', { method: 'POST', headers: { 'Content-Type': 'application/json', ...bearer(tok) }, body: JSON.stringify({ tipo: 'tarjeta', uid, modulo: 'OTRO' }) }).then((r) => r.json());

test('tokens: lista de módulos permitidos, ≥ 24 caracteres, solo en cabecera', async () => {
  assert.deepEqual(M.modulosPermitidos().sort(), ['RAD-2', 'RAD-4']);
  assert.equal((await tel({ wifi_rssi: -60 }, TUNEL)).status, 401, 'sin token');
  assert.equal((await tel({ wifi_rssi: -60 }, bearer('tok-equivocado-0123456789abcdef'))).status, 401, 'token malo');
  assert.equal((await tel({ wifi_rssi: -60 }, bearer('corto'))).status, 401, 'token corto no vale');
  const r = await fetch(`${base}/modulo/telemetria?token=${TOK_A}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...TUNEL }, body: '{}' });
  assert.equal(r.status, 401, 'el token en la URL no sirve');
  assert.equal((await fetch(base + '/firmware', { headers: bearer(TOK_A) })).status, 403, 'el token del módulo no abre el panel');
  assert.equal((await fetch(base + '/firmware/api/estado', { headers: bearer(TOK_A) })).status, 403, 'ni lee el estado');
});

test('telemetría: guarda lo permitido, responde eco y estado de versión, frena la frecuencia y el tamaño', async () => {
  const r = await tel({ modulo: 'RAD-4', version_firmware: '1.0.0', uptime_s: 100, heap: 180000, wifi_rssi: -61, maquina: 1, seq: 7, rtt_ms: 90, latencias: { tarjeta_cargo_ms: 420, '<x>': 3 }, contadores: { reconexiones_wifi: 0 }, extra: 'no se guarda' });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.modulo, 'RAD-2', 'el módulo es el del token, no el del cuerpo');
  assert.equal(j.eco_seq, 7);
  assert.equal(j.estado_version, 'al_dia', 'la versión que reporta queda registrada sola');
  assert.equal(j.intervalo_s, 5);
  assert.equal((await tel({ wifi_rssi: -60 })).status, 429, 'máximo 1 por segundo');
  M._olvidarFrecuencias();
  const grande = await tel({ relleno: 'x'.repeat(5000) });
  assert.equal(grande.status, 413);
  const e = await (await fetch(base + '/firmware/api/estado')).json();
  const m = e.modulos.find((x) => x.modulo === 'RAD-2');
  assert.equal(m.en_linea, true);
  assert.equal(m.wifi_rssi, -61);
  assert.equal(m.maquina, 'reposo', 'el número de la trama se traduce');
  assert.deepEqual(m.latencias_esp, { tarjeta_cargo_ms: 420 }, 'claves raras fuera');
  assert.equal(m.extra, undefined);
  assert.ok(!e.modulos.some((x) => x.modulo === 'RAD-4'), 'RAD-4 no habló');
});

test('telemetría: desconexión (> 15 s), reinicio, error de pieza y cambio de versión quedan como eventos; historial acotado', async () => {
  const t0 = Date.now();
  await T.registrarMuestra('RAD-9', { version: '1.0.0', uptime_s: 500 }, { ahora: t0 });
  const { desconexion_ms } = await T.registrarMuestra('RAD-9', { uptime_s: 3, version: '1.1.0', errores: [{ pieza: 4, codigo: 2, detalle: 'sin AP' }] }, { ahora: t0 + 40_000 });
  assert.equal(desconexion_ms, 40_000);
  for (let i = 0; i < T.MAX_MUESTRAS + 20; i++) await T.registrarMuestra('RAD-9', { uptime_s: 10 + i }, { ahora: t0 + 41_000 + i * 1000 });
  const r = (await T.resumen(t0 + 41_000 + (T.MAX_MUESTRAS + 19) * 1000)).modulos.find((x) => x.modulo === 'RAD-9');
  assert.equal(r.desconexiones, 1);
  assert.equal(r.muestras.length, T.MAX_MUESTRAS);
  const tipos = r.eventos.map((e) => e.tipo);
  for (const t of ['desconexion', 'reinicio', 'version', 'error']) assert.ok(tipos.includes(t), t);
  assert.match(r.eventos.find((e) => e.tipo === 'error').detalle, /^wifi #2: sin AP/);
  const despues = (await T.resumen(t0 + 41_000 + (T.MAX_MUESTRAS + 19) * 1000 + 16_000)).modulos.find((x) => x.modulo === 'RAD-9');
  assert.equal(despues.en_linea, false, 'más de 15 s sin señal');
});

test('el puente (ESTADO y HOLA de /modulo/evento) alimenta la misma telemetría', async () => {
  await fetch(base + '/modulo/evento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modulo: 'RAD-7', tipo: 'hola', version: '0.9.0', proto: 1 }) });
  await fetch(base + '/modulo/evento', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modulo: 'RAD-7', tipo: 'estado', maquina: 'reposo', heap: 1, uptime_s: 5, wifi_rssi: -70 }) });
  const m = (await (await fetch(base + '/firmware/api/estado')).json()).modulos.find((x) => x.modulo === 'RAD-7');
  assert.equal(m.version, '0.9.0'); assert.equal(m.fuente, 'puente'); assert.equal(m.wifi_rssi, -70);
});

test('versiones: se registran solas la primera vez que un módulo las reporta; orden numérico; las simuladas no cuentan', async () => {
  const t0 = Date.now();
  await T.registrarMuestra('RAD-5', { version_firmware: '1.2.0' }, { ahora: t0 });
  await T.registrarMuestra('RAD-6', { version_firmware: '1.10.0' }, { ahora: t0 });
  await T.registrarMuestra('RAD-6', { version_firmware: '1.10.0' }, { ahora: t0 + 1000 });
  await T.registrarMuestra('SIM-1', { version_firmware: '9.9.9' }, { fuente: 'simulado', ahora: t0 });
  const e = await (await fetch(base + '/firmware/api/estado')).json();
  assert.equal(e.ultima_version, '1.10.0', 'orden numérico, no alfabético');
  assert.equal(e.versiones.filter((v) => v.version === '1.10.0').length, 1, 'una sola vez');
  assert.equal(e.versiones.find((v) => v.version === '1.10.0').modulo, 'RAD-6');
  assert.ok(!e.versiones.some((v) => v.version === '9.9.9'), 'los datos simulados no registran versiones');
  assert.equal(e.modulos.find((m) => m.modulo === 'RAD-5').estado_version, 'atrasado');
  assert.equal(T.estadoVersion(null, '1.10.0'), 'desconocida');
  assert.equal(T.estadoVersion('2.0.0', '1.10.0'), 'adelantado');
  assert.equal((await fetch(base + '/firmware/version', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"version":"3.0.0"}' })).status, 404, 'ya no hay registro manual');
});

test('monitor: micrófono, botón y LED opcionales (sin dato = null, nunca inventado); frecuencia pedida al módulo', async () => {
  M._olvidarFrecuencias();
  await tel({ mic_nivel: 42, boton: 'on', led: 3, led_color: 'naranjo' });
  M._olvidarFrecuencias();
  await tel({ wifi_rssi: -60 });
  let m = (await (await fetch(base + '/firmware/api/estado')).json()).modulos.find((x) => x.modulo === 'RAD-2');
  const [a, b] = m.muestras.slice(-2);
  assert.deepEqual([a.mic, a.boton, a.led], [42, 1, 'parpadeo_rapido']);
  assert.deepEqual([b.mic, b.boton, b.led], [null, null, null], 'lo que no llega queda sin dato');
  assert.equal(T.normalizarMuestra({ mic_nivel: 300, boton: 'quizás', led: 'arcoiris' }).mic_nivel, null);
  const f = await fetch(base + '/firmware/api/frecuencia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"modulo":"RAD-2","intervalo_s":1}' });
  assert.equal(f.status, 200);
  assert.equal((await fetch(base + '/firmware/api/frecuencia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"modulo":"RAD-2","intervalo_s":0.1}' })).status, 400);
  M._olvidarFrecuencias();
  assert.equal((await (await tel({ wifi_rssi: -61 })).json()).intervalo_s, 1);
  // el panel solo puede simular en local, rotulado
  const s = await fetch(base + '/modulo/telemetria', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-alertin-modulo': 'SIM-2' }, body: '{"mic_nivel":5}' });
  assert.equal(s.status, 200);
  m = (await (await fetch(base + '/firmware/api/estado')).json()).modulos.find((x) => x.modulo === 'SIM-2');
  assert.equal(m.fuente, 'simulado');
});

test('audio: sin turno de tarjeta no se transcribe (no se gastan créditos)', async () => {
  const r = await audio(wav(1), bearer(TOK_B));
  assert.equal(r.status, 403);
  const j = await r.json();
  assert.equal(j.error, 'sin_turno');
  assert.equal(j.texto_respuesta, 'Pasa tu tarjeta primero.');
  assert.ok(!llamadas.some((u) => u.includes('speech-to-text')), 'no llamó a Scribe');
});

test('audio: token malo 401; más de 15 s 413; formato equivocado 415; vacío 400', async () => {
  assert.equal((await audio(wav(1), bearer('tok-equivocado-0123456789abcdef'))).status, 401);
  await tarjeta('04D49C');
  assert.equal((await audio(wav(15.5))).status, 413);
  const estereo = A.pcmAWav(A.tono(500)); estereo.writeUInt16LE(2, 22);
  assert.equal((await audio(estereo)).status, 415);
  assert.equal((await audio(Buffer.from('hola'), bearer(TOK_A), { 'Content-Type': 'text/plain' })).status, 415);
  assert.equal((await audio(A.pcmAWav(A.tono(100)))).status, 400);
  const enorme = Buffer.alloc(A.MAX_BYTES_AUDIO + 10);
  assert.equal((await audio(enorme)).status, 413);
});

test('audio: Scribe → pasarela con el cargo de la tarjeta → WAV PCM 16 kHz de un solo uso; el audio de entrada no se guarda', async () => {
  const t = await tarjeta('04D49C');
  assert.equal(t.mensajes[0].cargo, 'Maestro');
  const r = await audio(wav(2));
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.texto_oido, 'mándame el plano de la losa 8');
  assert.ok(j.texto_respuesta && j.texto_respuesta.split(/\s+/).length <= 30);
  for (const k of ['ms_stt', 'ms_agente', 'ms_tts', 'ms_total']) assert.equal(typeof j[k], 'number', k);
  assert.equal(j.formato, 'wav_pcm_s16le_16000_mono');
  assert.match(j.audio_url, /\/modulo\/audio\/[0-9a-f]{32}\.wav$/);
  const ruta = new URL(j.audio_url).pathname;
  assert.equal((await fetch(base + ruta, { headers: bearer(TOK_B) })).status, 404, 'otro módulo no lo baja');
  const a = await fetch(base + ruta, { headers: bearer(TOK_A) });
  assert.equal(a.status, 200); assert.equal(a.headers.get('content-type'), 'audio/wav');
  const b = Buffer.from(await a.arrayBuffer());
  assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.readUInt32LE(24), 16000); assert.equal(b.readUInt16LE(22), 1);
  assert.equal((await fetch(base + ruta, { headers: bearer(TOK_A) })).status, 404, 'un solo uso');
  // Nada del audio de entrada en disco: solo texto y tiempos.
  const todo = [];
  const recorrer = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) recorrer(p); else todo.push(p); } };
  recorrer(process.env.SALIDA_DIR);
  const entrada = A.tono(2000, 523).subarray(2000, 2064);
  for (const f of todo) assert.ok(!fs.readFileSync(f).includes(entrada), `el audio de entrada quedó en ${f}`);
  const lat = (await T.resumen()).modulos.find((x) => x.modulo === 'RAD-2').latencias;
  assert.ok(lat.length >= 1 && lat.at(-1).total >= 0);
});

test('audio: con Accept: audio/wav vuelve el WAV directo y el texto en cabeceras', async () => {
  await tarjeta('04B211');
  const r = await audio(wav(1), bearer(TOK_A), { Accept: 'audio/wav' });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'audio/wav');
  assert.equal(decodeURIComponent(r.headers.get('x-alertin-texto-oido')), 'mándame el plano de la losa 8');
  assert.ok(Number(r.headers.get('x-alertin-ms-total')) >= 0);
});

test('audio: si el texto a voz falla, «Lo busco y te llega al WhatsApp.» (nunca silencio)', async () => {
  ttsFalla = true;
  await tarjeta('04D49C');
  const j = await (await audio(wav(1))).json();
  assert.equal(j.respaldo, true);
  assert.equal(j.texto_respuesta, A.FRASE_RESPALDO);
  assert.ok(j.audio_url, 'la frase de respaldo tiene audio (cacheado)');
  llamadas = [];
  await tarjeta('04D49C');
  await audio(wav(1));
  assert.equal(llamadas.filter((u) => u.includes('text-to-speech')).length, 1, 'la segunda vez la frase sale del caché');
});

test('audio: Scribe no reconoce voz → pide repetir, sin pasar por el agente', async () => {
  sttTexto = '';
  await tarjeta('04D49C');
  const j = await (await audio(wav(1))).json();
  assert.equal(j.decision, 'no_escuche');
  assert.equal(j.texto_respuesta, 'No te escuché bien. Repite corto.');
});

test('tarjeta revocada cierra el turno: el audio queda sin turno', async () => {
  await tarjeta('04D49C');
  await tarjeta('049901');
  assert.equal((await audio(wav(1))).status, 403);
});

test('panel: página /firmware, TTS de prueba y ping; desde afuera sin token 403', async () => {
  const h = await fetch(base + '/firmware');
  assert.equal(h.status, 200);
  const html = await h.text();
  assert.match(html, /Firmware del módulo de cintura/);
  assert.equal((await fetch(base + '/firmware', { headers: TUNEL })).status, 403);
  const t = await fetch(base + '/firmware/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"texto":"prueba de voz"}' });
  assert.equal(t.status, 200); assert.equal(t.headers.get('content-type'), 'audio/wav');
  assert.equal((await fetch(base + '/firmware/api/ping')).status, 200);
  assert.equal((await fetch(base + '/firmware/fuentes/Montserrat-Regular.ttf', { headers: TUNEL })).status, 200);
});

test('wav: leerAudio acepta PCM crudo a 16 kHz y rechaza otra tasa', () => {
  assert.equal(A.leerAudio(A.tono(500), 'audio/L16;rate=16000').ok, true);
  assert.equal(A.leerAudio(A.tono(500), 'audio/L16;rate=8000').status, 415);
  const w = A.pcmAWav(A.tono(500)); w.writeUInt32LE(44100, 24);
  assert.equal(A.leerAudio(w, 'audio/wav').status, 415);
});

test('audio: máximo una consulta cada 1,5 s por módulo (429 con Retry-After)', async () => {
  await tarjeta('04D49C');
  M._olvidarFrecuencias();
  const h = { 'Content-Type': 'audio/wav', ...bearer(TOK_A) };
  assert.equal((await fetch(base + '/modulo/audio', { method: 'POST', headers: h, body: wav(1) })).status, 200);
  const r = await fetch(base + '/modulo/audio', { method: 'POST', headers: h, body: wav(1) });
  assert.equal(r.status, 429); assert.ok(Number(r.headers.get('retry-after')) >= 1);
});

test('S3-3: un módulo solo acepta las tarjetas asignadas a él; sin lista, ninguna (y frena probar UIDs al azar)', async () => {
  const t = await tarjeta('04A17F'); // administradora, NO asignada a RAD-2
  assert.equal(t.mensajes[0].permitido, false);
  assert.equal((await audio(wav(1))).status, 403, 'sin turno: la tarjeta ajena no abrió nada');
  const r4 = await tarjeta('04D49C', TOK_B); // RAD-4 no tiene lista
  assert.equal(r4.mensajes[0].permitido, false);
  await tarjeta('04B211', TOK_B); await tarjeta('04C35A', TOK_B);
  const r = await fetch(base + '/modulo/evento', { method: 'POST', headers: { 'Content-Type': 'application/json', ...bearer(TOK_B) }, body: JSON.stringify({ tipo: 'tarjeta', uid: '04A17F' }) });
  assert.equal(r.status, 429, 'una 4.ª tarjeta distinta en el minuto');
  assert.equal(M.tarjetaAsignada('RAD-2', '04d49c'), true);
  assert.deepEqual([...M.tarjetasDe('RAD-9')], []);
});

test('alias de tarjeta física: el UID real abre el turno de la persona ficticia y el audio sigue andando', async () => {
  M._olvidarFrecuencias();
  // El real (en minúsculas, como llegue) resuelve a la persona de la demo.
  const ok = await tarjeta('a1b2c3d4');
  assert.equal(ok.mensajes[0].permitido, true);
  assert.equal(ok.mensajes[0].cargo, 'Capataz');
  assert.equal((await audio(wav(1))).status, 200, 'el turno abierto por alias sigue valiendo para la consulta de voz');
  assert.equal(M.tarjetaAsignada('RAD-2', '04C35A'), true, 'la asignada es la de la obra (ficticia)');
  assert.equal(M.aliasTarjeta('RAD-2', 'a1b2c3d4'), '04C35A');
  assert.equal(M.aliasTarjeta('RAD-2', '04D49C'), '04D49C', 'sin alias, el mismo');
  assert.equal(M.turnoAsignado('RAD-2', '04C35A'), true);
  assert.equal(M.turnoAsignado('RAD-4', '04C35A'), false);
  // El UID real no queda escrito en ningún archivo de estado ni de bitácora.
  const hallado = [];
  const ver = (d) => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const f = path.join(d, e.name); if (e.isDirectory()) ver(f); else if (/a1b2c3d4/i.test(fs.readFileSync(f, 'utf8'))) hallado.push(f); } };
  ver(process.env.SALIDA_DIR);
  assert.deepEqual(hallado, [], 'el UID real quedó escrito');
});

test('alias de tarjeta: sintaxis rara no rompe ni abre nada', () => {
  const v = 'RAD-2=A1B2C3D4>04C35A|>04C35A|ZZZZ>04C35A|A1B2C3D4>|0A0B0C0D>04B2,RAD-4=04B211';
  assert.deepEqual([...M.tarjetasDe('RAD-2', v)].sort(), ['04B2', '04C35A']);   // solo las entradas bien armadas; «>04C35A», «ZZZZ>…» y «A1B2C3D4>» se ignoran
  assert.deepEqual([...M.tarjetasDe('RAD-4', v)], ['04B211']);
});

test('S3-1: /modulo/evento con token tiene tope de consultas por minuto', async () => {
  await tarjeta('04D49C');
  const c = () => fetch(base + '/modulo/evento', { method: 'POST', headers: { 'Content-Type': 'application/json', ...bearer(TOK_A) }, body: JSON.stringify({ tipo: 'consulta', texto: 'hola' }) });
  let ultimo;
  for (let i = 0; i < 11; i++) ultimo = await c();
  assert.equal(ultimo.status, 429);
});

test('S4: con Accept: audio/wav no queda copia de un solo uso', async () => {
  await tarjeta('04D49C');
  const antes = fs.existsSync(path.join(process.env.SALIDA_DIR, 'estado/firmware/audio')) ? fs.readdirSync(path.join(process.env.SALIDA_DIR, 'estado/firmware/audio')).length : 0;
  const r = await audio(wav(1), bearer(TOK_A), { Accept: 'audio/wav' });
  assert.equal(r.status, 200);
  const despues = fs.existsSync(path.join(process.env.SALIDA_DIR, 'estado/firmware/audio')) ? fs.readdirSync(path.join(process.env.SALIDA_DIR, 'estado/firmware/audio')).length : 0;
  assert.equal(despues, antes);
});

test('S4: ?token= solo abre el panel; las rutas de datos exigen la cabecera', async () => {
  const tok = process.env.DEMO_TOKEN;
  assert.equal((await fetch(`${base}/firmware?token=${tok}`, { headers: TUNEL })).status, 200);
  assert.equal((await fetch(`${base}/firmware/api/estado?token=${tok}`, { headers: TUNEL })).status, 403);
  assert.equal((await fetch(`${base}/firmware/api/estado`, { headers: { ...TUNEL, 'x-alertin-token': tok } })).status, 200);
  assert.equal((await fetch(`${base}/firmware/version?token=${tok}`, { method: 'POST', headers: { ...TUNEL, 'Content-Type': 'application/json' }, body: '{"version":"7.7.7"}' })).status, 403);
});

test('S3-2: tope global diario de ElevenLabs (persistido): al pasarlo, respaldo sin llamar a la API y aviso en /firmware', async () => {
  const { estadoCuota } = await import('../src/cuota-elevenlabs.mjs');
  const hoy = await estadoCuota();
  assert.ok(hoy.usados > 0, 'las pruebas anteriores contaron llamadas');
  assert.ok(fs.existsSync(path.join(process.env.SALIDA_DIR, 'estado/cuota/elevenlabs')), 'persistido en el almacén');
  process.env.ELEVENLABS_TOPE_DIA = String(hoy.usados);
  llamadas = [];
  await tarjeta('04D49C');
  const j = await (await audio(wav(1))).json();
  assert.equal(j.decision, 'no_escuche');
  assert.equal(llamadas.length, 0, 'ninguna llamada a ElevenLabs');
  const t = await fetch(base + '/firmware/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"texto":"una frase nueva sin caché"}' });
  assert.equal(t.status, 429);
  const e = await (await fetch(base + '/firmware/api/estado')).json();
  assert.equal(e.cuota.agotado, true); assert.equal(e.cuota.aviso, true);
  process.env.ELEVENLABS_TOPE_DIA = '1000';
});

test('voz: con FIRMWARE_AUDIO_LAB apagado no se retiene la entrada; encendido, entrada y respuesta se escuchan desde el panel', async () => {
  const L = await import('../src/firmware/lab.mjs');
  delete process.env.FIRMWARE_AUDIO_LAB;
  await tarjeta('04D49C');
  await audio(wav(1));
  let c = (await (await fetch(base + '/firmware/api/estado')).json()).modulos.find((x) => x.modulo === 'RAD-2').consultas.at(-1);
  assert.equal(c.entrada, null, 'sin modo laboratorio no se guarda la voz');
  assert.equal(c.lab, false);
  assert.equal(c.texto_oido, 'mándame el plano de la losa 8');
  assert.ok(c.salida, 'la respuesta sintética sí');
  assert.equal((await fetch(`${base}/firmware/api/audio/${c.salida}.wav`)).status, 200);
  assert.equal((await fetch(`${base}/firmware/api/audio/${c.salida}.wav`, { headers: bearer(TOK_A) })).status, 403, 'solo el panel');
  process.env.FIRMWARE_AUDIO_LAB = '1';
  await tarjeta('04D49C');
  await audio(wav(1));
  c = (await (await fetch(base + '/firmware/api/estado')).json()).modulos.find((x) => x.modulo === 'RAD-2').consultas.at(-1);
  assert.ok(c.entrada); assert.equal(c.lab, true);
  const e = await fetch(`${base}/firmware/api/audio/${c.entrada}.wav`);
  assert.equal(e.status, 200);
  assert.equal(Buffer.from(await e.arrayBuffer()).readUInt32LE(24), 16000);
  for (let i = 0; i < L.LAB_MAX + 3; i++) L.guardarLab(A.pcmAWav(A.tono(100)), 'entrada');
  assert.equal(L.leerLab(c.entrada), null, 'máximo las últimas 10');
  // nada de la entrada en disco aunque el modo laboratorio esté encendido (solo memoria)
  const todo = [];
  const recorrer = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) recorrer(p); else todo.push(p); } };
  recorrer(process.env.SALIDA_DIR);
  const muestra = A.tono(1000, 523).subarray(2000, 2064);
  for (const f of todo) assert.ok(!fs.readFileSync(f).includes(muestra), `la voz quedó en ${f}`);
  delete process.env.FIRMWARE_AUDIO_LAB;
});

// ───────── Control remoto: configuración con versión y comandos (control.mjs) ─────────
const C = await import('../src/firmware/control.mjs');
const panel = (ruta, cuerpo, h = { ...TUNEL, 'x-alertin-token': process.env.DEMO_TOKEN }) => fetch(base + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(cuerpo) });
const telJson = async (cuerpo, tok = TOK_A) => { M._olvidarFrecuencias(); const r = await tel(cuerpo, bearer(tok)); return { status: r.status, ...(await r.json()) }; };
const controlDe = async (id) => (await T.resumen()).modulos.find((m) => m.modulo === id)?.control;

test('control: sin token del panel no hay configuración ni comandos, y el token del módulo no sirve para mandárselos a sí mismo', async () => {
  await telJson({ uptime_s: 10 });
  assert.equal((await panel('/firmware/api/config', { modulo: 'RAD-2', volumen_pct: 30 }, TUNEL)).status, 403);
  assert.equal((await panel('/firmware/api/comando', { modulo: 'RAD-2', tipo: 'ping' }, TUNEL)).status, 403);
  assert.equal((await panel('/firmware/api/comando', { modulo: 'RAD-2', tipo: 'reiniciar' }, bearer(TOK_A))).status, 403);
});

test('control: la configuración valida campos y rangos, sube de versión y viaja hasta que el módulo la confirma', async () => {
  await telJson({ uptime_s: 20 });
  const mal = async (v) => (await panel('/firmware/api/config', { modulo: 'RAD-2', ...v })).status;
  assert.equal(await mal({}), 400, 'vacío');
  assert.equal(await mal({ volumen_pct: 61 }), 400, 'sobre el tope del parlante');
  assert.equal(await mal({ volumen_pct: -1 }), 400);
  assert.equal(await mal({ volumen_pct: 30.5 }), 400, 'no entero');
  assert.equal(await mal({ volumen_pct: '30' }), 400, 'texto');
  assert.equal(await mal({ plazo_reinicio_s: 29 }), 400);
  assert.equal(await mal({ plazo_reinicio_s: 601 }), 400);
  assert.equal(await mal({ wifi_clave: 'x' }), 400, 'campo fuera de la lista');
  assert.equal(await mal({ volumen_pct: 30, otro: 1 }), 400, 'todo o nada: un campo malo anula el pedido');
  assert.equal((await panel('/firmware/api/config', { modulo: 'NUNCA-1', volumen_pct: 30 })).status, 404, 'módulo que nunca reportó');
  assert.equal((await panel('/firmware/api/config', { modulo: 'a b', volumen_pct: 30 })).status, 400);
  assert.equal(((await controlDe('RAD-2')) || { config: { version: 0 } }).config.version, 0, 'nada de lo anterior cambió la versión');

  const ok = await (await panel('/firmware/api/config', { modulo: 'rad-2', volumen_pct: 30, plazo_reinicio_s: 90 })).json();
  assert.equal(ok.ok, true); assert.equal(ok.config.version, 1);
  assert.equal((await (await panel('/firmware/api/config', { modulo: 'RAD-2', volumen_pct: 30 })).json()).sin_cambios, true, 'mismo valor: no sube la versión');

  const a = await telJson({ uptime_s: 25 });                          // el módulo no dice qué versión tiene: se la mandan
  assert.deepEqual(a.config, { version: 1, volumen_pct: 30, plazo_reinicio_s: 90 });
  const b = await telJson({ uptime_s: 30, config_version: 0 });       // tiene otra: se la mandan
  assert.equal(b.config.version, 1);
  assert.equal((await controlDe('RAD-2')).aplicada_version, null, 'todavía no confirmó');
  const c = await telJson({ uptime_s: 35, config_version: 1 });       // confirma
  assert.equal(c.config, undefined, 'ya la tiene: no se repite');
  assert.equal((await controlDe('RAD-2')).aplicada_version, 1);
  const d = await (await panel('/firmware/api/config', { modulo: 'RAD-2', volumen_pct: 10 })).json();
  assert.equal(d.config.version, 2);
  assert.equal((await controlDe('RAD-2')).aplicada_version, null, 'una versión nueva vuelve a estar pendiente');
  assert.equal((await telJson({ uptime_s: 40, config_version: 1 })).config.volumen_pct, 10);
  // otro módulo no se entera
  await telJson({ uptime_s: 5 }, TOK_B);
  assert.equal((await telJson({ uptime_s: 10 }, TOK_B)).config, undefined);
});

test('control: comandos de lista cerrada, entregados una sola vez, con resultado y vencimiento', async () => {
  await telJson({ uptime_s: 50 });
  const pedir = (c) => panel('/firmware/api/comando', { modulo: 'RAD-2', ...c });
  for (const mal of [{ tipo: 'transmitir' }, { tipo: 'ptt' }, { tipo: 'audio' }, { tipo: 'led' }, { tipo: 'led', param: 'rojo' }, { tipo: 'sonido', param: 7 },
    { tipo: 'ping', param: 'x' }, { tipo: 'reiniciar', param: 1 }, {}, { tipo: '__proto__' }, { tipo: 'constructor' }]) {
    assert.equal((await pedir(mal)).status, 400, JSON.stringify(mal));
  }
  assert.equal((await panel('/firmware/api/comando', { modulo: 'NUNCA-1', tipo: 'ping' })).status, 404);

  const led = (await (await pedir({ tipo: 'led', param: 'parpadeo_rapido' })).json()).comando;
  const son = (await (await pedir({ tipo: 'sonido', param: 'aceptada' })).json()).comando;
  assert.match(led.id, /^[0-9a-f]{8}$/);
  const r1 = await telJson({ uptime_s: 55 });
  assert.deepEqual(r1.comandos, [{ id: led.id, tipo: 'led', param: 'parpadeo_rapido' }, { id: son.id, tipo: 'sonido', param: 'aceptada' }]);
  assert.equal((await telJson({ uptime_s: 60 })).comandos, undefined, 'una sola entrega: no se repite aunque no haya resultado');

  // resultado: solo de comandos entregados a ESTE módulo, y una sola vez
  await telJson({ uptime_s: 65, resultados: [{ id: led.id, ok: true }, { id: son.id, ok: false, motivo: 'sin parlante <b>' }, { id: 'inventado', ok: true }] });
  let c = await controlDe('RAD-2');
  assert.equal(c.comandos.find((x) => x.id === led.id).estado, 'ok');
  const s = c.comandos.find((x) => x.id === son.id);
  assert.equal(s.estado, 'fallo'); assert.doesNotMatch(s.motivo, /[<>]/);
  await telJson({ uptime_s: 70, resultados: [{ id: led.id, ok: false }] });
  assert.equal((await controlDe('RAD-2')).comandos.find((x) => x.id === led.id).estado, 'ok', 'un resultado repetido no reescribe la historia');
  // otro módulo no puede cerrar los comandos de RAD-2
  await telJson({ uptime_s: 5 }, TOK_B);
  const p = (await (await pedir({ tipo: 'ping' })).json()).comando;
  await telJson({ uptime_s: 75 });
  await telJson({ uptime_s: 10, resultados: [{ id: p.id, ok: true }] }, TOK_B);
  assert.equal((await controlDe('RAD-2')).comandos.find((x) => x.id === p.id).estado, 'entregado');
  const eventos = (await T.resumen()).modulos.find((m) => m.modulo === 'RAD-2').eventos.map((e) => e.tipo + ':' + e.detalle);
  assert.ok(eventos.some((e) => /^comando:led parpadeo_rapido pedido por panel/.test(e)), 'el pedido queda en los eventos del módulo');
});

test('control: vencen los pendientes y los entregados sin resultado; topes por minuto y de pendientes', async () => {
  const antes = Date.now();
  await telJson({ uptime_s: 100 });
  M._olvidarFrecuencias();
  const t0 = antes + 1_000_000;                                       // tiempo ficticio, sin esperar de verdad
  const a = (await C.pedirComando('RAD-2', { tipo: 'ping' }, { ahora: t0 })).comando;
  const b = (await C.pedirComando('RAD-2', { tipo: 'ping' }, { ahora: t0 })).comando;
  const e1 = await C.respuestaControl('RAD-2', {}, t0 + 1000);        // entrega a y b
  assert.equal(e1.comandos.length, 2);
  const c = (await C.pedirComando('RAD-2', { tipo: 'reiniciar' }, { ahora: t0 + 2000 })).comando;
  const e2 = await C.respuestaControl('RAD-2', {}, t0 + C.VIDA_COMANDO_MS + 5000);   // c venció sin entregarse; a y b quedaron sin resultado
  assert.equal(e2.comandos, undefined, 'un comando vencido nunca se entrega (un reiniciar viejo no debe ejecutarse)');
  const estados = Object.fromEntries((await controlDe('RAD-2')).comandos.map((x) => [x.id, x.estado]));
  assert.equal(estados[c.id], 'vencido'); assert.equal(estados[a.id], 'sin_resultado'); assert.equal(estados[b.id], 'sin_resultado');
  // tope de pendientes
  const t1 = t0 + 10 * 60_000;
  const res = [];
  for (let i = 0; i < 5; i++) res.push((await C.pedirComando('RAD-2', { tipo: 'ping' }, { ahora: t1 + i })).status);
  assert.deepEqual(res.slice(0, 4), [undefined, undefined, undefined, undefined]);
  assert.equal(res[4], 429, 'el quinto pendiente se rechaza');
  // tope por minuto
  const t2 = t1 + 10 * 60_000;
  await C.respuestaControl('RAD-2', {}, t2);
  const dentro = [];
  for (let i = 0; i < 4; i++) { dentro.push((await C.pedirComando('RAD-2', { tipo: 'ping' }, { ahora: t2 + i })).ok); }
  assert.deepEqual(dentro, [true, true, true, true]);
  assert.equal((await C.pedirComando('RAD-2', { tipo: 'ping' }, { ahora: t2 + 10 })).status, 429);
});

test('control: el estado del panel trae el esquema de configuración y los comandos permitidos', async () => {
  const e = await (await fetch(base + '/firmware/api/estado', { headers: { ...TUNEL, 'x-alertin-token': process.env.DEMO_TOKEN } })).json();
  assert.deepEqual(Object.keys(e.control.config).sort(), ['plazo_reinicio_s', 'volumen_pct']);
  assert.deepEqual(Object.keys(e.control.comandos).sort(), ['led', 'ping', 'reiniciar', 'sonido']);
  assert.equal(e.control.config.volumen_pct.max, 60);
});

// ───────── Modo sin red: frases para la MicroSD y consulta diferida ─────────
const idDif = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const diferida = (buf, h = {}, tok = TOK_A) => { M._olvidarFrecuencias(); return fetch(base + '/modulo/audio/diferida', { method: 'POST', headers: { 'Content-Type': 'audio/L16;rate=16000', ...bearer(tok), ...h }, body: buf }); };
const pcm = (seg) => A.tono(seg * 1000, 523);
const cab = (o = {}) => ({ 'X-Alertin-Id': idDif(), 'X-Alertin-Tarjeta': 'a1b2c3d4', 'X-Alertin-Edad': '30', ...o });

test('frases: lista con versión estable, WAV de cada una, y solo con token', async () => {
  const l = await (await fetch(base + '/modulo/frases', { headers: bearer(TOK_A) })).json();
  assert.match(l.version, /^[0-9a-f]{12}$/);
  assert.deepEqual(l.frases.map((f) => f.id).sort(), ['en_cola', 'lo_busco', 'sin_tarjeta']);
  for (const f of l.frases) assert.ok(f.texto.split(/\s+/).length <= 15, `${f.id} ≤ 15 palabras`);
  assert.equal((await (await fetch(base + '/modulo/frases', { headers: bearer(TOK_B) })).json()).version, l.version, 'la versión no depende del módulo');
  const w = await fetch(base + '/modulo/frases/en_cola', { headers: bearer(TOK_A) });
  assert.equal(w.status, 200);
  assert.equal(w.headers.get('content-type'), 'audio/wav');
  assert.equal(Buffer.from(await w.arrayBuffer()).subarray(0, 4).toString(), 'RIFF');
  assert.equal((await fetch(base + '/modulo/frases/no_existe', { headers: bearer(TOK_A) })).status, 404);
  assert.equal((await fetch(base + '/modulo/frases/constructor', { headers: bearer(TOK_A) })).status, 404, 'ni por el prototipo');
  assert.equal((await fetch(base + '/modulo/frases', { headers: TUNEL })).status, 401);
});

test('diferida: la tarjeta asignada fija el cargo; contesta por WhatsApp y repetir el id no repite la acción', async () => {
  sttTexto = 'mándame el plano de la losa 8';
  const h = cab();
  const r = await diferida(pcm(1), h);
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.ok, true); assert.equal(j.texto_oido, sttTexto);
  assert.ok(llamadas.some((u) => u.includes('speech-to-text')), 'transcribió');
  assert.ok(!llamadas.some((u) => u.includes('text-to-speech')), 'no gasta texto a voz: la respuesta va por WhatsApp');
  llamadas = [];
  const r2 = await diferida(pcm(1), h);
  assert.equal(r2.status, 200);
  assert.equal((await r2.json()).repetida, true);
  assert.equal(llamadas.length, 0, 'el mismo id no vuelve a transcribir ni a actuar');
});

test('diferida: rechaza lo que no debe (tarjeta ajena, vencida, sin id, sin token, ficticia)', async () => {
  assert.equal((await diferida(pcm(1), cab({ 'X-Alertin-Tarjeta': 'DEADBEEF' }))).status, 403, 'tarjeta no asignada al módulo');
  assert.equal((await diferida(pcm(1), cab({ 'X-Alertin-Tarjeta': 'a1b2c3d4' }), TOK_B)).status, 403, 'tarjeta de otro módulo');
  const v = await diferida(pcm(1), cab({ 'X-Alertin-Edad': '601' }));
  assert.equal(v.status, 410); assert.equal((await v.json()).decision, 'vencida');
  assert.equal((await diferida(pcm(1), cab({ 'X-Alertin-Edad': '-1' }))).status, 400);
  assert.equal((await diferida(pcm(1), cab({ 'X-Alertin-Edad': 'abc' }))).status, 400);
  assert.equal((await diferida(pcm(1), cab({ 'X-Alertin-Id': 'corto' }))).status, 400);
  assert.equal((await diferida(pcm(1), cab(), 'tok-equivocado-0123456789abcdef')).status, 401);
  assert.equal((await diferida(Buffer.alloc(0), cab())).status, 400, 'vacío');
  assert.equal(llamadas.length, 0, 'nada de eso gastó créditos');
});

test('diferida: si la voz a texto falla no se marca como hecha (el módulo puede reintentar con el mismo id)', async () => {
  const h = cab();
  const D = await import('../src/firmware/diferida.mjs');
  D._usarTranscripcion(async () => ({ ok: false, motivo: 'caído', ms: 5 }));
  assert.equal((await diferida(pcm(1), h)).status, 503);
  D._usarTranscripcion(null);
  assert.equal((await diferida(pcm(1), h)).status, 200, 'con el mismo id ahora sí');
});

test('alerta grave: además de la llamada, el administrador recibe el mismo texto por WhatsApp (y sin llamada también)', async () => {
  const { alertarAdministrador } = await import('../src/agente.mjs');
  const r = await alertarAdministrador('CCHC', 'Obra de prueba', { origen: 'reportada por maestro desde el módulo', etiquetas: ['consumo de drogas'], lugar: 'bodega', motivos: [] });
  assert.equal(r.ok, true);
  assert.ok(r.aviso_whatsapp?.ok, 'salió el WhatsApp de la alerta');
  assert.match(r.aviso_whatsapp.texto, /ALERTA GRAVE/);
  assert.match(r.aviso_whatsapp.texto, /bodega/);
  assert.equal(r.aviso_whatsapp.para, r.para, 'al mismo administrador al que se llama');
});
