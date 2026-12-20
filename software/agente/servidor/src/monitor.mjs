// Semáforo /monitor: ¿puede salir la demo? Una fila por pieza con verde, amarillo o rojo y la última vez que respondió.
//   verde    = real y respondiendo (sonda o actividad reciente sin error)
//   amarillo = funciona con plan B (simulado / respaldo) o sin señal reciente
//   rojo     = falló la última vez, o la sonda no responde
// Solo SONDAS DE LECTURA (GET /salud, estado de la plataforma BIM, cuenta de Twilio): nunca llama, envía ni escribe.
// La actividad se toma del bus de la bitácora (lo que el servidor ya registra), sin tocar las herramientas.
import { cfg, EN_NUBE } from './config.mjs';
import { bus, historial } from './bitacora.mjs';
import { estadoModulos } from './modulo.mjs';
import { resumen as resumenFirmware } from './firmware/telemetria.mjs';
import { bimEstado } from './conectores/bim.mjs';
import { vozLista } from './voz.mjs';
import { estadoPilares } from './planos-bim.mjs';
import { almacen, leerSeguro } from './almacen.mjs';

/** Cuántas personas tienen su Gmail conectado y sano en el portal (sin correos ni nombres: solo el número). */
export async function gmailsPortal() {
  try {
    const claves = (await almacen.listar('portal/usuarios/')).map((x) => x.clave).filter((k) => k.endsWith('/google.json'));
    const gs = await Promise.all(claves.slice(0, 50).map((k) => leerSeguro(k).catch(() => null)));
    return gs.filter((g) => g?.gmail && g?.sobre && !g?.error).length;
  } catch { return 0; }
}

export const NUBE_URL = () => (process.env.MONITOR_NUBE_URL || 'https://alertin-agente.vercel.app').replace(/\/$/, '');
export const PLATAFORMA_URL = () => (process.env.MONITOR_PLATAFORMA_URL || 'https://app.alertin.cl').replace(/\/$/, '');
const SONDA_MS = 3000, CACHE_MS = 20_000, MODULO_FRESCO_MS = 60_000;
const ORDEN = { verde: 0, amarillo: 1, rojo: 2 };

// ───────── Actividad (del bus de la bitácora) ─────────
const actividad = new Map(); // pieza → { ok: iso, error: iso, texto }
const PIEZA_DE = { whatsapp: 'whatsapp', llamada: 'llamada', voz: 'llamada', bim: 'bim', planos: 'bim', correo: 'correo', claude: 'cerebro', libre: 'cerebro' };
export function anotarActividad(e) {
  const pieza = e.modulo && !e.servicio ? 'modulo' : PIEZA_DE[e.servicio];
  if (!pieza) return;
  const a = actividad.get(pieza) || {};
  if (e.nivel === 'error') Object.assign(a, { error: e.t, texto: String(e.texto).replace(/«[^»]*»/g, '«…»').slice(0, 140) });
  else if (['ok', 'accion', 'info'].includes(e.nivel)) a.ok = e.t;
  actividad.set(pieza, a);
}
for (const e of historial()) anotarActividad(e);
bus.on('log', anotarActividad);
// Llamadas entrantes (voz-herramientas.mjs): las últimas, sin texto de lo pedido (solo cargo, decisión y hora).
const entrantes = [];
export function anotarEntrante(e) {
  if (!e?.llamada_entrante) return;
  entrantes.push({ t: e.t, cargo: e.cargo || 'no acreditado', decision: e.decision || 'inicio' });
  if (entrantes.length > 20) entrantes.shift();
}
for (const e of historial()) anotarEntrante(e);
bus.on('log', anotarEntrante);
export const ultimasEntrantes = () => entrantes.slice(-5).reverse();
export const _olvidarActividad = () => actividad.clear();

// ───────── Sondas (de lectura, con caché) ─────────
const cache = new Map();
async function sonda(id, fn) {
  const c = cache.get(id);
  if (c && Date.now() - c.t < CACHE_MS) return c.r;
  const t0 = Date.now();
  let r;
  try { r = await Promise.race([fn(), new Promise((_, mal) => { const t = setTimeout(() => mal(new Error(`sin respuesta en ${SONDA_MS} ms`)), SONDA_MS); t.unref?.(); })]); } catch (e) { r = { ok: false, error: e.message }; }
  r = { ...r, ms: r.ms ?? Date.now() - t0, en: new Date().toISOString() };
  cache.set(id, { t: Date.now(), r });
  return r;
}
const getOk = (url, fetchImpl) => async () => { const res = await fetchImpl(url, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(SONDA_MS) }); await res.arrayBuffer().catch(() => {}); return { ok: res.status < 400, status: res.status, error: res.status < 400 ? null : `HTTP ${res.status}` }; };
// Con DEMO_TOKEN prueba una ruta protegida (/estado): /salud es pública y sale verde aunque falte el token.
const nubeConToken = (fetchImpl) => async () => {
  const tok = (process.env.DEMO_TOKEN || '').trim();
  if (!tok) return { ...(await getOk(`${NUBE_URL()}/salud`, fetchImpl)()), detalle: 'solo /salud (sin DEMO_TOKEN en este PC)' };
  const res = await fetchImpl(`${NUBE_URL()}/estado`, { headers: { 'x-alertin-token': tok }, signal: AbortSignal.timeout(SONDA_MS) });
  await res.arrayBuffer().catch(() => {});
  return { ok: res.status === 200, status: res.status, error: res.status === 200 ? null : res.status === 403 ? 'responde, pero rechaza el DEMO_TOKEN de este PC' : `HTTP ${res.status}` };
};
async function twilioCuenta(fetchImpl) {
  const sid = (process.env.TWILIO_ACCOUNT_SID || '').trim(), tok = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  if (!sid || !tok) return { ok: false, error: 'faltan credenciales' };
  const res = await fetchImpl(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}.json`, { headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64') }, signal: AbortSignal.timeout(SONDA_MS) });
  const j = await res.json().catch(() => ({}));
  return { ok: res.ok && j.status === 'active', status: res.status, error: res.ok ? (j.status === 'active' ? null : `cuenta ${j.status}`) : `HTTP ${res.status}` };
}
export const _olvidarSondas = () => cache.clear();

// ───────── Reglas del color ─────────
const masNuevo = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
/** Color desde modo + sonda + actividad. Exportada para probarla sola. */
export function colorDe({ modo = 'real', sonda: s = null, act = {} } = {}) {
  if (s && !s.ok) return { color: 'rojo', motivo: s.error || 'no responde' };
  if (act.error && (!act.ok || act.error > act.ok)) return { color: 'rojo', motivo: act.texto || 'falló la última vez' };
  if (modo !== 'real') return { color: 'amarillo', motivo: `${modo}: funciona con plan B` };
  return { color: 'verde', motivo: 'responde' };
}
const fila = (id, nombre, { modo, sonda: s, act, detalle, ultima, critica = true, plan_b, entrantes }) => {
  const c = colorDe({ modo, sonda: s, act });
  return { id, nombre, ...c, modo, critica, detalle: detalle || null, plan_b: plan_b || null, ultima: masNuevo(s?.ok ? s.en : null, masNuevo(act?.ok, ultima || null)), ms: s?.ms ?? null, ...(entrantes ? { entrantes } : {}) };
};

/** Estado completo. probar=false no hace red (para pruebas o una vista rápida). */
export async function estadoMonitor({ probar = true, fetchImpl = fetch } = {}) {
  const e = cfg.estado();
  const A = (p) => actividad.get(p) || {};
  const nada = async () => null;
  const [nube, plataforma, bim, twilio, firmware, pil] = await Promise.all([
    probar && !EN_NUBE ? sonda('nube', nubeConToken(fetchImpl)) : nada(),
    probar ? sonda('plataforma', getOk(PLATAFORMA_URL(), fetchImpl)) : nada(),
    probar && e.bim === 'real' ? sonda('bim', bimEstado) : nada(),
    probar && e.whatsapp === 'real' && process.env.TWILIO_AUTH_TOKEN ? sonda('twilio', () => twilioCuenta(fetchImpl)) : nada(),
    resumenFirmware().catch(() => ({ modulos: [] })),
    sonda('pilares', estadoPilares), // lectura del almacén de esta instancia (catálogo de plantas y pilares.json)
  ]);

  // Módulo: el último «hola/estado» por el puente o la telemetría por wifi.
  const vistos = [...Object.values(estadoModulos().modulos || {}).map((m) => m.visto), ...(firmware.modulos || []).map((m) => (m.ultima_ms ? new Date(m.ultima_ms).toISOString() : null))].filter(Boolean).sort();
  const ultimoModulo = masNuevo(vistos.at(-1) || null, A('modulo').ok);
  const silencio = ultimoModulo ? Date.now() - Date.parse(ultimoModulo) : null;
  const modulo = {
    id: 'modulo', nombre: 'Módulo de cintura', critica: true, modo: 'real', ultima: ultimoModulo, ms: null,
    ...(silencio == null ? { color: 'amarillo', motivo: 'sin señal: la demo va por el panel' } : silencio <= MODULO_FRESCO_MS ? { color: 'verde', motivo: 'en línea' } : { color: 'amarillo', motivo: `sin señal hace ${Math.round(silencio / 1000)} s` }),
    detalle: `${(firmware.modulos || []).length} módulo(s) con telemetría`, plan_b: 'Panel de demo: cada caso se dispara a mano',
  };

  const nGmail = await gmailsPortal();
  const piezas = [
    fila('agente', `Agente ${EN_NUBE ? 'en la nube (esta instancia)' : 'local (este PC)'}`, { modo: 'real', detalle: `motor ${e.motor === 'claude' && e.claude !== 'real' ? 'claude → reglas (sin llave del modelo)' : e.motor} · ${e.entorno || (EN_NUBE ? 'nube' : 'PC')}`, ultima: new Date().toISOString(), plan_b: 'Reglas sin red: la demo no depende del modelo' }),
    EN_NUBE ? null : fila('nube', 'Agente en la nube', { modo: 'real', sonda: nube, detalle: `${NUBE_URL().replace(/^https?:\/\//, '')}${nube?.detalle ? ` · ${nube.detalle}` : ''}`, plan_b: 'Servidor local con túnel' }),
    fila('whatsapp', 'WhatsApp (Twilio)', { modo: e.whatsapp, sonda: twilio, act: A('whatsapp'), detalle: e.whatsapp === 'real' ? 'número de la obra' : 'mensajes a salida/whatsapp', plan_b: 'Panel muestra el mensaje; escena animada' }),
    fila('llamada', 'Llamadas (alerta y entrante)', { modo: vozLista() ? 'real' : e.llamada, act: A('llamada'), detalle: `${vozLista() ? 'conversacional (Twilio + agente de voz)' : `modo ${e.llamada}`}${entrantes.length ? ` · última entrante ${new Date(entrantes.at(-1).t).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' })} · ${String(entrantes.at(-1).cargo).replace(/_/g, ' ')} → ${entrantes.at(-1).decision}` : ''}`, entrantes: ultimasEntrantes(), plan_b: 'Botón «llamar ahora» del panel; audio de la escena 9' }),
    fila('bim', 'Plataforma de planos (BIM)', { modo: e.bim, sonda: bim, act: A('bim'), detalle: bim?.permisos ? `lectura ${bim.permisos.lectura ? 'sí' : 'no'} · anotar ${bim.permisos.escritura ? 'sí' : 'no'}` : null, plan_b: 'Lámina local S01 rev. R03 y anotación en el PC' }),
    fila('plataforma', 'Plataforma web (app)', { modo: 'real', sonda: plataforma, detalle: PLATAFORMA_URL().replace(/^https?:\/\//, ''), critica: false, plan_b: 'Capturas en la presentación' }),
    { ...fila('pilares', 'Catálogo de pilares (nubes rojas)', { modo: pil?.ok ? 'real' : 'sin catálogo', detalle: pil?.ok ? `${pil.plantas} plantas · ${pil.pilares} pilares en ${pil.niveles} niveles` : pil?.motivo || pil?.error || null, critica: false, plan_b: 'npm run subir-planos-bim; sin catálogo Alertín lo dice y no marca nada' }), ...(pil && !pil.ok && !pil.error ? { motivo: pil.motivo } : {}) },
    // «En vivo» solo si el portal lo confirma: ≥1 persona con su Gmail conectado y sin error (pedido de T3/T0, 20-dic).
    fila('correo', 'Borradores de correo', { modo: nGmail ? 'real' : e.correo, act: A('correo'), detalle: nGmail ? `Gmail de ${nGmail} persona${nGmail === 1 ? '' : 's'} (portal)` : e.correo === 'real' ? 'Gmail de la obra' : 'archivo .eml en salida/correos', critica: false, plan_b: 'Borrador .eml + aviso por WhatsApp' }),
    modulo,
  ].filter(Boolean);

  const criticas = piezas.filter((p) => p.critica);
  const peor = criticas.reduce((m, p) => (ORDEN[p.color] > ORDEN[m] ? p.color : m), 'verde');
  const veredicto = { verde: 'La demo puede salir en vivo.', amarillo: 'Sale con plan B en las piezas amarillas.', rojo: 'No sale en vivo: usar plan B o escenas animadas en lo rojo.' }[peor];
  return { generado: new Date().toISOString(), global: peor, veredicto, piezas };
}
