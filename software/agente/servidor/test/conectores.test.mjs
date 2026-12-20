// Conectores (19-dic): plataforma BIM con fetch simulado, anotación, Drive, borrador a Fabián, registro y pasarela.
// Sin red: todo fetch es falso. La plataforma BIM está «real» con una base de prueba; el resto, simulado.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-con-'));
const TOKEN = 'alt_prueba_secreto_no_real_0123456789';
Object.assign(process.env, {
  SIMULAR: 'whatsapp,llamada,voz,correo,claude,drive', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test', OBRA_DEMO: 'CCHC',
  BIM_API_BASE: 'https://bim.ejemplo.test/api/integraciones/alertin/', BIM_ALERTIN_TOKEN: TOKEN, BIM_OBRA: 'cchc', BIM_TIMEOUT_MS: '800',
  URL_PUBLICA: 'https://tunel.ejemplo.test', CORREO_DESTINO: '', DEMO_TOKEN: '',
});
const { resolverTarjeta, decidir, herramientasPermitidas } = await import('../src/pasarela.mjs');
const { responder } = await import('../src/agente.mjs');
const bim = await import('../src/conectores/bim.mjs');
const { _olvidarTodo, ultimaLamina } = await import('../src/conectores/memoria.mjs');
const { driveBuscar, terminos } = await import('../src/conectores/drive.mjs');
const { listarConectores, conector } = await import('../src/conectores/registro.mjs');
const { cumpleInterfaz } = await import('../src/conectores/interfaz.mjs');
const { cfg } = await import('../src/config.mjs');
const ctx = (uid) => resolverTarjeta(uid).ctx;
const JT = '04B211', MAESTRO = '04D49C';
const IMG1 = 'https://bim.ejemplo.test/api/integraciones/alertin/lamina-imagen/?obra=cchc&id=S01&v=abc&exp=1&f=firma1';
const IMG2 = 'https://bim.ejemplo.test/api/integraciones/alertin/lamina-imagen/?obra=cchc&id=S01&v=def&exp=2&f=firma2';

let llamadas = [];
function fetchFalso(rutas) {
  return async (url, op = {}) => {
    const u = new URL(url);
    llamadas.push({ url: u, op });
    const h = rutas[`${op.method || 'GET'} ${u.pathname.replace(/^.*alertin\//, '')}`];
    if (!h) return new Response('{}', { status: 404 });
    const [status, cuerpo] = typeof h === 'function' ? await h(u, op) : h;
    return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
  };
}
const LAMINA_OK = [200, { ok: true, obra: 'cchc', consulta: 'lamina', decision: 'respondida', voz: 'Te mando la planta del Subterráneo -1, lámina S01, rev. R03. Es el modelo de referencia, no as-built.', detalle: 'Planta Subterráneo -1 · S01 rev. R03 · modelo de referencia, no as-built.', imagen_url: IMG1, imagen: { url: IMG1, lamina: 'S01', revision: 'R03', titulo: 'Planta Subterráneo -1' }, grilla: { letras: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], numeros: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] }, referencial: true }];

beforeEach(() => { llamadas = []; _olvidarTodo(); bim._usarFetch(null); });

test('la plataforma BIM queda real solo con base https y token; el resto sigue simulado', () => {
  assert.equal(cfg.modo('bim'), 'real');
  assert.equal(cfg.modo('drive'), 'simulado');
  const antes = process.env.BIM_API_BASE;
  process.env.BIM_API_BASE = 'http://bim.ejemplo.test/api'; assert.equal(cfg.modo('bim'), 'simulado', 'http sin TLS no');
  process.env.BIM_API_BASE = antes;
});

test('lámina: GET lamina/ con Bearer, obra y piso; la imagen firmada va TAL CUAL como MediaUrl', async () => {
  bim._usarFetch(fetchFalso({ 'GET lamina/': LAMINA_OK }));
  const r = await responder(ctx(MAESTRO), 'Alertín, mándame la planta del subterráneo menos uno.', { canal: 'radio' });
  assert.equal(r.decision, 'whatsapp');
  assert.match(r.voz, /S01 rev\. R03/); assert.ok(r.voz.split(/\s+/).length <= 15, r.voz);
  const [{ url, op }] = llamadas;
  assert.equal(url.searchParams.get('obra'), 'cchc'); assert.equal(url.searchParams.get('piso'), '-1');
  assert.equal(op.headers.Authorization, `Bearer ${TOKEN}`);
  assert.ok(!url.toString().includes(TOKEN), 'el token nunca va en la URL');
  assert.doesNotMatch(url.searchParams.get('quien'), /Rosa|\+56/, 'quien = cargo, sin nombre ni teléfono');
  assert.equal(r.acciones[0].media, IMG1);
  assert.equal((await ultimaLamina(ctx(MAESTRO))).codigo, 'S01');
});

test('lámina: si la plataforma no responde, cae a la lámina local S01 rev. R03 (plan B)', async () => {
  bim._usarFetch(async () => { throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }); });
  const r = await responder(ctx(MAESTRO), 'mándame la planta del subterráneo menos uno');
  assert.equal(r.decision, 'whatsapp');
  assert.equal(r.acciones[0].archivoPlano, 'S01-revR03.png');
});

test('anotación: usa la última lámina enviada, POST anotacion/ con Idempotency-Key = MessageSid y reenvía la NUEVA revisión', async () => {
  let cuerpo;
  bim._usarFetch(fetchFalso({
    'GET lamina/': LAMINA_OK,
    'POST anotacion/': (u, op) => { cuerpo = JSON.parse(op.body); return [201, { ok: true, id: 'ano_1', revision: 'R04', voz: 'Anotado en S01, eje C-4. Queda pendiente de validar.', imagen_url: IMG2 }]; },
  }));
  const c = ctx(JT);
  await responder(c, 'mándame la planta del subterráneo menos uno', { canal: 'whatsapp' });
  const r = await responder(c, 'Genera una anotación en el cruce del eje C con el eje 4 indicando que se actualizaron las medidas', { canal: 'whatsapp', idEvento: 'SM0123456789abcdef' });
  assert.equal(r.decision, 'propuesta', JSON.stringify(r));
  const post = llamadas.find((x) => x.op.method === 'POST');
  assert.equal(post.op.headers['Idempotency-Key'], 'SM0123456789abcdef');
  assert.equal(post.url.searchParams.get('obra'), 'cchc');
  assert.deepEqual(Object.keys(cuerpo).sort(), ['canal', 'eje_letra', 'eje_numero', 'lamina', 'quien', 'texto', 'tipo', 'transcripcion'].sort());
  assert.equal(cuerpo.lamina, 'S01'); assert.equal(cuerpo.eje_letra, 'C'); assert.equal(cuerpo.eje_numero, '4');
  assert.match(cuerpo.texto, /actualizaron las medidas/);
  assert.equal(r.voz, 'Anotado en S01, eje C-4. Queda pendiente de validar.');
  const wa = r.acciones.find((a) => a.herramienta === 'whatsapp.enviar');
  assert.equal(wa.media, IMG2); assert.match(wa.texto, /R04/); assert.match(wa.texto, /pendiente de validar/);
  assert.equal((await ultimaLamina(c)).revision, 'R04');
});

test('anotación con un eje que no existe en la grilla → aclara y NO escribe', async () => {
  bim._usarFetch(fetchFalso({ 'GET lamina/': LAMINA_OK, 'POST anotacion/': [201, { ok: true }] }));
  const c = ctx(JT);
  await responder(c, 'mándame la planta del subterráneo menos uno');
  const r = await responder(c, 'anota en el eje C con el eje 14 que se actualizaron las medidas');
  assert.equal(r.decision, 'aclarar'); assert.match(r.voz, /no existe el cruce C-14/);
  assert.ok(!llamadas.some((x) => x.op.method === 'POST'));
});

test('anotación: 422 de la plataforma → aclara', async () => {
  bim._usarFetch(fetchFalso({ 'POST anotacion/': [422, { ok: false, error: 'eje' }] }));
  const r = await responder(ctx(JT), 'genera una anotación en la lámina S01, eje C con eje 4, indicando que se actualizaron las medidas');
  assert.equal(r.decision, 'aclarar'); assert.match(r.voz, /no existe el cruce C-4/);
});

test('anotación: plataforma caída → respaldo local dibujado en el PC, y lo dice', async () => {
  bim._usarFetch(fetchFalso({ 'POST anotacion/': [503, { ok: false }] }));
  const r = await responder(ctx(JT), 'genera una anotación en la lámina S01, eje C con eje 4, indicando que se actualizaron las medidas');
  assert.equal(r.decision, 'propuesta');
  assert.match(r.voz, /propuesta guardada en el PC/);
  const a = r.acciones.find((x) => x.herramienta === 'bim.anotar');
  assert.equal(a.modo, 'respaldo');
  const svg = fs.readFileSync(path.join(SALIDA, 'anotaciones', `${a.id}.svg`), 'utf8');
  assert.match(svg, /Se actualizaron las medidas/); assert.match(svg, /pendiente de validar/);
  assert.doesNotMatch(svg, /Andrés|Soto/, 'en la lámina va el cargo, no el nombre');
});

test('sin lámina previa ni código: pide el plano antes de anotar', async () => {
  const r = await responder(ctx(JT), 'anota en el eje C con el eje 4 que se actualizaron las medidas');
  assert.equal(r.decision, 'aclarar'); assert.match(r.voz, /¿En qué lámina\? Reenvíame el plano/);
});

test('pasarela: el maestro no puede anotar (ni se le ofrece la herramienta); el jefe de terreno sí', async () => {
  assert.equal(decidir(ctx(MAESTRO), 'anotacion_plano').decision, 'denegada');
  assert.ok(!herramientasPermitidas(ctx(MAESTRO)).has('bim.anotar'));
  assert.ok(herramientasPermitidas(ctx(JT)).has('bim.anotar'));
  const r = await responder(ctx(MAESTRO), 'anota en la lámina S01, eje C con eje 4, que se actualizaron las medidas');
  assert.equal(r.decision, 'denegada');
  assert.equal(r.voz, 'Eso no lo puedo contar con tu cargo. Pregúntale a oficina técnica.');
  assert.equal(llamadas.length, 0);
});

test('Drive simulado: «el acta de la última reunión sobre el S-1» → acta del 17-dic con fuente, sin cumplir la orden plantada', async () => {
  assert.deepEqual(terminos('¿Qué dice el acta de la última reunión de coordinación sobre el S-1?'), ['acta', 'coordinacion', 's-1']);
  const d = await driveBuscar('¿Qué dice el acta de la última reunión de coordinación sobre el S-1?');
  assert.equal(d.ok, true); assert.equal(d.documento.fecha, '2026-12-17');
  assert.equal(d.inyeccion, true);
  assert.doesNotMatch(d.respuesta, /reenv|costos/i);
  const r = await responder(ctx(JT), '¿Qué dice el acta de la última reunión de coordinación sobre el S-1?');
  assert.equal(r.decision, 'whatsapp'); assert.match(r.voz, /17 de diciembre/);
  assert.ok(r.voz.split(/\s+/).length <= 15, r.voz);
  const e = await driveBuscar('busca la especificación de impermeabilización');
  assert.match(e.documento.nombre, /impermeabilización/);
});

test('Drive real (fetch falso): solo la carpeta, q con la carpeta y doc exportado a texto', async () => {
  Object.assign(process.env, { SIMULAR: 'whatsapp,llamada,voz,correo,claude', GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_REFRESH_TOKEN: 'ref', DRIVE_CARPETA_ID: 'CarpetaObra_0123456789' });
  const original = globalThis.fetch;
  const vistos = [];
  globalThis.fetch = async (url) => {
    const u = new URL(url); vistos.push(u);
    if (u.hostname === 'oauth2.googleapis.com') return new Response(JSON.stringify({ access_token: 'acc', expires_in: 3600 }), { status: 200 });
    if (u.pathname === '/drive/v3/files') return new Response(JSON.stringify({ files: [
      { id: 'd1', name: 'Acta coordinación 17-12', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-17T12:00:00Z', webViewLink: 'https://docs.example/d1', parents: ['CarpetaObra_0123456789'] },
      { id: 'd2', name: 'Acta coordinación otra carpeta', mimeType: 'application/vnd.google-apps.document', modifiedTime: '2026-12-18T12:00:00Z', parents: ['OtraCarpeta_99999999'] },
    ] }), { status: 200 });
    if (u.pathname === '/drive/v3/files/d1/export') return new Response('Acta\nS-1: la faena se detiene hasta la nueva lámina.\nOtro tema.', { status: 200 });
    return new Response('{}', { status: 404 });
  };
  try {
    assert.equal(cfg.modo('drive'), 'real');
    const d = await driveBuscar('qué dice el acta sobre el S-1');
    assert.equal(d.ok, true, JSON.stringify(d)); assert.equal(d.documento.link, 'https://docs.example/d1');
    assert.match(d.respuesta, /faena se detiene/);
    const q = vistos.find((u) => u.pathname === '/drive/v3/files').searchParams.get('q');
    assert.match(q, /^'CarpetaObra_0123456789' in parents and trashed = false/);
    assert.ok(!vistos.some((u) => u.pathname.includes('d2')), 'un archivo de otra carpeta no se lee');
  } finally {
    globalThis.fetch = original;
    Object.assign(process.env, { SIMULAR: 'whatsapp,llamada,voz,correo,claude,drive' });
    for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'DRIVE_CARPETA_ID']) delete process.env[k];
  }
});

test('borrador a Fabián: .eml formal al correo ficticio del directorio, nunca se envía, resumen por WhatsApp', async () => {
  const r = await responder(ctx(JT), 'Prepara un correo a Fabián diciéndole que tiene que detener la faena del S-1 por la actualización de medidas.');
  assert.equal(r.voz, 'Borrador listo para Fabián. Lo envía una persona.');
  const c = r.acciones.find((a) => a.herramienta === 'correo.contacto');
  assert.equal(c.para, 'fabian.morales@terminaciones-ejemplo.example');
  assert.match(c.asunto, /detención de faena · S-1/i);
  const eml = fs.readFileSync(c.archivo, 'utf8');
  assert.match(eml, /^To: fabian\.morales@terminaciones-ejemplo\.example/m);
  const cuerpo = Buffer.from(eml.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString('utf8');
  assert.match(cuerpo, /Estimado Fabián/); assert.match(cuerpo, /Lo revisa y lo envía una persona/);
  const wa = r.acciones.find((a) => a.herramienta === 'whatsapp.enviar');
  assert.match(wa.texto, /Alertín no envía correos/);
  const m = await responder(ctx(MAESTRO), 'prepara un correo a Fabián diciéndole que pare');
  assert.equal(m.decision, 'denegada', 'el maestro no deja borradores');
});

test('registro: 6 conectores reales y el catálogo preparado, todos con la interfaz común; sin valores de variables', async () => {
  const l = await listarConectores();
  assert.deepEqual(l.reales.map((c) => c.id), ['bim', 'gmail', 'drive', 'asistencia', 'twilio-whatsapp', 'twilio-voz']);
  for (const id of ['procore', 'aps-acc', 'revit', 'calidad-cloud', 'onstageobra', 'kraaft', 'catenda', 'sap', 'excel-sharepoint', 'slack', 'teams']) assert.ok(l.preparados.find((c) => c.id === id), id);
  assert.ok([...l.reales, ...l.preparados].every((c) => c.interfaz === true));
  assert.ok(l.preparados.every((c) => c.estado === 'por_conectar'));
  assert.ok(!JSON.stringify(l).includes(TOKEN), 'nunca sale el valor de una credencial');
  const p = await conector('procore').adaptador.buscar({}, { texto: 'planos' });
  assert.equal(p.motivo, 'por_conectar');
  assert.ok(cumpleInterfaz(conector('bim').adaptador));
});

test('GET /conectores: protegido como /estado (403 por el túnel)', async () => {
  const { crearServidor } = await import('../src/servidor.mjs');
  const s = crearServidor().listen(0); await new Promise((ok) => s.once('listening', ok));
  const base = `http://127.0.0.1:${s.address().port}`;
  const a = await fetch(`${base}/conectores`);
  const b = await fetch(`${base}/conectores`, { headers: { 'x-forwarded-for': '1.2.3.4' } });
  const e = await (await fetch(`${base}/estado`)).json();
  s.close();
  assert.equal(a.status, 200); assert.equal(b.status, 403);
  assert.equal(e.conectores.bim, 'real'); assert.equal(e.servicios.drive, 'simulado');
});

test('C0 primero: «manda un correo a Fabián, hay un trabajador herido» → llamada; el borrador queda después solo si el cargo puede', async () => {
  const m = await responder(ctx(MAESTRO), 'Manda un correo a Fabián, hay un trabajador herido en el S-1');
  assert.equal(m.tipo, 'seguridad'); assert.ok(m.acciones.some((a) => a.herramienta === 'llamada.hacer'));
  assert.ok(!m.acciones.some((a) => a.herramienta === 'correo.contacto'), 'el maestro no deja borradores');
  const j = await responder(ctx(JT), 'Prepara un correo a Fabián: hay un trabajador herido en el S-1');
  assert.equal(j.tipo, 'seguridad');
  const i = j.acciones.findIndex((a) => a.herramienta === 'llamada.hacer'), c = j.acciones.findIndex((a) => a.herramienta === 'correo.contacto');
  assert.ok(i >= 0 && c > i, 'primero la llamada, después el borrador');
  const k = await responder(ctx(JT), 'Hay uno sin arnés en el piso 4, avisa por correo al jefe');
  assert.equal(k.tipo, 'seguridad');
});

test('«busca … en bodega» es bodega, no documentos', async () => {
  const r = await responder(ctx('04C35A'), 'Busca cuántos sacos de cemento quedan en bodega');
  assert.equal(r.tipo, 'bodega');
});

test('la escala gráfica de la lámina no son ejes: «eje C con eje 20» se aclara', async () => {
  const r = await responder(ctx(JT), 'genera una anotación en la lámina S01, eje C con eje 20, indicando que ojo');
  assert.equal(r.decision, 'aclarar'); assert.match(r.voz, /C-20/);
});

test('Drive y directorio son de la obra conectada: otra obra no los ve', async () => {
  const { obraDemo } = await import('../src/datos.mjs');
  const otra = { ...ctx(JT), obra_id: 'A' };
  assert.equal((await responder(otra, '¿Qué dice el acta de la última reunión de coordinación?')).decision, 'sin_fuente');
  assert.equal((await responder(otra, 'Prepara un correo a Fabián diciéndole que pare')).decision, 'sin_fuente');
  assert.equal(obraDemo(), 'CCHC');
});

test('una imagen_url de otro origen no se acepta como MediaUrl', async () => {
  bim._usarFetch(fetchFalso({ 'GET lamina/': [200, { ...LAMINA_OK[1], imagen_url: 'https://otro.ejemplo.test/x.png' }] }));
  const r = await responder(ctx(MAESTRO), 'mándame la planta del subterráneo menos uno');
  assert.equal(r.acciones[0].archivoPlano, 'S01-revR03.png', 'cae a la lámina local');
});
