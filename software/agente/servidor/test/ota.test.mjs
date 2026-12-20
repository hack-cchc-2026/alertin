// OTA del módulo: solo se guarda lo firmado, solo se despliega con aprobación, solo se entrega a quien se aprobó, y el resultado cierra el despliegue.
// El texto que se firma es EXACTAMENTE el de lib/ota/ota_politica.h y firmware/herramientas/firmar_ota.py (mismo caso en sus pruebas).
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const TOK_A = 'tok-modulo-rad2-0123456789abcdef', TOK_B = 'tok-modulo-rad4-0123456789abcdef';
const claves = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const otraClave = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const publicaHex = (k) => k.publicKey.export({ format: 'der', type: 'spki' }).subarray(-65).toString('hex');
delete process.env.ANTHROPIC_API_KEY;
Object.assign(process.env, {
  SIMULAR: 'whatsapp,llamada,correo,claude', MOTOR: 'reglas', NODE_ENV: 'test', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-ota-')), OTA_CLAVE_PUBLICA: publicaHex(claves),
  MODULOS_TOKENS: `RAD-2=${TOK_A}, RAD-4=${TOK_B}`, DEMO_TOKEN: 'token-del-panel-de-pruebas-0123456789',
});
const { crearServidor } = await import('../src/servidor.mjs');
const O = await import('../src/firmware/ota.mjs');
const { almacen } = await import('../src/almacen.mjs');
const T = await import('../src/firmware/telemetria.mjs');
const M = await import('../src/firmware/modulos.mjs');

let srv, base;
before(async () => { srv = crearServidor(); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => srv.close());
beforeEach(() => { M._olvidarFrecuencias(); });

const TUNEL = { 'x-forwarded-for': '203.0.113.9' };
const PANEL = { ...TUNEL, 'x-alertin-token': process.env.DEMO_TOKEN };
const bearer = (t) => ({ Authorization: `Bearer ${t}`, ...TUNEL });
const panel = (ruta, cuerpo, h = PANEL) => fetch(base + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(cuerpo) });
const tel = async (cuerpo, tok = TOK_A) => { M._olvidarFrecuencias(); const r = await fetch(base + '/modulo/telemetria', { method: 'POST', headers: { 'Content-Type': 'application/json', ...bearer(tok) }, body: JSON.stringify(cuerpo) }); return { status: r.status, ...(await r.json()) }; };

/** Un «binario» de mentira con cabecera de imagen de ESP32 (0xE9) y el tamaño que se pida. */
const imagen = (n = 200_000, marca = 0) => Buffer.concat([Buffer.from([0xe9]), Buffer.from(Array.from({ length: n - 1 }, (_, i) => (i * 31 + marca) % 256))]);
function firmar(version, binario, clave = claves) {
  const m = { placa: O.PLACA, version, tam: binario.length, sha256: crypto.createHash('sha256').update(binario).digest('hex') };
  m.firma = crypto.sign('sha256', Buffer.from(O.mensajeFirmado(m.version, m.tam, m.sha256)), { key: clave.privateKey, dsaEncoding: 'ieee-p1363' }).toString('hex');
  return m;
}
const subirHttp = (m, bin, h = PANEL) => fetch(base + '/firmware/api/ota/subir', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-Alertin-Manifiesto': Buffer.from(JSON.stringify(m)).toString('base64'), ...h }, body: bin });
const descargar = (modulo, version, tok) => fetch(`${base}/modulo/ota/${version}`, { headers: bearer(tok) });
const estadoDe = async (id) => (await T.resumen()).modulos.find((m) => m.modulo === id)?.ota;

test('texto firmado: el mismo caso que lib/ota/test_ota.cpp y firmar_ota.py', () => {
  const sha = Buffer.from(Array.from({ length: 32 }, (_, i) => (i * 7 + 1) % 256)).toString('hex');
  assert.equal(O.mensajeFirmado('0.1.1', 1234567, sha), `alertin-ota-v1\nalertin-modulo-cintura-esp32\n0.1.1\n1234567\n${sha}`);
});

test('versiones: solo MAYOR.MENOR.PARCHE de 0 a 255, comparadas como números', () => {
  for (const v of ['0.0.0', '0.1.0', '255.255.255', '10.20.30']) assert.equal(O.versionValida(v), true, v);
  for (const v of ['', '1', '1.2', '1.2.3.4', '01.2.3', '256.0.0', '1.2.3 ', '1.2.x', '1.2.3-rc1', '1000.0.0', null, 5]) assert.equal(O.versionValida(v), false, String(v));
  assert.ok(O.compararVersiones('0.1.9', '0.1.10') < 0 && O.compararVersiones('0.2.0', '0.1.255') > 0 && O.compararVersiones('1.0.0', '1.0.0') === 0);
});

test('subir: solo entra lo firmado con la clave del servidor, íntegro y con forma de imagen de ESP32', async () => {
  const bin = imagen();
  const m = firmar('0.1.1', bin);
  const casos = [
    ['firma de otra clave', firmar('0.1.1', bin, otraClave), bin, 400],
    ['binario alterado', m, Buffer.concat([bin.subarray(0, 5000), Buffer.from([bin[5000] ^ 1]), bin.subarray(5001)]), 400],
    ['binario más largo', m, Buffer.concat([bin, Buffer.from([0])]), 400],
    ['manifiesto con otra versión', { ...m, version: '0.1.2' }, bin, 400],
    ['manifiesto con otro tamaño', { ...m, tam: m.tam + 1 }, bin, 400],
    ['otra placa', { ...m, placa: 'otra' }, bin, 400],
    ['versión mal escrita', { ...m, version: '0.1' }, bin, 400],
    ['sha256 en mayúscula', { ...m, sha256: m.sha256.toUpperCase() }, bin, 400],
    ['firma corta', { ...m, firma: m.firma.slice(2) }, bin, 400],
    ['sin firma', { ...m, firma: undefined }, bin, 400],
    ['no es un manifiesto', [m], bin, 400],
  ];
  for (const [que, man, b, esperado] of casos) { const r = await O.subirVersion(man, b); assert.equal(r.ok, false, que); assert.equal(r.status, esperado, que); }
  const sinE9 = Buffer.concat([Buffer.from([0x00]), bin.subarray(1)]);
  assert.equal((await O.subirVersion(firmar('0.1.1', sinE9), sinE9)).ok, false, 'no empieza con 0xE9');
  const chico = imagen(O.TAM_MIN - 1), grande = imagen(O.TAM_MAX + 1);
  assert.equal((await O.subirVersion(firmar('0.1.1', chico), chico)).ok, false, 'demasiado chico');
  assert.equal((await O.subirVersion(firmar('0.1.1', grande), grande)).ok, false, 'no cabe en el slot');
  assert.deepEqual(await O.listarVersiones(), [], 'nada de lo anterior se guardó');

  const ok = await O.subirVersion(m, bin);
  assert.deepEqual({ ok: ok.ok, version: ok.version }, { ok: true, version: '0.1.1' });
  assert.equal((await O.subirVersion(m, bin)).ya_estaba, true, 'subir lo mismo es idempotente');
  const otro = imagen(200_000, 7);
  const choque = await O.subirVersion(firmar('0.1.1', otro), otro);
  assert.equal(choque.status, 409, 'una versión no se pisa con otro contenido');
  assert.deepEqual((await O.listarVersiones()).map((v) => v.version), ['0.1.1']);
});

test('subir sin clave pública en el servidor no guarda nada', async () => {
  const guardada = process.env.OTA_CLAVE_PUBLICA;
  delete process.env.OTA_CLAVE_PUBLICA;
  try { const r = await O.subirVersion(firmar('0.3.0', imagen()), imagen()); assert.equal(r.status, 503); } finally { process.env.OTA_CLAVE_PUBLICA = guardada; }
  process.env.OTA_CLAVE_PUBLICA = '04' + 'zz'.repeat(64);
  try { assert.equal((await O.subirVersion(firmar('0.3.0', imagen()), imagen())).status, 503, 'una clave mal escrita tampoco sirve'); } finally { process.env.OTA_CLAVE_PUBLICA = guardada; }
});

test('panel: subir, listar y desplegar exigen el token del panel; el del módulo no sirve', async () => {
  const bin = imagen(200_000, 3), m = firmar('0.1.2', bin);
  assert.equal((await subirHttp(m, bin, TUNEL)).status, 403, 'sin token');
  assert.equal((await subirHttp(m, bin, bearer(TOK_A))).status, 403, 'token de módulo');
  assert.equal((await fetch(base + '/firmware/api/ota', { headers: TUNEL })).status, 403);
  assert.equal((await panel('/firmware/api/ota/desplegar', { modulo: 'RAD-2', version: '0.1.2', confirmo: true }, bearer(TOK_A))).status, 403);
  assert.equal((await subirHttp(m, bin, { ...PANEL, 'X-Alertin-Manifiesto': 'no-es-base64-json' })).status, 400, 'manifiesto ilegible');
  const r = await subirHttp(m, bin);
  assert.equal(r.status, 200);
  assert.equal((await (await subirHttp(m, bin)).json()).ya_estaba, true);
  const lista = await (await fetch(base + '/firmware/api/ota', { headers: PANEL })).json();
  assert.equal(lista.clave_configurada, true);
  assert.ok(lista.versiones.some((v) => v.version === '0.1.2' && v.tam === bin.length));
  assert.equal((await subirHttp(firmar('0.1.9', bin, otraClave), bin)).status, 400, 'firma de otra clave por HTTP');
});

test('desplegar: aprobación explícita, versión que sube, un despliegue a la vez; la orden viaja con la telemetría hasta tener resultado', async () => {
  const bin = imagen(300_000, 11), m = firmar('0.2.0', bin);
  await subirHttp(m, bin);
  await tel({ version_firmware: '0.1.0', uptime_s: 10 });
  const pedir = (c, h) => panel('/firmware/api/ota/desplegar', { modulo: 'RAD-2', ...c }, h);
  assert.equal((await pedir({ version: '0.2.0' })).status, 400, 'sin confirmo');
  assert.equal((await pedir({ version: '0.2.0', confirmo: 'si' })).status, 400, 'confirmo tiene que ser true, no «si»');
  assert.equal((await pedir({ version: '0.9.9', confirmo: true })).status, 404, 'versión que no se subió');
  assert.equal((await pedir({ version: '0.2', confirmo: true })).status, 400, 'versión mal escrita');
  assert.equal((await panel('/firmware/api/ota/desplegar', { modulo: 'NUNCA-1', version: '0.2.0', confirmo: true })).status, 404, 'módulo que nunca reportó');
  assert.equal((await panel('/firmware/api/ota/desplegar', { modulo: 'a b', version: '0.2.0', confirmo: true })).status, 400, 'módulo inválido');
  const sinOrden = await tel({ version_firmware: '0.1.0', uptime_s: 12 });
  assert.equal(sinOrden.ota, undefined, 'sin aprobación no viaja nada');
  assert.equal((await descargar('RAD-2', '0.2.0', TOK_A)).status, 403, 'ni se puede bajar sin aprobación');

  const ok = await (await pedir({ version: '0.2.0', confirmo: true })).json();
  assert.equal(ok.ok, true); assert.equal(ok.ota.estado, 'pendiente');
  assert.equal((await pedir({ version: '0.2.0', confirmo: true })).status, 409, 'ya hay una en curso');

  const a = await tel({ version_firmware: '0.1.0', uptime_s: 15 });
  assert.deepEqual(a.ota, { id: ok.ota.id, version: '0.2.0', tam: bin.length, sha256: m.sha256, firma: m.firma }, 'la orden trae exactamente lo firmado');
  assert.equal((await estadoDe('RAD-2')).estado, 'entregada');
  assert.equal((await tel({ version_firmware: '0.1.0', uptime_s: 20 })).ota.id, ok.ota.id, 'se repite hasta que haya resultado (la respuesta pudo perderse)');
  assert.equal((await tel({ version_firmware: '0.1.0', uptime_s: 12 }, TOK_B)).ota, undefined, 'otro módulo no se entera');

  // La descarga: solo ese módulo, solo esa versión, solo con su token.
  assert.equal((await descargar('RAD-2', '0.2.0', TOK_B)).status, 403, 'otro módulo no puede bajarla (no la tiene aprobada)');
  assert.equal((await descargar('RAD-2', '0.2.1', TOK_A)).status, 403, 'otra versión tampoco');
  await subirHttp(firmar('0.2.5', bin), bin);                // los MISMOS bytes con otra versión firmada: el hash coincide y aun así no es la aprobada
  assert.equal((await descargar('RAD-2', '0.2.5', TOK_A)).status, 403, 'una versión subida pero NO aprobada para este módulo no se entrega');
  assert.equal((await fetch(`${base}/modulo/ota/0.2.0`, { headers: TUNEL })).status, 401, 'sin token');
  assert.equal((await fetch(`${base}/modulo/ota/0.2.0`, { headers: PANEL })).status, 403, 'el token del panel no es de un módulo');
  assert.equal((await fetch(`${base}/modulo/ota/0.2.0?token=${TOK_A}`, { headers: TUNEL })).status, 401, 'el token en la URL no sirve');
  const d = await descargar('RAD-2', '0.2.0', TOK_A);
  assert.equal(d.status, 200);
  assert.equal(d.headers.get('content-type'), 'application/octet-stream');
  assert.equal(Number(d.headers.get('content-length')), bin.length);
  assert.ok(Buffer.from(await d.arrayBuffer()).equals(bin), 'los mismos bytes que se subieron');

  await almacen.escribirBinario('modulo/ota/0.2.0.bin', Buffer.concat([bin.subarray(0, 100), Buffer.from([bin[100] ^ 1]), bin.subarray(101)]));
  assert.equal((await descargar('RAD-2', '0.2.0', TOK_A)).status, 403, 'un binario dañado en el almacén no sale');
  await almacen.escribirBinario('modulo/ota/0.2.0.bin', bin);

  // El módulo confirma: se cierra y deja de viajar.
  const b = await tel({ version_firmware: '0.2.0', uptime_s: 5, resultados: [{ id: ok.ota.id, ok: true }] });
  assert.equal(b.ota, undefined);
  assert.equal((await estadoDe('RAD-2')).estado, 'ok');
  assert.equal((await tel({ version_firmware: '0.2.0', uptime_s: 9 })).ota, undefined);
  assert.equal((await descargar('RAD-2', '0.2.0', TOK_A)).status, 403, 'con el despliegue cerrado ya no se entrega');
  assert.equal((await pedir({ version: '0.2.0', confirmo: true })).status, 400, 'la misma versión que ya corre no se vuelve a desplegar');
  const eventos = (await T.resumen()).modulos.find((x) => x.modulo === 'RAD-2').eventos.map((e) => e.texto || e.detalle || JSON.stringify(e));
  assert.ok(eventos.some((e) => /aprobada por/.test(e)) && eventos.some((e) => /confirmada por el módulo/.test(e)), 'quién aprobó y cómo terminó queda en la bitácora');
});

test('desplegar: no baja de versión ni deja pasar una firma que no vale', async () => {
  const bin = imagen(210_000, 21);
  await subirHttp(firmar('0.1.5', bin), bin);
  await tel({ version_firmware: '0.2.0', uptime_s: 1 });
  const r = await panel('/firmware/api/ota/desplegar', { modulo: 'RAD-2', version: '0.1.5', confirmo: true });
  assert.equal(r.status, 400, 'una versión menor que la que corre no se despliega');
  assert.match((await r.json()).error, /firma una versión nueva/);
});

test('resultados: un fallo cierra el despliegue con su motivo, y si el aviso se perdió basta con que la placa ya corra esa versión', async () => {
  const bin = imagen(220_000, 31), bin2 = imagen(230_000, 32);
  await subirHttp(firmar('0.3.0', bin), bin); await subirHttp(firmar('0.3.1', bin2), bin2);
  await tel({ version_firmware: '0.2.0', uptime_s: 1 }, TOK_B);
  const id1 = (await (await panel('/firmware/api/ota/desplegar', { modulo: 'RAD-4', version: '0.3.0', confirmo: true })).json()).ota.id;
  await tel({ version_firmware: '0.2.0', uptime_s: 2 }, TOK_B);
  await tel({ version_firmware: '0.2.0', uptime_s: 3, resultados: [{ id: 'ffffffffffffffff', ok: true }] }, TOK_B);
  assert.equal((await estadoDe('RAD-4')).estado, 'entregada', 'un resultado de otro id no cierra nada');
  const f = await tel({ version_firmware: '0.2.0', uptime_s: 4, resultados: [{ id: id1, ok: false, motivo: 'firma_mala<script>' }] }, TOK_B);
  assert.equal(f.ota, undefined);
  const e = await estadoDe('RAD-4');
  assert.equal(e.estado, 'fallo'); assert.equal(e.motivo, 'firma_malascript', 'el motivo se limpia: no entran etiquetas');
  // Nuevo despliegue: otro id, el viejo pasa al historial.
  const id2 = (await (await panel('/firmware/api/ota/desplegar', { modulo: 'RAD-4', version: '0.3.1', confirmo: true })).json()).ota.id;
  assert.notEqual(id1, id2);
  assert.equal((await tel({ version_firmware: '0.2.0', uptime_s: 6 }, TOK_B)).ota.id, id2);
  const g = await tel({ version_firmware: '0.3.1', uptime_s: 3 }, TOK_B);       // el aviso nunca llegó, pero la placa ya corre 0.3.1
  assert.equal(g.ota, undefined);
  assert.equal((await estadoDe('RAD-4')).estado, 'ok');
});

test('cancelar: solo lo que está vivo; deja de viajar y de entregarse', async () => {
  const bin = imagen(240_000, 41);
  await subirHttp(firmar('0.4.0', bin), bin);
  await tel({ version_firmware: '0.3.1', uptime_s: 1 });
  assert.equal((await panel('/firmware/api/ota/cancelar', { modulo: 'RAD-2' })).status, 409, 'nada que cancelar');
  await panel('/firmware/api/ota/desplegar', { modulo: 'RAD-2', version: '0.4.0', confirmo: true });
  assert.equal((await panel('/firmware/api/ota/cancelar', { modulo: 'RAD-2' }, bearer(TOK_A))).status, 403, 'el módulo no cancela por su cuenta');
  assert.equal((await panel('/firmware/api/ota/cancelar', { modulo: 'RAD-2' })).status, 200);
  assert.equal((await tel({ version_firmware: '0.3.1', uptime_s: 5 })).ota, undefined);
  assert.equal((await descargar('RAD-2', '0.4.0', TOK_A)).status, 403);
  assert.equal((await estadoDe('RAD-2')).estado, 'cancelado');
});

test('vencimiento: sin resultado en 15 min el despliegue se cierra y deja de mandarse (sin tocar el reloj real)', () => {
  const r = { modulo: 'RAD-2', eventos: [], ota: { id: 'ab', version: '0.5.0', tam: 100000, sha256: 'a'.repeat(64), firma: 'b'.repeat(128), estado: 'entregada', creado_ms: 1_000 } };
  const antes = O.otaEnRegistro(r, {}, 1_000 + O.VIDA_DESPLIEGUE_MS - 1);
  assert.ok(antes.salida.ota, 'justo antes del plazo sigue vivo');
  const despues = O.otaEnRegistro(r, {}, 1_000 + O.VIDA_DESPLIEGUE_MS + 1);
  assert.equal(despues.salida.ota, undefined);
  assert.equal(r.ota.estado, 'sin_resultado');
  const tarde = O.otaEnRegistro(r, { resultados: [{ id: 'ab', ok: true }] }, 1_000 + O.VIDA_DESPLIEGUE_MS + 5);
  assert.equal(r.ota.estado, 'ok', 'si el resultado llega tarde, igual cuenta');
  assert.equal(tarde.salida.ota, undefined);
});
