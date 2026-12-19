// Portal de Alertín · rutas HTTP (/portal…). Mismo servidor y mismo despliegue que el agente; sin base de datos nueva.
//   GET  /portal                    página (entrar con Google, mis conexiones, admin)
//   GET  /portal/google/entrar      ?para=login|gmail|drive → Google (state + PKCE + nonce en cookie firmada de 10 min)
//   GET  /portal/google/callback    canje del código; login → sesión; gmail/drive → refresh token cifrado
//   GET  /portal/api/yo             estado de la sesión y de las conexiones (sin tokens)
//   POST /portal/api/…              acciones, todas con cabecera x-csrf (ver sesion.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { cfg } from '../config.mjs';
import { log } from '../bitacora.mjs';
import { enviarWhatsApp } from '../../../whatsapp/twilio.mjs';
import { preparados } from '../conectores/preparados.mjs';
import * as S from './sesion.mjs';
import * as G from './google.mjs';
import * as A from './almacen-portal.mjs';
import * as V from './vincular.mjs';

const DIR = import.meta.dirname;
const FUENTES = path.resolve(DIR, '..', '..', 'fuentes');
const LOGOS = new Set(fs.readdirSync(path.join(DIR, 'logos')).filter((f) => f.endsWith('.png')));
const LOGO_DE = { procore: 'procore', 'aps-acc': 'autodesk-aps-acc', 'calidad-cloud': 'calidad-cloud', onstageobra: 'onstageobra', kraaft: 'kraaft', catenda: 'catenda', 'ifc-bcf': 'ifc-bcf', dalux: 'dalux', iconstruye: 'iconstruye', sap: 'sap', 'excel-sharepoint': 'ms-project-excel' };
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

let enviar = (m) => enviarWhatsApp(m);
let enviarDePrueba = false;
/** Para pruebas: reemplaza el envío de WhatsApp del código. */
export function _usarEnviar(f) { enviar = f || ((m) => enviarWhatsApp(m)); enviarDePrueba = Boolean(f); }

const cabeceras = (extra = {}) => ({ 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': CSP, 'Strict-Transport-Security': 'max-age=31536000', ...extra });
const json = (res, status, obj, extra = {}) => { res.writeHead(status, cabeceras({ 'Content-Type': 'application/json; charset=utf-8', ...extra })); res.end(JSON.stringify(obj)); };
const redirigir = (res, a, cookies = []) => { res.writeHead(302, cabeceras({ Location: a, 'Set-Cookie': cookies })); res.end(); };
function estatico(res, file, tipo, cache = 'no-store') {
  if (!fs.existsSync(file)) return json(res, 404, { error: 'no existe' });
  res.writeHead(200, cabeceras({ 'Content-Type': tipo, 'Cache-Control': cache }));
  res.end(fs.readFileSync(file));
}
function leerJson(req) {
  return new Promise((ok, mal) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 8 * 1024) { mal(Object.assign(new Error('cuerpo muy grande'), { status: 413 })); req.destroy(); } });
    req.on('end', () => { try { ok(d ? JSON.parse(d) : {}); } catch { mal(Object.assign(new Error('JSON inválido'), { status: 400 })); } });
    req.on('error', mal);
  });
}

/** Lo que ve cada usuario de sus conexiones (nunca tokens). */
async function conexiones(s) {
  const g = (await A.leerGoogle(s.usuario)) || {};
  const tel = await A.leerTelefonoDe(s.usuario);
  const v = tel?.clave ? await A.leerVinculo(tel.clave) : null;
  const sols = {};
  for (const c of preparados()) { const x = await A.leerSolicitud(s.usuario, c.id); if (x) sols[c.id] = x.fecha; }
  return {
    gmail: { conectado: Boolean(g.gmail && g.sobre), desde: g.gmail ? g.actualizado : null, error: g.error || null },
    drive: { conectado: Boolean(g.drive && g.sobre), carpeta: g.carpeta ? { nombre: g.carpeta.nombre } : null, error: g.error || null },
    whatsapp: {
      vinculado: Boolean(tel?.clave && v?.usuario === s.usuario), telefono: tel?.enmascarado || null,
      cargo: v?.persona_id ? V.cargoDe(v.persona_id) : null, numero_alertin: (process.env.TWILIO_WHATSAPP_FROM || '').replace(/^whatsapp:/, '') || null,
      disponible: cfg.modo('whatsapp') === 'real',
    },
    llamada: { conectado: cfg.modo('llamada') === 'real', numero_alertin: (process.env.TWILIO_VOICE_FROM || '') || null, conversacional: cfg.modo('voz_conversacional') === 'real' },
    bim: { modo: cfg.modo('bim'), obra: cfg.bimObra },
    otros: preparados().map((c) => ({ id: c.id, nombre: c.nombre, categoria: c.categoria, logo: LOGO_DE[c.id] && LOGOS.has(`${LOGO_DE[c.id]}.png`) ? `/portal/logos/${LOGO_DE[c.id]}.png` : null, acceso: c.acceso?.auth || null, solicitado: sols[c.id] || null })),
  };
}

async function vistaAdmin() {
  const usuarios = [];
  for (const u of await A.listarUsuarios()) {
    const p = await A.leerPerfil(u); if (!p) continue;
    const g = (await A.leerGoogle(u)) || {};
    const tel = await A.leerTelefonoDe(u);
    const v = tel?.clave ? await A.leerVinculo(tel.clave) : null;
    usuarios.push({
      usuario: u, email: p.email, nombre: p.nombre, admin: S.esAdmin(p.email), primer_ingreso: p.primer, ultimo_ingreso: p.ultimo,
      gmail: Boolean(g.gmail && g.sobre), drive: Boolean(g.drive && g.sobre), carpeta: g.carpeta?.nombre || null, error_google: g.error || null,
      telefono: v?.usuario === u ? tel.enmascarado : null, cargo: v?.usuario === u && v.persona_id ? V.cargoDe(v.persona_id) : null, cargo_por: v?.cargo_por || null,
    });
  }
  const sols = await A.listarSolicitudes();
  const correo = new Map(usuarios.map((x) => [x.usuario, x.email]));
  return { usuarios, solicitudes: sols.map((x) => ({ conector: x.conector, nombre: x.nombre, fecha: x.fecha, email: correo.get(x.usuario) || '(cuenta borrada)' })), cargos: V.cargosAsignables() };
}

export async function rutaPortal(req, res, url) {
  const p = url.pathname.replace(/\/+$/, '') || '/portal';
  const m = req.method;
  // ── estáticos ──
  if (m === 'GET' && p === '/portal') return estatico(res, path.join(DIR, 'pagina.html'), 'text/html; charset=utf-8');
  if (m === 'GET' && p === '/portal/portal.js') return estatico(res, path.join(DIR, 'portal.js'), 'text/javascript; charset=utf-8');
  if (m === 'GET' && p === '/portal/portal.css') return estatico(res, path.join(DIR, 'portal.css'), 'text/css; charset=utf-8');
  if (m === 'GET' && p.startsWith('/portal/logos/')) {
    const f = p.slice(14);
    return LOGOS.has(f) ? estatico(res, path.join(DIR, 'logos', f), 'image/png', 'public, max-age=86400') : json(res, 404, { error: 'no existe' });
  }
  if (m === 'GET' && /^\/portal\/fuentes\/Montserrat-(Regular|Bold)\.ttf$/.test(p)) return estatico(res, path.join(FUENTES, p.slice(16)), 'font/ttf', 'public, max-age=86400');

  const listo = S.portalListo();
  let s = listo ? S.sesionDe(req) : null;
  // Una cookie de una cuenta ya borrada no sirve (la sesión es sin estado; el perfil es la marca de cuenta viva).
  if (s && p.startsWith('/portal/api/') && !(await A.leerPerfil(s.usuario))) s = null;

  // ── Google ──
  if (m === 'GET' && p === '/portal/google/entrar') {
    if (!listo) return redirigir(res, '/portal?aviso=no_configurado');
    const para = url.searchParams.get('para') || 'login';
    if (!['login', 'gmail', 'drive'].includes(para)) return redirigir(res, '/portal');
    if (para !== 'login' && !s) return redirigir(res, '/portal?aviso=entra_primero');
    const o = { typ: 'oauth', st: S.aleatorio(), v: S.aleatorio(48), no: S.aleatorio(), para, u: s?.usuario || null, exp: Math.floor(Date.now() / 1000) + S.DURACION_OAUTH_S };
    const destino = G.urlAutorizacion({ proposito: para, state: o.st, verificador: o.v, nonce: o.no, email: s?.email });
    return redirigir(res, destino, [S.cookie(S.COOKIE_OAUTH, S.firmar(o), { maxAge: S.DURACION_OAUTH_S, ruta: '/portal/google' })]);
  }
  if (m === 'GET' && p === '/portal/google/callback') {
    const limpiar = S.borrarCookie(S.COOKIE_OAUTH, '/portal/google');
    if (!listo) return redirigir(res, '/portal?aviso=no_configurado', [limpiar]);
    const o = S.verificar(S.leerCookies(req)[S.COOKIE_OAUTH], 'oauth');
    const state = url.searchParams.get('state'), code = url.searchParams.get('code');
    if (!o || !state || state !== o.st) { log('aviso', 'Portal: callback de Google con state inválido o vencido', { servicio: 'portal' }); return redirigir(res, '/portal?aviso=state', [limpiar]); }
    if (url.searchParams.get('error') || !code) return redirigir(res, '/portal?aviso=cancelado', [limpiar]);
    try {
      const r = await G.canjearCodigo({ code, verificador: o.v, nonce: o.no });
      if (o.para === 'login') {
        if (!S.permitido(r.email)) { log('aviso', 'Portal: ingreso rechazado (correo fuera de la lista de acceso)', { servicio: 'portal' }); return redirigir(res, '/portal?aviso=sin_acceso', [limpiar]); }
        const u = S.idUsuario(r.email);
        const previo = await A.leerPerfil(u);
        await A.guardarPerfil(u, { email: r.email, nombre: r.nombre, primer: previo?.primer || new Date().toISOString(), ultimo: new Date().toISOString() });
        log('ok', `Portal: ingreso con Google${S.esAdmin(r.email) ? ' (admin)' : ''}`, { servicio: 'portal' });
        return redirigir(res, '/portal', [limpiar, S.cookie(S.COOKIE_SESION, S.crearSesion(r), { maxAge: S.DURACION_SESION_S })]);
      }
      // gmail / drive: tiene que ser la misma cuenta de la sesión con la que se empezó
      if (!s || s.usuario !== o.u || S.idUsuario(r.email) !== s.usuario) return redirigir(res, '/portal?aviso=otra_cuenta', [limpiar]);
      await G.guardarConexion(s.usuario, { refresh: r.refresh, scopes: r.scopes, servicio: o.para });
      log('ok', `Portal: ${o.para === 'gmail' ? 'Gmail' : 'Drive'} conectado por un usuario`, { servicio: 'portal' });
      return redirigir(res, `/portal?ok=${o.para}`, [limpiar]);
    } catch (e) {
      log('aviso', `Portal: Google falló (${e.publico ? 'permiso' : e.message})`, { servicio: 'portal' });
      return redirigir(res, `/portal?aviso=${e.publico ? 'permiso' : 'google'}`, [limpiar]);
    }
  }

  // ── API ──
  if (m === 'GET' && p === '/portal/api/yo') {
    if (!listo) return json(res, 200, { configurado: false, faltan: S.faltantes() });
    if (!s) return json(res, 200, { configurado: true, sesion: null });
    return json(res, 200, { configurado: true, sesion: { email: s.email, nombre: s.nombre, admin: s.admin }, csrf: s.csrf, conexiones: await conexiones(s) });
  }
  if (!p.startsWith('/portal/api/') || m !== 'POST' && !(m === 'GET' && p === '/portal/api/admin')) return json(res, 404, { error: 'ruta desconocida' });
  if (!listo) return json(res, 503, { error: 'El portal no está configurado.' });
  if (!s) return json(res, 401, { error: 'Entra con Google.' });
  if (m === 'POST' && !S.csrfOk(req, s)) return json(res, 403, { error: 'Sesión vencida o petición de otro sitio. Recarga la página.' });
  const b = m === 'POST' ? await leerJson(req) : {};

  switch (p) {
    case '/portal/api/salir':
      return json(res, 200, { ok: true }, { 'Set-Cookie': S.borrarCookie(S.COOKIE_SESION) });
    case '/portal/api/gmail/probar': {
      const token = await G.tokenDeUsuario(s.usuario, 'gmail').catch(() => null);
      if (!token) return json(res, 400, { error: 'Gmail no está conectado (o Google revocó el permiso).' });
      const raw = G.eml({ de: s.email, para: s.email, asunto: 'Prueba de Alertín', cuerpo: 'Este es un borrador de prueba creado por Alertín desde el portal.\r\n\r\nAlertín solo crea borradores: nunca envía. Puedes borrarlo.' });
      try { await G.borradorEnGmail(token, raw); } catch (e) { return json(res, 502, { error: `Gmail no aceptó el borrador (${e.message.split(':')[0]}).` }); }
      return json(res, 200, { ok: true, link: G.LINK_BORRADORES });
    }
    case '/portal/api/google/desconectar': {
      const r = await G.desconectar(s.usuario);
      log('info', `Portal: Google desconectado por un usuario (revocado: ${r.revocado ? 'sí' : 'no'})`, { servicio: 'portal' });
      return json(res, 200, { ok: true, revocado: r.revocado });
    }
    case '/portal/api/drive/carpeta': {
      const id = G.idCarpeta(b.carpeta);
      if (!id) return json(res, 400, { error: 'Pega el enlace de una carpeta de Drive (…/folders/…) o su ID.' });
      const token = await G.tokenDeUsuario(s.usuario, 'drive').catch(() => null);
      if (!token) return json(res, 400, { error: 'Primero conecta Drive.' });
      try {
        const c = await G.validarCarpeta(token, id);
        const g = await A.leerGoogle(s.usuario);
        await A.guardarGoogle(s.usuario, { ...g, carpeta: c });
        return json(res, 200, { ok: true, carpeta: { nombre: c.nombre } });
      } catch (e) {
        return json(res, 400, { error: e.publico ? e.message : e.status === 404 ? 'No encontré esa carpeta con tu cuenta.' : 'Drive no respondió. Intenta de nuevo.' });
      }
    }
    case '/portal/api/drive/probar': {
      const g = await A.leerGoogle(s.usuario);
      if (!g?.carpeta?.id) return json(res, 400, { error: 'Elige primero una carpeta.' });
      const token = await G.tokenDeUsuario(s.usuario, 'drive').catch(() => null);
      if (!token) return json(res, 400, { error: 'Drive no está conectado (o Google revocó el permiso).' });
      try { return json(res, 200, { ok: true, archivos: await G.listarCarpeta(token, g.carpeta.id, 5) }); }
      catch { return json(res, 502, { error: 'Drive no respondió. Intenta de nuevo.' }); }
    }
    case '/portal/api/whatsapp/codigo': {
      if (cfg.modo('whatsapp') !== 'real' && !enviarDePrueba) return json(res, 503, { error: 'El WhatsApp de Alertín no está configurado en este servidor.' });
      const r = await V.pedirCodigo(s.usuario, b.telefono, { enviar });
      log(r.ok ? 'info' : 'aviso', `Portal: código de WhatsApp ${r.ok ? 'enviado' : `no enviado (${r.status})`}`, { servicio: 'portal' });
      return r.ok ? json(res, 200, r) : json(res, r.status, { error: r.error });
    }
    case '/portal/api/whatsapp/verificar': {
      const r = await V.verificarCodigo(s.usuario, String(b.codigo || '').trim());
      if (r.ok) log('ok', 'Portal: WhatsApp vinculado a una cuenta', { servicio: 'portal' });
      return r.ok ? json(res, 200, r) : json(res, r.status, { error: r.error });
    }
    case '/portal/api/whatsapp/desvincular':
      return json(res, 200, await V.desvincular(s.usuario));
    case '/portal/api/solicitar': {
      const c = preparados().find((x) => x.id === b.conector);
      if (!c) return json(res, 400, { error: 'Conector desconocido.' });
      const fecha = new Date().toISOString();
      await A.guardarSolicitud(s.usuario, c.id, { usuario: s.usuario, conector: c.id, nombre: c.nombre, fecha });
      log('info', `Portal: solicitud de conexión a ${c.nombre}`, { servicio: 'portal' });
      return json(res, 200, { ok: true, fecha });
    }
    case '/portal/api/cuenta/borrar': {
      const r = await G.desconectar(s.usuario);
      await A.borrarTodo(s.usuario);
      log('info', 'Portal: un usuario borró su cuenta (Ley 21.719)', { servicio: 'portal' });
      return json(res, 200, { ok: true, revocado: r.revocado }, { 'Set-Cookie': S.borrarCookie(S.COOKIE_SESION) });
    }
  }
  // ── admin ──
  if (!s.admin) return json(res, 403, { error: 'Solo administradores.' });
  if (p === '/portal/api/admin') return json(res, 200, await vistaAdmin());
  if (p === '/portal/api/admin/cargo') {
    if (!/^[0-9a-f]{64}$/.test(String(b.usuario))) return json(res, 400, { error: 'Usuario inválido.' });
    const r = await V.asignarCargo(b.usuario, b.persona_id || null, s.usuario);
    if (r.ok) log('info', `Portal: admin asignó cargo ${r.cargo?.cargo_nombre || '(ninguno)'} a un teléfono vinculado`, { servicio: 'portal' });
    return r.ok ? json(res, 200, r) : json(res, r.status, { error: r.error });
  }
  if (p === '/portal/api/admin/desvincular') {
    if (!/^[0-9a-f]{64}$/.test(String(b.usuario))) return json(res, 400, { error: 'Usuario inválido.' });
    log('info', 'Portal: admin desvinculó un teléfono', { servicio: 'portal' });
    return json(res, 200, await V.desvincular(b.usuario));
  }
  return json(res, 404, { error: 'ruta desconocida' });
}
