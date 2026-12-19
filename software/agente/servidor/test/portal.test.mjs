// Portal (19-dic): entrar con Google (state + PKCE + nonce), lista de acceso, cifrado del refresh token, CSRF,
// vinculación de WhatsApp con código, admin, borrado de cuenta y el agente usando el Gmail de quien habla.
// Sin red: Google es un fetch falso; el WhatsApp del código se captura.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

Object.assign(process.env, {
  NODE_ENV: 'test', SIMULAR: 'whatsapp,llamada,voz,correo,claude,bim,drive,stt,vision', MOTOR: 'reglas', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-portal-')),
  PORTAL_SECRETO: 'x'.repeat(40), PORTAL_CIFRADO: crypto.randomBytes(32).toString('base64'),
  GOOGLE_CLIENT_ID: 'cliente-prueba.apps.example', GOOGLE_CLIENT_SECRET: 'secreto-prueba',
  PORTAL_PERMITIDOS: '@obra.example', PORTAL_ADMINS: 'admin@obra.example',
  WHATSAPP_ACREDITADOS: '+56911110003=P03',
});
const { _vaciarMemoria, almacen } = await import('../src/almacen.mjs');
const S = await import('../src/portal/sesion.mjs');
const G = await import('../src/portal/google.mjs');
const A = await import('../src/portal/almacen-portal.mjs');
const { resolverConPortal } = await import('../src/portal/vincular.mjs');
const { _usarEnviar } = await import('../src/portal/rutas.mjs');
const { crearServidor } = await import('../src/servidor.mjs');
const { atenderEntrante } = await import('../src/whatsapp-entrante.mjs');

let srv, base;
// ── Google falso ──
let pedidas = [];      // URLs de autorización emitidas (para leer state, nonce, challenge)
let llamadas = [];     // llamadas a Google
let siguiente = {};    // qué devuelve el próximo canje: { email, refresh, scope }
const ultimaAuth = () => new URL(pedidas.at(-1));
function googleFalso(url, op = {}) {
  const u = String(url);
  const cuerpo = op.body instanceof URLSearchParams ? Object.fromEntries(op.body) : op.body ? JSON.parse(op.body) : null;
  llamadas.push({ url: u, cuerpo, auth: op.headers?.Authorization || null });
  const r = (status, obj) => Promise.resolve(new Response(JSON.stringify(obj), { status }));
  if (u === 'https://oauth2.googleapis.com/token' && cuerpo.grant_type === 'authorization_code') {
    const a = ultimaAuth();
    const okPkce = crypto.createHash('sha256').update(cuerpo.code_verifier).digest('base64url') === a.searchParams.get('code_challenge');
    if (!okPkce || cuerpo.code !== 'codigo-bueno') return r(400, { error: 'invalid_grant' });
    const id = { iss: 'https://accounts.google.com', aud: process.env.GOOGLE_CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 600, nonce: siguiente.nonce ?? a.searchParams.get('nonce'), email: siguiente.email, email_verified: true, name: 'Persona Prueba' };
    const jwt = `e30.${Buffer.from(JSON.stringify(id)).toString('base64url')}.firma`;
    return r(200, { id_token: jwt, access_token: 'at-canje', refresh_token: siguiente.refresh, scope: siguiente.scope || 'openid email profile' });
  }
  if (u === 'https://oauth2.googleapis.com/token' && cuerpo.grant_type === 'refresh_token') return r(200, { access_token: `at-de-${cuerpo.refresh_token}`, expires_in: 3600 });
  if (u === 'https://oauth2.googleapis.com/revoke') return r(200, {});
  if (u.startsWith('https://gmail.googleapis.com/gmail/v1/users/me/drafts')) return r(200, { id: 'draft-1' });
  return r(404, { error: 'no simulado' });
}

before(async () => {
  srv = crearServidor();
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  base = `http://localhost:${srv.address().port}`;
  process.env.URL_PUBLICA = base;
  G._usarFetch(googleFalso);
});
after(() => { srv.close(); G._usarFetch(null); _usarEnviar(null); });
beforeEach(() => { _vaciarMemoria(); G._olvidarTokens(); pedidas = []; llamadas = []; siguiente = {}; });

const cookiesDe = (res) => (res.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).filter((c) => !c.endsWith('='));
const pedir = (ruta, { cookie = [], ...op } = {}) => fetch(base + ruta, { redirect: 'manual', ...op, headers: { ...(op.headers || {}), cookie: cookie.join('; ') } });

/** Flujo completo de Google: entrar → callback. Devuelve { res, cookies }. */
async function flujo(para, email, { cookie = [], refresh = null, scope, alterarState = false } = {}) {
  const r1 = await pedir(`/portal/google/entrar?para=${para}`, { cookie });
  assert.equal(r1.status, 302);
  pedidas.push(r1.headers.get('location'));
  const oauth = cookiesDe(r1);
  const a = ultimaAuth();
  siguiente = { email, refresh, scope };
  const state = alterarState ? 'otro' : a.searchParams.get('state');
  const r2 = await pedir(`/portal/google/callback?state=${state}&code=codigo-bueno`, { cookie: [...cookie, ...oauth] });
  return { res: r2, cookies: cookiesDe(r2), auth: a };
}
async function entrar(email) {
  const { res, cookies } = await flujo('login', email);
  assert.equal(res.headers.get('location'), '/portal');
  const sesion = cookies.filter((c) => c.startsWith(`${S.COOKIE_SESION}=`));
  const yo = await (await pedir('/portal/api/yo', { cookie: sesion })).json();
  return { cookie: sesion, csrf: yo.csrf, yo };
}
const post = (ruta, s, cuerpo = {}, csrf = s.csrf) => pedir(ruta, { method: 'POST', cookie: s.cookie, headers: { 'Content-Type': 'application/json', ...(csrf ? { 'x-csrf': csrf } : {}) }, body: JSON.stringify(cuerpo) });

test('login: URL de Google con state, nonce y PKCE S256; sesión con cookie HttpOnly Secure SameSite=Lax', async () => {
  const r1 = await pedir('/portal/google/entrar?para=login');
  const a = new URL(r1.headers.get('location'));
  assert.equal(a.origin + a.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(a.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(a.searchParams.get('redirect_uri'), `${base}/portal/google/callback`);
  assert.equal(a.searchParams.get('scope'), 'openid email profile');
  for (const k of ['state', 'nonce', 'code_challenge']) assert.ok((a.searchParams.get(k) || '').length >= 32, k);
  assert.match(r1.headers.getSetCookie()[0], /HttpOnly; Secure; SameSite=Lax/);

  const { res, cookies } = await flujo('login', 'ana@obra.example');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), '/portal');
  assert.match(res.headers.getSetCookie().join('\n'), /alertin_portal=.+HttpOnly; Secure; SameSite=Lax/);
  const canje = llamadas.find((l) => l.cuerpo?.grant_type === 'authorization_code');
  assert.ok(canje.cuerpo.code_verifier, 'el canje lleva el verificador PKCE');
  const yo = await (await pedir('/portal/api/yo', { cookie: cookies })).json();
  assert.equal(yo.sesion.email, 'ana@obra.example');
  assert.equal(yo.sesion.admin, false);
  assert.ok(!JSON.stringify(yo).includes('refresh'));
});

test('login: state distinto, nonce distinto o sin cookie de OAuth → rechazado sin sesión', async () => {
  const malo = await flujo('login', 'ana@obra.example', { alterarState: true });
  assert.equal(malo.res.headers.get('location'), '/portal?aviso=state');
  assert.ok(!malo.cookies.some((c) => c.startsWith('alertin_portal=')));
  const r1 = await pedir('/portal/google/entrar?para=login');
  pedidas.push(r1.headers.get('location'));
  const sinCookie = await pedir(`/portal/google/callback?state=${ultimaAuth().searchParams.get('state')}&code=codigo-bueno`);
  assert.equal(sinCookie.headers.get('location'), '/portal?aviso=state');
  // nonce del id_token distinto al pedido
  const r2 = await pedir('/portal/google/entrar?para=login');
  pedidas.push(r2.headers.get('location'));
  siguiente = { email: 'ana@obra.example', nonce: 'otro-nonce' };
  const r3 = await pedir(`/portal/google/callback?state=${ultimaAuth().searchParams.get('state')}&code=codigo-bueno`, { cookie: cookiesDe(r2) });
  assert.equal(r3.headers.get('location'), '/portal?aviso=google');
});

test('lista de acceso: correo exacto o @dominio; el resto ve «sin acceso»', async () => {
  assert.equal(S.permitido('ana@obra.example'), true);
  assert.equal(S.permitido('admin@obra.example'), true);
  assert.equal(S.permitido('ana@obra.example.malo.cl'), false);
  assert.equal(S.permitido('ana@otra.example'), false);
  assert.equal(S.permitido('@obra.example'), false);
  const r = await flujo('login', 'intruso@otra.example');
  assert.equal(r.res.headers.get('location'), '/portal?aviso=sin_acceso');
  assert.ok(!r.cookies.some((c) => c.startsWith('alertin_portal=')));
});

test('cifrado AES-256-GCM: ida y vuelta, y no sirve con otro usuario ni alterado', () => {
  const u1 = S.idUsuario('ana@obra.example'), u2 = S.idUsuario('beto@obra.example');
  const sobre = S.cifrar('1//refresh-secreto', u1);
  assert.ok(!sobre.includes('refresh-secreto'));
  assert.equal(S.descifrar(sobre, u1), '1//refresh-secreto');
  assert.throws(() => S.descifrar(sobre, u2));
  const p = sobre.split('.'); p[3] = Buffer.from('otro').toString('base64url');
  assert.throws(() => S.descifrar(p.join('.'), u1));
});

test('Gmail: conectar guarda el refresh token cifrado; probar exige CSRF y crea el borrador en SU cuenta', async () => {
  const s = await entrar('ana@obra.example');
  const c = await flujo('gmail', 'ana@obra.example', { cookie: s.cookie, refresh: 'rt-ana', scope: `openid email profile ${G.SCOPE.gmail}` });
  assert.equal(c.res.headers.get('location'), '/portal?ok=gmail');
  assert.equal(c.auth.searchParams.get('access_type'), 'offline');
  assert.equal(c.auth.searchParams.get('include_granted_scopes'), 'true');
  assert.match(c.auth.searchParams.get('scope'), /gmail\.compose/);
  const g = await A.leerGoogle(S.idUsuario('ana@obra.example'));
  assert.equal(g.gmail, true);
  assert.ok(!JSON.stringify(g).includes('rt-ana'), 'el refresh token no queda en claro');

  assert.equal((await post('/portal/api/gmail/probar', s, {}, null)).status, 403, 'sin x-csrf');
  assert.equal((await post('/portal/api/gmail/probar', s, {}, 'falso')).status, 403, 'x-csrf falso');
  const r = await post('/portal/api/gmail/probar', s);
  assert.equal(r.status, 200);
  const borrador = llamadas.find((l) => l.url.includes('/drafts'));
  assert.equal(borrador.auth, 'Bearer at-de-rt-ana');
  const yo = await (await pedir('/portal/api/yo', { cookie: s.cookie })).json();
  assert.equal(yo.conexiones.gmail.conectado, true);
});

test('Gmail: autorizar con OTRA cuenta de Google o sin dar el permiso → no se conecta', async () => {
  const s = await entrar('ana@obra.example');
  const otra = await flujo('gmail', 'beto@obra.example', { cookie: s.cookie, refresh: 'rt-beto', scope: G.SCOPE.gmail });
  assert.equal(otra.res.headers.get('location'), '/portal?aviso=otra_cuenta');
  const sinPermiso = await flujo('gmail', 'ana@obra.example', { cookie: s.cookie, refresh: 'rt-ana', scope: 'openid email profile' });
  assert.equal(sinPermiso.res.headers.get('location'), '/portal?aviso=permiso');
  assert.equal(await A.leerGoogle(S.idUsuario('ana@obra.example')), null);
  // conectar Gmail sin sesión
  const r = await pedir('/portal/google/entrar?para=gmail');
  assert.equal(r.headers.get('location'), '/portal?aviso=entra_primero');
});

test('WhatsApp: código de 6 dígitos (un uso, límite 3 por hora) y vínculo con el cargo del número acreditado', async () => {
  const enviados = [];
  _usarEnviar(async (m) => { enviados.push(m); });
  const s = await entrar('jefe@obra.example');
  const r = await post('/portal/api/whatsapp/codigo', s, { telefono: '+56 9 1111 0003' });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.ok(!JSON.stringify(j).match(/\d{6}/), 'el código nunca vuelve al navegador');
  assert.equal(enviados[0].to, '+56911110003');
  const codigo = enviados[0].body.match(/\b(\d{6})\b/)[1];
  assert.equal((await post('/portal/api/whatsapp/verificar', s, { codigo: codigo === '000000' ? '111111' : '000000' })).status, 400);
  const ok = await (await post('/portal/api/whatsapp/verificar', s, { codigo })).json();
  assert.equal(ok.ok, true);
  assert.equal(ok.cargo.cargo, 'jefe_terreno');
  assert.equal((await post('/portal/api/whatsapp/verificar', s, { codigo })).status, 400, 'un solo uso');
  // límite: 3 envíos por hora por número
  assert.equal((await post('/portal/api/whatsapp/codigo', s, { telefono: '+56911110003' })).status, 200);
  assert.equal((await post('/portal/api/whatsapp/codigo', s, { telefono: '+56911110003' })).status, 200);
  assert.equal((await post('/portal/api/whatsapp/codigo', s, { telefono: '+56911110003' })).status, 429);
  // el vínculo no guarda el teléfono en claro
  const claves = (await almacen.listar('portal/')).map((b) => b.clave).join(' ');
  assert.ok(!claves.includes('911110003'));
  const quien = await resolverConPortal('whatsapp:+56911110003');
  assert.equal(quien.ok, true);
  assert.equal(quien.ctx.usuario_portal, S.idUsuario('jefe@obra.example'));
  assert.equal(quien.ctx.cargo, 'jefe_terreno');
});

test('WhatsApp: si Alertín no puede mandar el código (ventana de 24 h) se explica qué hacer', async () => {
  _usarEnviar(async () => { throw new Error('63016'); });
  const s = await entrar('jefe@obra.example');
  const r = await post('/portal/api/whatsapp/codigo', s, { telefono: '+56922223333' });
  assert.equal(r.status, 502);
  assert.match((await r.json()).error, /Escríbele primero a Alertín/);
});

test('agente: un correo pedido por el WhatsApp vinculado queda como borrador en el Gmail de quien habla', async () => {
  const enviados = [];
  _usarEnviar(async (m) => { enviados.push(m); });
  const s = await entrar('jefe@obra.example');
  await flujo('gmail', 'jefe@obra.example', { cookie: s.cookie, refresh: 'rt-jefe', scope: G.SCOPE.gmail });
  await post('/portal/api/whatsapp/codigo', s, { telefono: '+56911110003' });
  await post('/portal/api/whatsapp/verificar', s, { codigo: enviados[0].body.match(/\b(\d{6})\b/)[1] });
  llamadas = [];
  const a = await atenderEntrante({ From: 'whatsapp:+56911110003', Body: 'Prepara un correo a Fabián diciéndole que tiene que detener la faena de terminaciones del S-1 hasta recibir la lámina actualizada.', MessageSid: 'SM' + 'a'.repeat(32) });
  const borrador = llamadas.find((l) => l.url.includes('/drafts'));
  assert.ok(borrador, 'se llamó a Gmail');
  assert.equal(borrador.auth, 'Bearer at-de-rt-jefe');
  const raw = Buffer.from(JSON.parse(JSON.stringify(borrador.cuerpo)).message.raw, 'base64url').toString('utf8');
  assert.match(raw, /^From: jefe@obra\.example/m);
  const texto = a.mensajes.map((m) => m.texto).join('\n');
  assert.match(texto, /Borrador listo en tu Gmail: .+\. Lo envías tú\./);
  assert.match(texto, /mail\.google\.com\/mail\/#drafts/);
});

test('agente: número acreditado SIN portal sigue igual (cae al borrador simulado)', async () => {
  const a = await atenderEntrante({ From: 'whatsapp:+56911110003', Body: 'Prepara un correo a Fabián diciéndole que tiene que detener la faena del S-1.', MessageSid: 'SM' + 'b'.repeat(32) });
  assert.ok(!llamadas.some((l) => l.url.includes('/drafts')));
  assert.doesNotMatch(a.mensajes.map((m) => m.texto).join('\n'), /tu Gmail/);
});

test('admin: solo PORTAL_ADMINS ve la lista; asigna cargo a un número nuevo y queda acreditado sin tocar variables', async () => {
  const enviados = [];
  _usarEnviar(async (m) => { enviados.push(m); });
  const s = await entrar('nuevo@obra.example');
  await post('/portal/api/whatsapp/codigo', s, { telefono: '+56977778888' });
  const v = await (await post('/portal/api/whatsapp/verificar', s, { codigo: enviados[0].body.match(/\b(\d{6})\b/)[1] })).json();
  assert.equal(v.cargo, null, 'sin cargo por defecto (denegación por defecto)');
  const antes = await resolverConPortal('whatsapp:+56977778888');
  assert.equal(antes.ok, false);
  assert.equal(antes.motivo, 'vinculado_sin_cargo');

  assert.equal((await pedir('/portal/api/admin', { cookie: s.cookie })).status, 403);
  const adm = await entrar('admin@obra.example');
  assert.equal(adm.yo.sesion.admin, true);
  const lista = await (await pedir('/portal/api/admin', { cookie: adm.cookie })).json();
  const fila = lista.usuarios.find((u) => u.email === 'nuevo@obra.example');
  assert.ok(fila.telefono.includes('•'));
  assert.ok(!JSON.stringify(lista).includes('sobre'));
  assert.equal((await post('/portal/api/admin/cargo', adm, { usuario: fila.usuario, persona_id: 'P99' })).status, 400);
  assert.equal((await post('/portal/api/admin/cargo', adm, { usuario: fila.usuario, persona_id: 'P04' })).status, 200);
  const despues = await resolverConPortal('whatsapp:+56977778888');
  assert.equal(despues.ok, true);
  assert.equal(despues.ctx.cargo, 'capataz');
  // solicitud de conector visible para el admin
  assert.equal((await post('/portal/api/solicitar', s, { conector: 'procore' })).status, 200);
  assert.equal((await post('/portal/api/solicitar', s, { conector: 'inventado' })).status, 400);
  const l2 = await (await pedir('/portal/api/admin', { cookie: adm.cookie })).json();
  assert.equal(l2.solicitudes[0].conector, 'procore');
  // desvincular
  await post('/portal/api/admin/desvincular', adm, { usuario: fila.usuario });
  assert.equal((await resolverConPortal('whatsapp:+56977778888')).ok, false);
});

test('borrar mi cuenta: revoca en Google y no queda nada del usuario', async () => {
  const enviados = [];
  _usarEnviar(async (m) => { enviados.push(m); });
  const s = await entrar('ana@obra.example');
  await flujo('drive', 'ana@obra.example', { cookie: s.cookie, refresh: 'rt-ana', scope: G.SCOPE.drive });
  await post('/portal/api/whatsapp/codigo', s, { telefono: '+56944446666' });
  await post('/portal/api/whatsapp/verificar', s, { codigo: enviados[0].body.match(/\b(\d{6})\b/)[1] });
  await post('/portal/api/solicitar', s, { conector: 'sap' });
  const r = await post('/portal/api/cuenta/borrar', s);
  assert.equal(r.status, 200);
  const rev = llamadas.find((l) => l.url.endsWith('/revoke'));
  assert.equal(rev.cuerpo.token, 'rt-ana', 'se revoca el token real');
  const quedan = (await almacen.listar('portal/')).map((b) => b.clave).filter((k) => !k.startsWith('portal/cupos/tel-')); // cupo por número (HMAC, 1 día): no es de la cuenta
  assert.deepEqual(quedan, []);
});

test('portal sin configurar: dice qué falta (nombres, nunca valores) y no deja entrar', async () => {
  const g = process.env.PORTAL_CIFRADO;
  delete process.env.PORTAL_CIFRADO;
  try {
    const yo = await (await pedir('/portal/api/yo')).json();
    assert.equal(yo.configurado, false);
    assert.deepEqual(yo.faltan, ['PORTAL_CIFRADO']);
    assert.equal((await pedir('/portal/google/entrar?para=login')).headers.get('location'), '/portal?aviso=no_configurado');
  } finally { process.env.PORTAL_CIFRADO = g; }
  const p = await pedir('/portal');
  assert.equal(p.status, 200);
  assert.match(p.headers.get('content-security-policy'), /script-src 'self'/);
});

test('auditoría S2: si sacan el correo de la lista de acceso, el vínculo deja de valer por WhatsApp', async () => {
  const enviados = [];
  _usarEnviar(async (m) => { enviados.push(m); });
  const s = await entrar('nuevo@obra.example');
  await post('/portal/api/whatsapp/codigo', s, { telefono: '+56977771111' });
  await post('/portal/api/whatsapp/verificar', s, { codigo: enviados[0].body.match(/\b(\d{6})\b/)[1] });
  const adm = await entrar('admin@obra.example');
  await post('/portal/api/admin/cargo', adm, { usuario: S.idUsuario('nuevo@obra.example'), persona_id: 'P01' });
  assert.equal((await resolverConPortal('whatsapp:+56977771111')).ctx.cargo, 'administrador_obra');
  const antes = process.env.PORTAL_PERMITIDOS;
  process.env.PORTAL_PERMITIDOS = 'otra@obra.example';
  try {
    const r = await resolverConPortal('whatsapp:+56977771111');
    assert.equal(r.ok, false, 'sin acceso al portal ya no tiene el cargo que le dio el admin');
    assert.equal(r.motivo, 'telefono_no_acreditado');
    assert.equal((await pedir('/portal/api/yo', { cookie: s.cookie }).then((x) => x.json())).sesion, null);
  } finally { process.env.PORTAL_PERMITIDOS = antes; }
  // «Sin cargo» explícito: denegado aunque el número esté en WHATSAPP_ACREDITADOS
  _usarEnviar(async (m) => { enviados.push(m); });
  const j = await entrar('jefe@obra.example');
  await post('/portal/api/whatsapp/codigo', j, { telefono: '+56911110003' });
  await post('/portal/api/whatsapp/verificar', j, { codigo: enviados.at(-1).body.match(/\b(\d{6})\b/)[1] });
  await post('/portal/api/admin/cargo', adm, { usuario: S.idUsuario('jefe@obra.example'), persona_id: null });
  assert.equal((await resolverConPortal('whatsapp:+56911110003')).motivo, 'vinculado_sin_cargo');
});

test('auditoría S3: intentos de código en paralelo no pasan de 5 y el teléfono no queda en claro', async () => {
  const enviados = [];
  _usarEnviar(async (m) => { enviados.push(m); });
  const s = await entrar('ana@obra.example');
  await post('/portal/api/whatsapp/codigo', s, { telefono: '+56933334444' });
  const todo = JSON.stringify(await Promise.all((await almacen.listar('portal/')).map((b) => almacen.leer(b.clave))));
  assert.ok(!todo.includes('933334444'), 'el teléfono no queda en claro en el almacén');
  const r = await Promise.all(Array.from({ length: 12 }, () => post('/portal/api/whatsapp/verificar', s, { codigo: '000000' }).then((x) => x.json())));
  assert.ok(r.filter((x) => x.error === 'Código incorrecto.').length <= 5);
});

test('auditoría S3: si el almacén se cuelga, el WhatsApp entrante se atiende igual (tope de 800 ms)', async () => {
  const V = await import('../src/portal/vincular.mjs');
  V._usarLectorVinculo(() => new Promise(() => {})); // el almacén nunca responde
  try {
    const t0 = Date.now();
    const r = await resolverConPortal('whatsapp:+56911110003');
    assert.ok(Date.now() - t0 < 1500);
    assert.equal(r.ok, true, 'sigue con WHATSAPP_ACREDITADOS');
    assert.equal(r.ctx.usuario_portal, undefined);
    V._usarLectorVinculo(() => Promise.reject(new Error('blob caído')));
    assert.equal((await resolverConPortal('whatsapp:+56911110003')).ok, true);
  } finally { V._usarLectorVinculo(null); }
});
