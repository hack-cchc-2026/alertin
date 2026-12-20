// Nubes rojas sobre pilares (20-dic, auditoría C5 a-f): catálogo de prueba chico en el almacén en memoria (2 plantas,
// 3 pilares en S01, PNG de 100 px). Mismo resultado por WhatsApp y por radio; la imagen siempre sale al WhatsApp.
// Propuesta en borrador sobre una copia: nada se escribe en la plataforma de planos (regla 7). Sin red.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

Object.assign(process.env, {
  NODE_ENV: 'test', SIMULAR: 'whatsapp,llamada,voz,correo,claude,bim,drive,stt,vision', MOTOR: 'reglas', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-nubes-')), URL_PUBLICA: 'https://tunel.ejemplo.test', DEMO_TOKEN: '',
  TWILIO_ACCOUNT_SID: 'ACprueba0000', TWILIO_AUTH_TOKEN: 'token-de-prueba', MEDIOS_HOSTS_EXTRA: '',
});
delete process.env.PLANOS_BIM_DIR;
const { almacen, _vaciarMemoria } = await import('../src/almacen.mjs');
const { _olvidarCatalogo, estadoPilares } = await import('../src/planos-bim.mjs');
const { pedidoNubes, clasificarIntencion } = await import('../src/clasificar.mjs');
const { pilaresCercanos } = await import('../src/nubes.mjs');
const { resolverTarjeta } = await import('../src/pasarela.mjs');
const { responder } = await import('../src/agente.mjs');
const mem = await import('../src/conectores/memoria.mjs');
const { atenderMedios } = await import('../src/medios/index.mjs');
const { Resvg } = await import('@resvg/resvg-js');

const PNG = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#fff"/></svg>').render().asPng();
const CATALOGO = { revision: 'R03', fecha: '2026-12-12', pisos: { S01: { nombre: 'Subterráneo -1', descripcion: 'planta de prueba', elevacion: '-4,88' }, P04: { nombre: 'Piso 4', descripcion: 'planta de prueba', elevacion: '+12,00' } } };
const PILARES = {
  S01: [{ id: 'C3', x_mm: 200, y_mm: 200, junto_a: 'auditorio' }, { id: 'C4', x_mm: 400, y_mm: 300, junto_a: 'cafeteria' }, { id: 'C27', x_mm: 600, y_mm: 400, junto_a: 'lobby' }],
  P04: [{ id: 'C12', x_mm: 300, y_mm: 300, junto_a: 'sala de reuniones' }],
};
async function cargarCatalogo({ pilares = true } = {}) {
  await almacen.escribir('planos-bim/catalogo.json', CATALOGO);
  if (pilares) await almacen.escribir('planos-bim/pilares.json', PILARES);
  for (const k of Object.keys(CATALOGO.pisos)) await almacen.escribirBinario(`planos-bim/${k.toLowerCase()}.png`, PNG);
  _olvidarCatalogo();
}
const ctx = () => ({ ...resolverTarjeta('04B211').ctx, telefono: '+56900000001' });
const imagenes = (r) => (r.acciones || []).filter((a) => a.herramienta === 'whatsapp.enviar' && a.media);
const palabras = (s) => String(s).trim().split(/\s+/).length;
const CANALES = ['whatsapp', 'radio'];

beforeEach(async () => { _vaciarMemoria(); mem._olvidarTodo(); _olvidarCatalogo(); await cargarCatalogo(); });

test('parser: ids reales del modelo (no cruces), planta y piso', () => {
  assert.deepEqual(pedidoNubes('marca con nubes rojas los pilares C3 y C4 de la S01').pilares, ['C3', 'C4']);
  const b = pedidoNubes('marca el pilar C27 del S01 con una nube roja: revisar fisura');
  assert.deepEqual([b.pilares, b.codigo, b.nota], [['C27'], 'S01', 'Revisar fisura']);
  const c = pedidoNubes('marca con una nube roja el pilar C12 del piso 4: revisar fisura');
  assert.deepEqual([c.pilares, c.piso], [['C12'], 4]);
  assert.equal(pedidoNubes('sube eso a la nube'), null);
  assert.equal(clasificarIntencion('marca el pilar C27 del S01 con una nube roja: revisar fisura').args.nube.pilares[0], 'C27');
  assert.deepEqual(pilaresCercanos(PILARES.S01, 'C5').map((c) => c.id), ['C4', 'C3', 'C27']);
});

for (const canal of CANALES) {
  test(`a) pilares C3 y C4 de la S01 por ${canal}: 2 nubes, una imagen al WhatsApp, voz corta`, async () => {
    const r = await responder(ctx(), 'marca con nubes rojas los pilares C3 y C4 de la S01', { canal });
    assert.equal(r.decision, 'propuesta', r.voz);
    assert.match(r.voz, /2 nubes en la S01/);
    assert.ok(palabras(r.voz) <= 15, r.voz);
    const im = imagenes(r);
    assert.equal(im.length, 1, 'una sola imagen anotada');
    assert.match(im[0].texto, /Pilar C3[\s\S]*Pilar C4/);
    assert.match(im[0].texto, /no escrita en la plataforma de planos/);
    assert.match(im[0].media, /^https:\/\/tunel\.ejemplo\.test\/plano\/[0-9a-f]{36}\.png$/);
  });

  test(`b) pilar C27 del S01 por ${canal}: el id real se reconoce y lleva la nota`, async () => {
    const r = await responder(ctx(), 'marca el pilar C27 del S01 con una nube roja: revisar fisura', { canal });
    assert.equal(r.decision, 'propuesta', r.voz);
    assert.match(imagenes(r)[0].texto, /Pilar C27 \(junto a lobby\): Revisar fisura/);
  });

  test(`c) pilar C12 del piso 4 por ${canal}: piso → planta P04`, async () => {
    const r = await responder(ctx(), 'marca con una nube roja el pilar C12 del piso 4: revisar fisura', { canal });
    assert.equal(r.decision, 'propuesta', r.voz);
    assert.match(r.voz, /1 nube en la P04/);
  });

  test(`pilar inexistente por ${canal}: no inventa, ofrece los cercanos`, async () => {
    const r = await responder(ctx(), 'pon una nube roja en el pilar C5 de la S01', { canal });
    assert.equal(r.decision, 'aclarar');
    assert.match(r.voz, /no está el pilar C5\. Cercanos: C4, C3, C27/);
    assert.equal(imagenes(r).length, 0);
  });

  test(`d) tres pilares sin ids por ${canal}: 3 nubes sobre pilares del catálogo, no cruces inventados`, async () => {
    const r = await responder(ctx(), 'marca tres pilares con nubes rojas en la S01', { canal });
    assert.equal(r.decision, 'propuesta', r.voz);
    assert.match(r.voz, /3 nubes en la S01/);
    const t = imagenes(r)[0].texto;
    for (const id of ['C3', 'C4', 'C27']) assert.match(t, new RegExp(`Pilar ${id}\\b`));
    assert.doesNotMatch(t, /E-6|G-8|cruce/);
  });

  test(`e) sin pilares.json por ${canal}: lo dice y no inventa`, async () => {
    _vaciarMemoria(); await cargarCatalogo({ pilares: false });
    const r = await responder(ctx(), 'pon tres nubes rojas sobre los pilares de la S01', { canal });
    assert.equal(r.decision, 'sin_fuente');
    assert.match(r.voz, /No tengo los pilares de esa planta cargados/);
    assert.equal(imagenes(r).length, 0);
    assert.equal((r.acciones || []).length, 0, 'ninguna anotación por cruce de respaldo');
  });
}

test('pilar elegido por recinto: «junto al auditorio» marca C3', async () => {
  const r = await responder(ctx(), 'pon una nube roja en un pilar junto al auditorio de la S01', { canal: 'radio' });
  assert.equal(r.decision, 'propuesta', r.voz);
  assert.match(imagenes(r)[0].texto, /Pilar C3 /);
});

// ───────── f) plano reenviado sin pie con anotación pendiente ─────────
const URL_MEDIO = 'https://api.twilio.com/2010-04-01/Accounts/ACprueba0000/Messages/MM1/Media/ME1';
const fetchTwilio = (contenido) => async (url) => (url.startsWith('https://api.twilio.com/')
  ? new Response(null, { status: 307, headers: { location: 'https://mms.twiliocdn.com/ACprueba0000/abc?Expires=1' } })
  : new Response(contenido, { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(contenido.length) } }));
const fotoSinPie = { From: 'whatsapp:+56900000001', Body: '', NumMedia: '1', MediaUrl0: URL_MEDIO, MediaContentType0: 'image/png', MessageSid: 'SMnubes1' };
const sinAntivirus = async () => ({ revisado: false });

test('f) plano reenviado SIN pie con nubes pendientes: se retoma con la última lámina enviada (aunque pasaran 2 h)', async () => {
  const c = ctx();
  const r1 = await responder(c, 'haz tres anotaciones en nubes rojas sobre los pilares en ese último plano', { canal: 'whatsapp' });
  assert.equal(r1.decision, 'aclarar');
  assert.equal(await mem.hayAnotacionPendiente(c), true);
  await mem.recordarLamina(c, { codigo: 'S01', revision: 'R03', origen: 'bim-local' }, Date.now() - 2 * 3600 * 1000);
  const r2 = await atenderMedios(c, fotoSinPie, { fetchImpl: fetchTwilio(PNG), escanearImpl: sinAntivirus });
  assert.equal(r2.decision, 'propuesta', JSON.stringify(r2.mensajes));
  assert.match(r2.mensajes[0].texto, /Uso la lámina S01/);
  assert.equal(await mem.hayAnotacionPendiente(c), false);
});

test('f) plano reenviado sin pie y sin lámina conocida: pregunta cuál y no pierde el pedido', async () => {
  const c = ctx();
  await responder(c, 'pon tres nubes rojas sobre los pilares', { canal: 'whatsapp' });
  const r = await atenderMedios(c, fotoSinPie, { fetchImpl: fetchTwilio(PNG), escanearImpl: sinAntivirus });
  assert.equal(r.decision, 'aclarar');
  assert.match(r.mensajes[0].texto, /Qué lámina es/);
  assert.equal(await mem.hayAnotacionPendiente(c), true);
  const r3 = await responder(c, 'S01', { canal: 'whatsapp' });
  assert.equal(r3.decision, 'propuesta', r3.voz);
  assert.match(r3.voz, /3 nubes en la S01/);
});

test('semáforo: pieza «catálogo de pilares» lee el almacén', async () => {
  assert.deepEqual(await estadoPilares(), { ok: true, plantas: 2, niveles: 2, pilares: 4, motivo: null });
  _vaciarMemoria();
  const e = await estadoPilares();
  assert.equal(e.ok, false); assert.match(e.motivo, /subir-planos-bim/);
});
