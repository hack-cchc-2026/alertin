#!/usr/bin/env node
// Vigía de la demo (T0, 20-dic-2026): saldos, límites y salud de todo lo que puede romper la demo, en una tabla.
// Solo lectura: no envía mensajes, no llama, no compra. Nunca imprime llaves.
//
// Uso:  node software/vigia/vigia.mjs                 una pasada
//       node software/vigia/vigia.mjs --loop 120      cada 120 s, imprime solo lo que cambia
//       node software/vigia/vigia.mjs --json <ruta>   además deja el estado en un JSON
// Llaves: lee VIGIA_ENV (un .env.local del agente) y el entorno. Nada de llaves en el repo (regla 14).
import fs from 'node:fs';

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const LOOP = Number(arg('--loop')) || 0;
const JSON_OUT = arg('--json');

function cargarEnv(ruta) {
  if (!ruta || !fs.existsSync(ruta)) return;
  for (const linea of fs.readFileSync(ruta, 'utf8').split('\n')) {
    const m = linea.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
cargarEnv(process.env.VIGIA_ENV);
const E = (k) => (process.env[k] || '').trim();

const AGENTE = (E('VIGIA_AGENTE_URL') || 'https://alertin-agente.vercel.app').replace(/\/$/, '');
const SITIOS = { agente: `${AGENTE}/salud`, app: 'https://app.alertin.cl', landing: 'https://alertin.cl' };
const NUMERO_OBRA = E('VIGIA_NUMERO') || '+56229144549';
const UMBRAL = { twilio_usd: 10, eleven_pct: 80, openrouter_usd: 2, latencia_ms: 2500 };

const T = (ms = 10_000) => AbortSignal.timeout(ms);
async function pedir(url, opt = {}) {
  const t0 = Date.now();
  const r = await fetch(url, { ...opt, signal: T(opt.ms) });
  const txt = await r.text();
  let j = null; try { j = JSON.parse(txt); } catch { /* no es JSON */ }
  return { status: r.status, ok: r.ok, j, ms: Date.now() - t0, h: r.headers };
}
const fila = (id, color, valor, motivo, plan_b = null) => ({ id, color, valor, motivo, plan_b });
const malo = (id, e, plan_b) => fila(id, 'rojo', '—', e.message || String(e), plan_b);

// ───────── Sondas ─────────
async function twilio() {
  const sid = E('TWILIO_ACCOUNT_SID'), tok = E('TWILIO_AUTH_TOKEN');
  if (!sid || !tok) return [fila('twilio', 'amarillo', '—', 'sin credenciales en este PC (VIGIA_ENV)')];
  const auth = { Authorization: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64') };
  const base = `https://api.twilio.com/2010-04-01/Accounts/${sid}`;
  const out = [];
  try {
    const [cta, bal, nums] = await Promise.all([
      pedir(`${base}.json`, { headers: auth }),
      pedir(`${base}/Balance.json`, { headers: auth }),
      pedir(`${base}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(NUMERO_OBRA)}`, { headers: auth }),
    ]);
    const estado = cta.j?.status;
    out.push(fila('twilio_cuenta', estado === 'active' ? 'verde' : 'rojo', estado || cta.status, estado === 'active' ? 'activa' : 'cuenta no activa', 'Panel de demo: escenas sin envío real'));
    if (bal.ok) {
      const v = Number(bal.j.balance), cur = bal.j.currency;
      out.push(fila('twilio_saldo', v < UMBRAL.twilio_usd / 2 ? 'rojo' : v < UMBRAL.twilio_usd ? 'amarillo' : 'verde', `${v.toFixed(2)} ${cur}`, `umbral ${UMBRAL.twilio_usd} ${cur}`, 'Recargar (Rodrigo) o demo por panel'));
    } else out.push(fila('twilio_saldo', 'amarillo', '—', `saldo no visible (HTTP ${bal.status}, ¿subcuenta?)`));
    const n = nums.j?.incoming_phone_numbers?.[0];
    if (!n) out.push(fila('twilio_numero', 'amarillo', NUMERO_OBRA, 'no visible con estas credenciales (el número vive en otra cuenta/sender); se vigila por agente_whatsapp y agente_llamada'));
    else {
      const voz = String(n.voice_url || ''), sms = String(n.sms_url || '');
      const bien = /alertin-agente\.vercel\.app\/voz\/entrante/.test(voz);
      out.push(fila('twilio_numero', bien ? 'verde' : 'rojo', NUMERO_OBRA, `voz → ${voz.replace(/^https?:\/\//, '').slice(0, 60) || 'vacío'}${sms ? ` · sms → ${sms.replace(/^https?:\/\//, '').slice(0, 40)}` : ''}`, 'Corregir webhook de voz en Twilio (OK de Rodrigo)'));
    }
    // Llamadas fallidas de la última hora
    const desde = new Date(Date.now() - 3600_000).toISOString().slice(0, 19) + 'Z';
    const ll = await pedir(`${base}/Calls.json?StartTime>=${encodeURIComponent(desde)}&PageSize=50`, { headers: auth });
    const calls = ll.j?.calls || [];
    const fallas = calls.filter((c) => ['failed', 'busy', 'no-answer', 'canceled'].includes(c.status)).length;
    out.push(fila('twilio_llamadas_1h', fallas > 2 ? 'rojo' : fallas ? 'amarillo' : 'verde', `${calls.length} llamadas · ${fallas} fallidas`, 'última hora'));
    const msg = await pedir(`${base}/Messages.json?DateSent>=${desde.slice(0, 10)}&PageSize=50`, { headers: auth });
    const ms = msg.j?.messages || [];
    const mfallas = ms.filter((m) => ['failed', 'undelivered'].includes(m.status));
    out.push(fila('twilio_whatsapp_hoy', mfallas.length > 2 ? 'rojo' : mfallas.length ? 'amarillo' : 'verde', `${ms.length} mensajes · ${mfallas.length} fallidos`, mfallas[0] ? `último error ${mfallas[0].error_code}` : 'hoy'));
  } catch (e) { out.push(malo('twilio', e, 'Panel de demo')); }
  return out;
}

async function elevenlabs() {
  const key = E('ELEVENLABS_API_KEY');
  if (!key) return [fila('elevenlabs', 'amarillo', '—', 'sin llave en este PC')];
  const h = { 'xi-api-key': key };
  const out = [];
  try {
    const s = await pedir('https://api.elevenlabs.io/v1/user/subscription', { headers: h });
    if (s.ok) {
      const usado = s.j.character_count, tope = s.j.character_limit, pct = tope ? Math.round((usado / tope) * 100) : 0;
      const reinicio = s.j.next_character_count_reset_unix ? new Date(s.j.next_character_count_reset_unix * 1000).toLocaleDateString('es-CL') : '?';
      out.push(fila('elevenlabs_creditos', pct >= 95 ? 'rojo' : pct >= UMBRAL.eleven_pct ? 'amarillo' : 'verde', `${pct} % (${usado}/${tope})`, `plan ${s.j.tier} · reinicia ${reinicio}`, 'TTS en caché y audios pregrabados de la escena'));
    } else out.push(fila('elevenlabs_creditos', 'amarillo', '—', `HTTP ${s.status} (la llave no puede leer la suscripción)`));
    const ag = E('ELEVENLABS_AGENT_ID');
    if (ag) {
      const c = await pedir(`https://api.elevenlabs.io/v1/convai/conversations?agent_id=${ag}&page_size=30`, { headers: h });
      const conv = (c.j?.conversations || []).filter((x) => Date.now() / 1000 - (x.start_time_unix_secs || 0) < 3 * 3600);
      const mal = conv.filter((x) => x.status === 'failed' || x.call_successful === 'failure');
      const enCurso = conv.filter((x) => x.status === 'in-progress').length;
      out.push(fila('elevenlabs_voz_3h', mal.length ? 'rojo' : 'verde', `${conv.length} conversaciones · ${mal.length} fallidas · ${enCurso} en curso`, mal.length ? 'ver conversación fallida en ElevenLabs (variables dinámicas)' : 'últimas 3 h', 'Si cae: Twilio dice la voz de respaldo; usar escena del panel'));
    }
  } catch (e) { out.push(malo('elevenlabs', e)); }
  return out;
}

async function openrouter() {
  const key = E('OPENROUTER_API_KEY');
  if (!key) return [fila('openrouter', 'amarillo', '—', 'sin llave en este PC (en Vercel es Sensitive); se ve solo vía monitor del agente')];
  try {
    const r = await pedir('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${key}` } });
    const d = r.j?.data || {};
    const resto = d.limit_remaining ?? (d.limit != null ? d.limit - d.usage : null);
    const color = resto == null ? 'verde' : resto < UMBRAL.openrouter_usd / 2 ? 'rojo' : resto < UMBRAL.openrouter_usd ? 'amarillo' : 'verde';
    return [fila('openrouter', r.ok ? color : 'rojo', resto == null ? `sin tope · usado ${Number(d.usage || 0).toFixed(2)} USD` : `${Number(resto).toFixed(2)} USD`, r.ok ? `rate ${d.rate_limit?.requests || '?'}/${d.rate_limit?.interval || '?'}` : `HTTP ${r.status}`, 'Reglas sin modelo (la demo no depende del modelo)')];
  } catch (e) { return [malo('openrouter', e)]; }
}

async function sitios() {
  const out = [];
  await Promise.all(Object.entries(SITIOS).map(async ([id, url]) => {
    try {
      const r = await pedir(url, { redirect: 'follow' });
      const region = (r.h.get('x-vercel-id') || '').split('::')[0];
      out.push(fila(`vercel_${id}`, !r.ok ? 'rojo' : r.ms > UMBRAL.latencia_ms ? 'amarillo' : 'verde', `${r.status} · ${r.ms} ms`, region ? `región ${region}` : url, id === 'agente' ? 'Servidor local con túnel' : 'Capturas en la presentación'));
    } catch (e) { out.push(malo(`vercel_${id}`, e)); }
  }));
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

async function monitorAgente() {
  const tok = E('DEMO_TOKEN');
  if (!tok) return [fila('monitor_agente', 'amarillo', '—', 'sin DEMO_TOKEN en este PC')];
  try {
    const r = await pedir(`${AGENTE}/monitor.json`, { headers: { 'x-alertin-token': tok }, ms: 20_000 });
    if (!r.ok) return [fila('monitor_agente', 'rojo', r.status, 'el monitor del agente no responde')];
    return (r.j.piezas || []).map((p) => {
      // El monitor pinta verde el motor aunque caiga a reglas: aquí se marca amarillo, porque la respuesta cambia de calidad.
      const color = p.id === 'agente' && /→ reglas/.test(p.detalle || '') ? 'amarillo' : p.color;
      return fila(`agente_${p.id}`, color, p.ms != null ? `${p.ms} ms` : '—', `${p.motivo}${p.detalle ? ` · ${p.detalle}` : ''}`, p.plan_b);
    });
  } catch (e) { return [malo('monitor_agente', e)]; }
}

async function supabase() {
  const url = E('NEXT_PUBLIC_SUPABASE_URL') || E('SUPABASE_URL'), anon = E('NEXT_PUBLIC_SUPABASE_ANON_KEY') || E('SUPABASE_ANON_KEY');
  if (!url || !anon) return [fila('supabase', 'amarillo', '—', 'sin URL/anon de la app en este PC (VIGIA_ENV_APP)')];
  try {
    const r = await pedir(`${url.replace(/\/$/, '')}/auth/v1/health`, { headers: { apikey: anon } });
    return [fila('supabase', r.ok ? 'verde' : 'rojo', `${r.status} · ${r.ms} ms`, r.ok ? 'auth responde (no pausado)' : 'pausado o caído', 'Entrar con la sesión ya abierta en el PC de la demo')];
  } catch (e) { return [malo('supabase', e)]; }
}

// ───────── Tabla ─────────
const ICONO = { verde: '🟢', amarillo: '🟡', rojo: '🔴' };
async function pasada() {
  cargarEnv(process.env.VIGIA_ENV_APP);
  const grupos = await Promise.all([sitios(), monitorAgente(), twilio(), elevenlabs(), openrouter(), supabase()]);
  const filas = grupos.flat();
  const peor = filas.some((f) => f.color === 'rojo') ? 'rojo' : filas.some((f) => f.color === 'amarillo') ? 'amarillo' : 'verde';
  return { generado: new Date().toISOString(), global: peor, filas };
}
const linea = (f) => `${ICONO[f.color]} ${f.id.padEnd(26)} ${String(f.valor).padEnd(34)} ${f.motivo}${f.color !== 'verde' && f.plan_b ? `  → plan B: ${f.plan_b}` : ''}`;
const hora = () => new Date().toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour12: false });

let anterior = new Map();
async function ciclo(primera) {
  const est = await pasada();
  if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(est, null, 2));
  if (primera || !LOOP) {
    console.log(`\nVigía Alertín · ${hora()} · global ${ICONO[est.global]} ${est.global}`);
    est.filas.forEach((f) => console.log(linea(f)));
  } else {
    const cambios = est.filas.filter((f) => anterior.get(f.id) !== f.color);
    if (cambios.length) { console.log(`\n${hora()} · cambios (global ${ICONO[est.global]}):`); cambios.forEach((f) => console.log(linea(f))); }
  }
  anterior = new Map(est.filas.map((f) => [f.id, f.color]));
}

await ciclo(true);
if (LOOP) setInterval(() => ciclo(false).catch((e) => console.log(`${hora()} vigía falló: ${e.message}`)), LOOP * 1000);
