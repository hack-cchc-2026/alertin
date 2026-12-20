// Rutas del módulo directo por wifi y de la interfaz de firmware (/firmware). Contrato: docs/arquitectura/FIRMWARE-SERVIDOR.md.
//
// Módulo (token propio en `Authorization: Bearer`, lista MODULOS_TOKENS; el panel también puede, para probar):
//   POST /modulo/telemetria          JSON ≤ 4 KB, máx. 1 por segundo por módulo
//   POST /modulo/evento              lo mismo que el puente (tarjeta, boton, hola, estado, error, consulta), módulo = el del token
//   POST /modulo/audio               WAV o PCM 16 kHz ≤ 15 s; JSON con audio_url, o el WAV directo con `Accept: audio/wav`
//   GET  /modulo/audio/<id>.wav|.pcm un solo uso, vence en 2 min
//   POST /modulo/audio/diferida      consulta guardada sin red (cola cifrada del módulo): contesta por WhatsApp (diferida.mjs)
//   GET  /modulo/frases · /modulo/frases/<id>   frases pregrabadas para la MicroSD del módulo (frases.mjs)
//   GET  /modulo/ping                eco para medir ida y vuelta
// Panel (loopback o DEMO_TOKEN, igual que /demo):
//   GET  /firmware · GET /firmware/api/estado · POST /firmware/api/frecuencia · POST /firmware/api/tts · GET /firmware/api/ping
//   POST /firmware/api/config {modulo, volumen_pct?, plazo_reinicio_s?} · POST /firmware/api/comando {modulo, tipo, param?}  (control.mjs)
//   GET  /firmware/api/audio/<id>.wav (audios de laboratorio, ver lab.mjs) · GET /firmware/api/modulos (resumen por dispositivo)
// Monitor de solo lectura (MONITOR_TOKEN, para incrustar en la plataforma): SOLO los GET de LECTURA_MONITOR; todo lo demás 403.
//   GET /firmware?vista=monitor&modulo=RAD-2 → vista compacta sin nada que escriba, incrustable en app.alertin.cl.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { log } from '../bitacora.mjs';
import { eventoModulo, turnosActivos } from '../modulo.mjs';
import { moduloDeToken, traeBearer, dentroDeFrecuencia, leerCuerpo, modulosPermitidos, ID_MODULO, tarjetaAsignada, aliasTarjeta } from './modulos.mjs';
import { estadoCuota } from '../cuota-elevenlabs.mjs';
import { registrarMuestra, resumen, estadoVersion, listarVersiones, UMBRAL_SIN_SENAL_MS, fijarIntervalo, intervaloDe, cargarRegistro, guardarRegistro } from './telemetria.mjs';
import { leerLab, labActivo, LAB_MS } from './lab.mjs';
import { fijarConfig, pedirComando, respuestaControl, ESQUEMA_CONFIG, COMANDOS } from './control.mjs';
import { EN_NUBE } from '../config.mjs';
import { consultaPorVoz, tomarAudioUnUso, hablar, tono, pcmAWav, MAX_BYTES_AUDIO, ID_AUDIO } from './audio.mjs';
import { cfg } from '../config.mjs';
import { tomarAvisos, ultimoAviso } from '../herramientas/traduccion.mjs';
import { rutaEsquema, ANCESTROS_MONITOR } from './esquema/rutas.mjs';
export { ANCESTROS_MONITOR };
import { consultaDiferida } from './diferida.mjs';
import { listaFrases, fraseWav } from './frases.mjs';
import { subirVersion, listarVersiones as listarOta, desplegar, cancelar, binarioPara, clavePublica, resumenDe, TAM_MAX } from './ota.mjs';

const PAGINA = path.join(import.meta.dirname, 'pagina.html');
const FUENTES = path.join(import.meta.dirname, '..', '..', 'fuentes');
const MAX_TELEMETRIA = 4096;
const tarjetasVistas = new Map(); // modulo → Map(uid → ms)
const json = (res, status, obj, extra = {}) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(JSON.stringify(obj)); };
const wav = (res, buf, extra = {}) => { res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': buf.length, 'Cache-Control': 'no-store', ...extra }); res.end(buf); };
// ── Monitor de solo lectura ──
/** Token del monitor (MONITOR_TOKEN): ≥ 32 caracteres o no hay acceso (fail-closed). Comparación en tiempo constante. */
export function monitorOk(dado) {
  const tok = (process.env.MONITOR_TOKEN || '').trim();
  if (tok.length < 32 || typeof dado !== 'string') return false;
  const a = Buffer.from(dado), b = Buffer.from(tok);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// ?token= solo para ABRIR las páginas (la página lo guarda en sessionStorage y después lo manda en la cabecera).
const ABRIR_MONITOR = new Set(['/firmware', '/firmware/', '/firmware/esquema']);
const esMonitor = (req, url) => monitorOk(req.headers['x-alertin-token']) || (req.method === 'GET' && ABRIR_MONITOR.has(url.pathname) && monitorOk(url.searchParams.get('token')));
/** Lo único que abre el token del monitor: lectura. Sin frecuencia, tts, simular, /modulo/*, /demo/* ni el panel. */
export const LECTURA_MONITOR = (metodo, p) => metodo === 'GET' && (
  ['/firmware', '/firmware/', '/firmware/api/estado', '/firmware/api/ping', '/firmware/api/modulos', '/firmware/api/activos', '/firmware/esquema'].includes(p)
  || p.startsWith('/firmware/esquema/') || /^\/firmware\/api\/audio\/[0-9a-f]{24}\.wav$/.test(p));
// Quién puede incrustar la vista de monitor (ANCESTROS_MONITOR, en esquema/rutas.mjs). La vista normal sigue con 'none'.
const CSP_FIRMWARE = "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob: data:; font-src 'self'; connect-src 'self'";
/** Página /firmware; en vista de monitor el servidor marca <html> (el módulo ya validado) para que no dependa solo del cliente. */
function pagina(monitor, modulo) {
  const html = fs.readFileSync(PAGINA, 'utf8');
  if (!monitor) return html;
  return html.replace('<html lang="es" data-tema="oscuro">', `<html lang="es" data-tema="oscuro" data-vista="monitor"${modulo ? ` data-modulo="${modulo}"` : ''}>`);
}
/** Resumen chico por dispositivo para que la plataforma liste módulos (sin PANEL, que es el del panel). */
export async function resumenModulos() {
  const { modulos } = await resumen();
  return modulos.filter((m) => m.modulo !== 'PANEL').map((m) => ({
    modulo: m.modulo, en_linea: Boolean(m.en_linea), ultima_senal: m.ultima || null, version_firmware: m.version || null,
    estado_version: m.estado_version, wifi_rssi: m.wifi_rssi ?? null, maquina: m.maquina ?? null, ...(m.fuente === 'simulado' ? { simulado: true } : {}),
  }));
}

const base = (req) => cfg.urlPublica || `http://${String(req.headers.host || 'localhost').replace(/[^a-zA-Z0-9.:[\]-]/g, '')}`;

/**
 * Quién habla: el módulo del token, o el panel (local / DEMO_TOKEN) actuando por un módulo (cabecera x-alertin-modulo).
 * → { modulo, panel } | { status, error }
 */
function quien(req, esLocal) {
  const m = moduloDeToken(req);
  if (m) return { modulo: m, panel: false };
  if (traeBearer(req)) return { status: 401, error: 'token de módulo inválido' };
  if (esLocal(req)) {
    const pedido = String(req.headers['x-alertin-modulo'] || 'PANEL').toUpperCase();
    if (!ID_MODULO.test(pedido)) return { status: 400, error: 'x-alertin-modulo inválido' };
    return { modulo: pedido, panel: true };
  }
  return { status: 401, error: 'falta Authorization: Bearer <token del módulo>' };
}

/** ¿Es una ruta de este archivo? Devuelve true si la atendió. */
export async function rutaFirmware(req, res, url, { esLocal, leerJson }) {
  const p = url.pathname, metodo = req.method;
  // Fuente Montserrat (OFL) para la página: pública, como cualquier fuente web.
  if (metodo === 'GET' && /^\/firmware\/fuentes\/Montserrat-(Regular|Bold)\.ttf$/.test(p)) {
    res.writeHead(200, { 'Content-Type': 'font/ttf', 'Cache-Control': 'public, max-age=86400' });
    fs.createReadStream(path.join(FUENTES, path.basename(p))).pipe(res);
    return true;
  }
  // El token del monitor nunca habla como módulo ni como panel (sin él, /modulo/* sigue igual: 401 sin Bearer).
  if (p.startsWith('/modulo/') && !traeBearer(req) && !esLocal(req) && esMonitor(req, url)) return json(res, 403, { error: 'el token del monitor es de solo lectura' }), true;
  if (p.startsWith('/modulo/') && p !== '/modulo/evento') return rutaModulo(req, res, url, esLocal);
  if (p === '/modulo/evento' && traeBearer(req)) {
    // El módulo directo por wifi usa el MISMO contrato que el puente; el módulo es el del token, no el del cuerpo.
    const q = quien(req, () => false);
    if (q.status) return json(res, q.status, { error: q.error }), true;
    const ev = await leerJson(req);
    // Topes por módulo (S3-1): 120 eventos/min, 10 consultas/min y 3 tarjetas DISTINTAS por minuto (probar UIDs al azar).
    const lim = (clave, op) => { const f = dentroDeFrecuencia(clave, op); if (!f.ok) json(res, 429, { error: 'demasiados eventos seguidos', reintentar_ms: f.reintentar_ms }, { 'Retry-After': String(Math.ceil(f.reintentar_ms / 1000)) }); return f.ok; };
    if (!lim(`ev:${q.modulo}`, { ventanaMs: 60_000, max: 120 })) return true;
    if (ev?.tipo === 'consulta' && !lim(`consulta:${q.modulo}`, { ventanaMs: 60_000, max: 10 })) return true;
    if (ev?.tipo === 'tarjeta') {
      const uid = aliasTarjeta(q.modulo, String(ev.uid || '').toUpperCase().slice(0, 20));
      if (ev.uid) ev.uid = uid; // la tarjeta física se traduce a su UID de la obra (el real no sigue adelante)
      const vistas = tarjetasVistas.get(q.modulo) || new Map();
      for (const [u, t] of vistas) if (Date.now() - t > 60_000) vistas.delete(u);
      if (!vistas.has(uid) && vistas.size >= 3) return json(res, 429, { error: 'demasiadas tarjetas distintas en un minuto', reintentar_ms: 60_000 }, { 'Retry-After': '60' }), true;
      vistas.set(uid, Date.now()); tarjetasVistas.set(q.modulo, vistas);
      // Solo tarjetas asignadas a este módulo (S3-3). Rechazo con el mismo formato que una tarjeta revocada.
      if (!tarjetaAsignada(q.modulo, uid)) {
        log('aviso', `Módulo ${q.modulo}: tarjeta no asignada a este módulo, rechazada`, { servicio: 'firmware', modulo: q.modulo });
        await eventoModulo({ modulo: q.modulo, tipo: 'tarjeta', uid: '' }); // cierra cualquier turno abierto
        return json(res, 200, { mensajes: [{ tipo: 'rol', cargo: null, nombre: null, permitido: false }, { tipo: 'led', color: 'naranjo', modo: 'parpadeo' }], voz: 'Esta tarjeta no está asignada a este módulo.' }), true;
      }
    }
    const r = await eventoModulo({ ...ev, modulo: q.modulo, fuente: 'wifi' });   // la tarjeta física ya viene traducida al UID de la obra (arriba)
    json(res, r.error ? 400 : 200, r);
    return true;
  }
  if (p === '/firmware' || p.startsWith('/firmware/')) {
    const panel = esLocal(req), monitor = !panel && esMonitor(req, url);
    if (!panel && !monitor) return json(res, 403, { error: 'solo desde el PC de la demo (o con DEMO_TOKEN)' }), true;
    if (monitor && !LECTURA_MONITOR(metodo, p)) return json(res, 403, { error: 'el token del monitor es de solo lectura' }), true;
    // Vista de monitor: con ?vista=monitor o, siempre, con el token del monitor.
    const vistaMonitor = monitor || url.searchParams.get('vista') === 'monitor';
    if (metodo === 'GET' && (p === '/firmware' || p === '/firmware/')) {
      const mod = String(url.searchParams.get('modulo') || '').toUpperCase();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': `${CSP_FIRMWARE}; ${vistaMonitor ? ANCESTROS_MONITOR : "frame-ancestors 'none'"}` });
      res.end(pagina(vistaMonitor, ID_MODULO.test(mod) ? mod : null));
      return true;
    }
    if (metodo === 'GET' && p === '/firmware/api/modulos') return json(res, 200, { modulos: await resumenModulos() }), true;
    // Quién está activo ahora (organigrama en verde): turnos abiertos por tarjeta y quién recibió el último aviso (90 s).
    if (metodo === 'GET' && p === '/firmware/api/activos') {
      const lista = [...(await resumen()).modulos.map((m) => m.modulo), ...modulosPermitidos(), 'PANEL', 'RAD-2', 'RAD-4'];
      const [activos, av] = await Promise.all([turnosActivos(lista), ultimoAviso()]);
      const aviso = av && Date.now() - av.t < 90_000 ? { nombre: av.para, modulo: av.modulo, idioma: av.idioma, texto_es: av.texto_es, texto: av.texto, t: av.t } : null;
      return json(res, 200, { activos, aviso, ahora: Date.now() }), true;
    }
    if (metodo === 'GET' && p === '/firmware/api/estado' && monitor) {
      // El monitor ve lo del dispositivo; sin cuota de la cuenta, lista de módulos permitidos ni URL base.
      const r = await resumen(), mod = String(url.searchParams.get('modulo') || '').toUpperCase();
      return json(res, 200, { ...r, modulos: ID_MODULO.test(mod) ? r.modulos.filter((m) => m.modulo === mod) : r.modulos, laboratorio: { local: false, audio_entrada: labActivo(), vence_min: LAB_MS / 60000 }, monitor: true }), true;
    }
    if (metodo === 'GET' && p === '/firmware/api/estado') return json(res, 200, { ...(await resumen()), cuota: await estadoCuota(), laboratorio: { local: !EN_NUBE, audio_entrada: labActivo(), vence_min: LAB_MS / 60000 }, permitidos: modulosPermitidos(), control: { config: ESQUEMA_CONFIG, comandos: COMANDOS }, voz: cfg.modo('voz'), stt: cfg.modo('stt'), base: base(req) }), true;
    if (metodo === 'GET' && p === '/firmware/api/ping') return json(res, 200, { ok: true, servidor_ms: Date.now() }), true;
    if (metodo === 'POST' && p === '/firmware/api/frecuencia') {
      const { modulo, intervalo_s } = await leerJson(req);
      const ok = await fijarIntervalo(String(modulo || '').toUpperCase(), Number(intervalo_s));
      return json(res, ok ? 200 : 400, ok ? { ok: true } : { error: 'intervalo_s debe ser 1, 2 o 5' }), true;
    }
    if (metodo === 'POST' && (p === '/firmware/api/config' || p === '/firmware/api/comando')) {
      // Control remoto del módulo (lista cerrada y rangos en control.mjs). Mismo acceso que el resto del panel.
      const { modulo, ...resto } = await leerJson(req);
      const id = String(modulo || '').toUpperCase();
      const o = p.endsWith('/config') ? await fijarConfig(id, resto) : await pedirComando(id, resto);
      const { status = 200, ...cuerpo } = o;
      return json(res, o.ok ? 200 : status, cuerpo, o.status === 429 ? { 'Retry-After': '10' } : {}), true;
    }
    // Actualización remota (ota.mjs). Mismo acceso que el resto del panel; el token del módulo NO sirve aquí.
    if (metodo === 'GET' && p === '/firmware/api/ota') {
      const { modulos } = await resumen();
      return json(res, 200, { clave_configurada: Boolean(clavePublica()), versiones: await listarOta(), despliegues: modulos.filter((m) => m.ota).map((m) => ({ modulo: m.modulo, corre: m.version || null, ...resumenDe(m.ota) })) }), true;
    }
    if (metodo === 'POST' && p === '/firmware/api/ota/subir') {
      // Cuerpo = el .bin tal cual; el manifiesto (.ota.json de firmar_ota.py) va en base64 en la cabecera X-Alertin-Manifiesto.
      let manifiesto, binario;
      try { manifiesto = JSON.parse(Buffer.from(String(req.headers['x-alertin-manifiesto'] || ''), 'base64').toString('utf8')); }
      catch { return json(res, 400, { error: 'falta o es inválida la cabecera X-Alertin-Manifiesto (el .ota.json en base64)' }), true; }
      try { binario = await leerCuerpo(req, TAM_MAX + 1); }
      catch (e) { return json(res, e.status || 400, { error: e.message }), true; }
      const o = await subirVersion(manifiesto, binario);
      const { status = 200, ...cuerpo } = o;
      if (o.ok) log('aviso', `OTA: versión ${o.version} subida${o.ya_estaba ? ' (ya estaba)' : ''}`, { servicio: 'firmware' });
      return json(res, o.ok ? 200 : status, cuerpo), true;
    }
    if (metodo === 'POST' && (p === '/firmware/api/ota/desplegar' || p === '/firmware/api/ota/cancelar')) {
      const { modulo, version, confirmo } = await leerJson(req);
      const id = String(modulo || '').toUpperCase();
      if (!ID_MODULO.test(id)) return json(res, 400, { error: 'módulo inválido' }), true;
      const r = await cargarRegistro(id);
      const o = p.endsWith('/desplegar') ? await desplegar(r, String(version || ''), { confirmo }) : cancelar(r);
      if (o.ok) { await guardarRegistro(r, true, Date.now()); log('aviso', `OTA ${p.endsWith('/desplegar') ? `aprobada v${version}` : 'cancelada'} en ${id}`, { servicio: 'firmware' }); }
      const { status = 200, ...cuerpo } = o;
      return json(res, o.ok ? 200 : status, cuerpo), true;
    }
    // Audio del aviso traducido para el control remoto (solo panel; un solo uso, vence en 2 min).
    const av = p.match(/^\/firmware\/api\/audio-aviso\/([0-9a-f]{32})\.wav$/);
    if (metodo === 'GET' && av && panel) { const b = await tomarAudioUnUso(av[1], null); return b ? wav(res, b) : json(res, 404, { error: 'audio vencido o ya escuchado' }), true; }
    const lab = p.match(/^\/firmware\/api\/audio\/([0-9a-f]{24})\.wav$/);
    if (metodo === 'GET' && lab) { const b = leerLab(lab[1]); return b ? wav(res, b) : json(res, 404, { error: 'audio de prueba vencido (15 min) o no retenido' }), true; }
    if (metodo === 'POST' && p === '/firmware/api/tts') {
      // Probar la voz: el MISMO WAV (PCM 16 kHz) que recibiría la ESP. Sin ElevenLabs: un tono, marcado como simulado.
      const { texto } = await leerJson(req);
      const t = String(texto || '').trim().slice(0, 200);
      if (!t) return json(res, 400, { error: 'falta texto' }), true;
      const v = await hablar(t, { cache: true });
      if (v.ok) return wav(res, v.wav, { 'X-Alertin-Ms-Tts': String(v.ms), 'X-Alertin-Cache': v.cache ? '1' : '0' }), true;
      if (v.simulado) return wav(res, pcmAWav(tono(500)), { 'X-Alertin-Simulado': '1' }), true;
      if (v.cuota) return json(res, 429, { error: v.motivo }), true;
      return json(res, 502, { error: v.motivo }), true;
    }
    if (p === '/firmware/esquema' || p.startsWith('/firmware/esquema/')) { if (rutaEsquema(req, res, p, { incrustable: vistaMonitor })) return true; } // Esquema del módulo: esquema/rutas.mjs
    return json(res, 404, { error: 'ruta desconocida' }), true;
  }
  return false;
}

async function rutaModulo(req, res, url, esLocal) {
  const p = url.pathname, metodo = req.method;
  const q = quien(req, esLocal);
  if (q.status) return json(res, q.status, { error: q.error }), true;
  const { modulo } = q;

  if (metodo === 'GET' && p === '/modulo/ping') return json(res, 200, { ok: true, modulo, servidor_ms: Date.now(), eco: url.searchParams.get('eco')?.slice(0, 20) || null }), true;

  // Avisos para este módulo (demo 4: aviso en el idioma de quien lleva el módulo). Un solo retiro; el audio, un solo uso.
  if (metodo === 'GET' && p === '/modulo/avisos') {
    const f = dentroDeFrecuencia(`avisos:${modulo}`, { ventanaMs: 60_000, max: 150 });
    if (!f.ok) return json(res, 429, { error: 'demasiado seguido', reintentar_ms: f.reintentar_ms }), true;
    return json(res, 200, { modulo, avisos: await tomarAvisos(modulo, { conAudio: url.searchParams.get('audio') === 'b64' }) }), true;
  }

  if (metodo === 'POST' && p === '/modulo/telemetria') {
    const f = dentroDeFrecuencia(`tel:${modulo}`, { minMs: 1000, ventanaMs: 60_000, max: 90 });
    if (!f.ok) return json(res, 429, { error: 'demasiado seguido: máximo 1 por segundo', reintentar_ms: f.reintentar_ms }, { 'Retry-After': String(Math.ceil(f.reintentar_ms / 1000)) }), true;
    let cuerpo;
    try { const b = await leerCuerpo(req, MAX_TELEMETRIA); cuerpo = JSON.parse(b.toString('utf8') || '{}'); }
    catch (e) { return json(res, e.status || 400, { error: e.status ? e.message : 'JSON inválido' }), true; }
    if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return json(res, 400, { error: 'se espera un objeto JSON' }), true;
    // El panel puede «simular módulo» (solo en local): sus datos quedan rotulados como simulados y no registran versiones.
    if (q.panel && EN_NUBE) return json(res, 403, { error: 'simular módulo solo en local' }), true;
    const { registro, desconexion_ms } = await registrarMuestra(modulo, cuerpo, { fuente: q.panel ? 'simulado' : 'wifi' });
    const ultima = (await listarVersiones())[0]?.version || null;
    const control = await respuestaControl(modulo, cuerpo);
    return json(res, 200, {
      ok: true, modulo, servidor_ms: Date.now(), eco_seq: Number.isInteger(cuerpo.seq) ? cuerpo.seq : null,
      intervalo_s: await intervaloDe(modulo), umbral_sin_senal_s: UMBRAL_SIN_SENAL_MS / 1000,
      version_registrada: ultima, estado_version: estadoVersion(registro.version, ultima), avisos: q.panel ? [] : await tomarAvisos(modulo),
      ...(desconexion_ms ? { desconexion_registrada_s: Math.round(desconexion_ms / 1000) } : {}),
      ...control,
    }), true;
  }

  // El firmware aprobado para ESTE módulo: solo la versión de su despliegue vivo, y solo con su propio token (no el del panel).
  const mo = p.match(/^\/modulo\/ota\/([0-9.]{5,11})$/);
  if (metodo === 'GET' && mo) {
    if (q.panel) return json(res, 403, { error: 'el firmware solo se entrega a un módulo con su token' }), true;
    const f = dentroDeFrecuencia(`ota:${modulo}`, { ventanaMs: 600_000, max: 6 });
    if (!f.ok) return json(res, 429, { error: 'demasiadas descargas de firmware', reintentar_ms: f.reintentar_ms }, { 'Retry-After': String(Math.ceil(f.reintentar_ms / 1000)) }), true;
    const r = await cargarRegistro(modulo);
    const b = await binarioPara(r, mo[1]);
    if (!b) return json(res, 403, { error: 'no hay una actualización aprobada con esa versión para este módulo' }), true;
    log('aviso', `OTA: ${modulo} descarga v${mo[1]} (${b.length} bytes)`, { servicio: 'firmware' });
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
    return res.end(b), true;
  }

  if (metodo === 'GET' && p === '/modulo/frases') return json(res, 200, listaFrases()), true;
  const mf = p.match(/^\/modulo\/frases\/([a-z_]{2,20})$/);
  if (metodo === 'GET' && mf) {
    const f = dentroDeFrecuencia(`frases:${modulo}`, { ventanaMs: 600_000, max: 30 });
    if (!f.ok) return json(res, 429, { error: 'demasiadas descargas de frases', reintentar_ms: f.reintentar_ms }), true;
    const r = await fraseWav(mf[1]);
    return r.ok ? (wav(res, r.wav), true) : (json(res, r.status, { error: r.error }), true);
  }

  if (metodo === 'POST' && p === '/modulo/audio/diferida') {
    const f = dentroDeFrecuencia(`dif:${modulo}`, { minMs: q.panel ? 0 : 1500, ventanaMs: 600_000, max: 20 });
    if (!f.ok) return json(res, 429, { error: 'demasiadas consultas diferidas seguidas', reintentar_ms: f.reintentar_ms }, { 'Retry-After': String(Math.ceil(f.reintentar_ms / 1000)) }), true;
    let buf;
    try { buf = await leerCuerpo(req, MAX_BYTES_AUDIO); }
    catch (e) { return json(res, e.status || 400, { error: e.status === 413 ? 'audio demasiado grande' : e.message }), true; }
    const h = req.headers;
    const r = await consultaDiferida(modulo, buf, String(h['content-type'] || ''), {
      id: String(h['x-alertin-id'] || '').toLowerCase(), uid: String(h['x-alertin-tarjeta'] || '').toUpperCase(), edadS: Number(h['x-alertin-edad']),
    });
    return json(res, r.status, r.cuerpo), true;
  }

  if (metodo === 'POST' && p === '/modulo/audio') {
    const f = dentroDeFrecuencia(`audio:${modulo}`, { minMs: q.panel ? 0 : 1500, ventanaMs: 600_000, max: q.panel ? 60 : 40 });
    if (!f.ok) return json(res, 429, { error: 'demasiadas consultas seguidas', reintentar_ms: f.reintentar_ms }, { 'Retry-After': String(Math.ceil(f.reintentar_ms / 1000)) }), true;
    let buf;
    try { buf = await leerCuerpo(req, MAX_BYTES_AUDIO); }
    catch (e) { return json(res, e.status || 400, { error: e.status === 413 ? `audio demasiado grande: el tope es 15 s de PCM 16 kHz (${MAX_BYTES_AUDIO} bytes)` : e.message }), true; }
    // texto_prueba: solo el panel, y solo si la voz a texto está simulada (para ensayar sin créditos).
    const textoPrueba = q.panel ? url.searchParams.get('texto_prueba') : null;
    const directo = /audio\/wav/i.test(String(req.headers.accept || ''));
    const r = await consultaPorVoz(modulo, buf, String(req.headers['content-type'] || ''), { textoPrueba, base: base(req), panel: q.panel, directo });
    if (r.status === 200 && r.wav && directo) {
      // La ESP prefirió el audio directo: el resto va en cabeceras (texto codificado como URI).
      const enc = (s) => encodeURIComponent(String(s ?? '')).slice(0, 1500);
      return wav(res, r.wav, {
        'X-Alertin-Texto-Oido': enc(r.cuerpo.texto_oido), 'X-Alertin-Texto-Respuesta': enc(r.cuerpo.texto_respuesta),
        'X-Alertin-Ms-Stt': String(r.cuerpo.ms_stt), 'X-Alertin-Ms-Agente': String(r.cuerpo.ms_agente), 'X-Alertin-Ms-Tts': String(r.cuerpo.ms_tts), 'X-Alertin-Ms-Total': String(r.cuerpo.ms_total),
        'X-Alertin-Respaldo': r.cuerpo.respaldo ? '1' : '0',
      }), true;
    }
    return json(res, r.status, r.cuerpo), true;
  }

  const m = p.match(/^\/modulo\/audio\/([0-9a-f]{32})\.(wav|pcm)$/);
  if (metodo === 'GET' && m && ID_AUDIO.test(m[1])) {
    const buf = await tomarAudioUnUso(m[1], q.panel ? null : modulo);
    if (!buf) return json(res, 404, { error: 'no existe, ya se usó o venció (2 min)' }), true;
    if (m[2] === 'pcm') { res.writeHead(200, { 'Content-Type': 'audio/L16;rate=16000;channels=1', 'Content-Length': buf.length - 44, 'Cache-Control': 'no-store' }); res.end(buf.subarray(44)); return true; }
    return wav(res, buf), true;
  }
  log('aviso', `Módulo ${modulo}: ${metodo} ${p} no existe`, { servicio: 'firmware' });
  return json(res, 404, { error: 'ruta desconocida' }), true;
}
export const _olvidarTarjetasVistas = () => tarjetasVistas.clear();
