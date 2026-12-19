// Espejo de Alertín en la plataforma de agentes del equipo: vuelca registro/*.jsonl (WhatsApp, llamadas con
// transcripción literal y alertas) en las tablas organizations / channels / contacts / conversations / messages / alerts.
//
// Solo LECTURA desde Alertín hacia el panel: el canal queda «disconnected» con config.espejo = true, así el panel nunca
// responde ni manda nada por este número. Idempotente (cada evento lleva external_id = espejo:<hash>).
//
//   node software/agente/whatsapp/espejo-agents.mjs          → sincroniza
//   node software/agente/whatsapp/espejo-agents.mjs --seco   → muestra cuántos eventos mandaría, sin escribir
//
// Variables (whatsapp/.env o el entorno, nunca en el repo): SUPABASE_ACCESS_TOKEN, AGENTS_PROJECT_REF.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cargarEnv } from './twilio.mjs';

process.chdir(import.meta.dirname); cargarEnv();
const REF = process.env.AGENTS_PROJECT_REF, TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const LOGO = 'https://raw.githubusercontent.com/hack-cchc-2026/alertin/main/software/agente/whatsapp/perfil/alertin-perfil-640.png';
const NUMERO = (process.env.TWILIO_WHATSAPP_FROM || '').replace(/^whatsapp:/, '');

const leer = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const eventos = [...leer('registro/historial.jsonl'), ...leer('registro/conversaciones.jsonl')]
  .filter((e) => e.tel && /^\+\d{8,15}$/.test(e.tel))
  .sort((a, b) => a.ts.localeCompare(b.ts));

const hora = (s) => (s == null ? '' : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`);
function contenido(e) {
  if (e.tipo === 'llamada') {
    const cab = `📞 Llamada ${e.dir === 'entra' ? 'entrante' : 'saliente'}${e.duracion_s ? ` · ${e.duracion_s} s` : ''}${e.alerta ? ` · alerta: ${e.alerta}` : ''}`;
    const turnos = (e.transcripcion || []).map((t) => `[${hora(t.seg)}] ${t.quien === 'Alertín' ? 'Alertín' : 'Persona'}: ${t.texto}`).join('\n');
    return `${cab}\n${turnos}${e.resumen ? `\n\nResumen: ${e.resumen}` : ''}`;
  }
  if (e.tipo === 'alerta' && e.historial) return e.texto;
  if (e.tipo === 'alerta') return `🚨 Alerta${e.canal_radio ? ` (${e.canal_radio})` : ''}${e.hora ? ` · ${e.hora}` : ''}: ${e.texto} · llamada ${typeof e.llamada === 'string' ? 'hecha' : 'no hecha'} · WhatsApp ${e.whatsapp === 'enviado' ? 'enviado' : 'no enviado'}`;
  if (e.tipo === 'audio') return `🎙️ (audio transcrito) ${e.texto}`;
  if (e.tipo === 'plano') return `🗺️ ${e.texto}`;
  if (e.tipo === 'nube') return `☁️ Nube de revisión en ${e.lamina}: ${e.texto}`;
  return e.texto || (e.tipo === 'imagen' ? '📷 Foto' : e.tipo === 'adjunto' ? '📎 Adjunto' : '');
}
// Twilio guarda los mensajes; si un mismo mensaje está en historial y en vivo, gana el de vivo (más rico).
const vistos = new Set();
const filas = [];
for (const e of [...eventos].reverse()) {
  const clave = e.sid || `${e.tipo}:${e.ts}:${e.tel}`;
  if (vistos.has(clave)) continue; vistos.add(clave);
  const sale = e.dir === 'sale';
  filas.push({
    ext: 'espejo:' + crypto.createHash('sha256').update(clave).digest('hex').slice(0, 32),
    ts: e.ts, tel: e.tel, nombre: e.nombre || '', cargo: e.cargo || '',
    direction: sale ? 'outbound' : 'inbound', sender: sale ? 'bot' : 'contact',
    tipo: e.tipo === 'llamada' || e.tipo === 'alerta' ? 'note' : e.tipo === 'audio' ? 'audio' : ['imagen', 'plano', 'nube', 'adjunto'].includes(e.tipo) ? 'image' : 'text',
    status: e.estado === 'undelivered' || e.estado === 'failed' ? 'failed' : 'sent',
    content: contenido(e).slice(0, 8000), alerta: e.tipo === 'alerta', canal: e.canal,
  });
}
filas.reverse();
if (process.argv.includes('--seco')) { console.log(`${filas.length} eventos para ${new Set(filas.map((f) => f.tel)).size} contactos`); process.exit(0); }
if (!REF || !TOKEN) { console.error('Faltan AGENTS_PROJECT_REF o SUPABASE_ACCESS_TOKEN'); process.exit(1); }

const datos = JSON.stringify(filas);
let tag = 'e'; while (datos.includes(`$${tag}$`)) tag += 'x';
const marca = JSON.stringify({ logo_url: LOGO, isotipo_url: LOGO, color_primario: '#FFB551', color_acento: '#FFD39A', nombre_corto: 'Alertín' });
const sql = `
begin;
insert into public.organizations (name, slug, is_client, brand_color, logo_url, marca)
  values ('Alertín', 'alertin', true, '#FFB551', '${LOGO}', '${marca}'::jsonb)
  on conflict (slug) do update set logo_url = excluded.logo_url, marca = excluded.marca, brand_color = excluded.brand_color;
insert into public.channels (org_id, type, display_name, phone_number, status, config)
  select o.id, 'whatsapp', 'Alertín · WhatsApp (espejo)', '${NUMERO}', 'disconnected', '{"espejo": true, "origen": "bot propio de Alertín"}'::jsonb
  from public.organizations o where o.slug = 'alertin'
  and not exists (select 1 from public.channels c where c.org_id = o.id and c.config->>'espejo' = 'true');
create temp table ev on commit drop as select * from jsonb_to_recordset($${tag}$${datos}$${tag}$::jsonb)
  as x(ext text, ts timestamptz, tel text, nombre text, cargo text, direction text, sender text, tipo text, status text, content text, alerta boolean, canal text);
insert into public.contacts (org_id, name, phone, external_id, avatar_url, metadata)
  select distinct on (ev.tel) o.id, coalesce(nullif(ev.nombre, ''), 'Visitante ' || right(ev.tel, 4)), ev.tel, ev.tel, null,
         jsonb_build_object('cargo', nullif(ev.cargo, ''), 'origen', 'alertin')
  from ev, public.organizations o where o.slug = 'alertin'
  and not exists (select 1 from public.contacts c where c.org_id = o.id and c.phone = ev.tel)
  order by ev.tel, (ev.nombre <> '') desc;
update public.contacts c set name = coalesce(nullif(x.nombre, ''), c.name), metadata = c.metadata || jsonb_build_object('cargo', nullif(x.cargo, ''))
  from (select distinct on (tel) tel, nombre, cargo from ev where nombre <> '' order by tel, ts desc) x, public.organizations o
  where o.slug = 'alertin' and c.org_id = o.id and c.phone = x.tel;
insert into public.conversations (org_id, channel_id, contact_id, status, mode)
  select o.id, ch.id, c.id, 'open', 'bot'
  from public.organizations o
  join public.channels ch on ch.org_id = o.id and ch.config->>'espejo' = 'true'
  join public.contacts c on c.org_id = o.id
  where o.slug = 'alertin' and c.phone in (select tel from ev)
  and not exists (select 1 from public.conversations v where v.org_id = o.id and v.contact_id = c.id);
insert into public.messages (org_id, conversation_id, direction, sender_type, content, message_type, external_id, status, created_at)
  select o.id, v.id, ev.direction, ev.sender, ev.content, ev.tipo, ev.ext, ev.status, ev.ts
  from ev
  join public.organizations o on o.slug = 'alertin'
  join public.contacts c on c.org_id = o.id and c.phone = ev.tel
  join public.conversations v on v.org_id = o.id and v.contact_id = c.id
  where not exists (select 1 from public.messages m where m.org_id = o.id and m.external_id = ev.ext);
insert into public.alerts (org_id, conversation_id, level, title, body, created_at)
  select o.id, v.id, 'urgent', 'Alerta de obra · ' || coalesce(nullif(split_part(ev.content, ':', 1), ''), 'Alertín'), ev.content, ev.ts
  from ev
  join public.organizations o on o.slug = 'alertin'
  join public.contacts c on c.org_id = o.id and c.phone = ev.tel
  join public.conversations v on v.org_id = o.id and v.contact_id = c.id
  where ev.alerta and not exists (select 1 from public.alerts a where a.org_id = o.id and a.body = ev.content and a.created_at = ev.ts);
update public.conversations v set last_message_at = m.created_at, last_message_preview = left(m.content, 140)
  from (select distinct on (conversation_id) conversation_id, created_at, content from public.messages
        where org_id = (select id from public.organizations where slug = 'alertin') order by conversation_id, created_at desc) m
  where v.id = m.conversation_id;
commit;
select (select count(*) from public.contacts c join public.organizations o on o.id = c.org_id where o.slug = 'alertin') contactos,
       (select count(*) from public.messages m join public.organizations o on o.id = m.org_id where o.slug = 'alertin') mensajes,
       (select count(*) from public.alerts a join public.organizations o on o.id = a.org_id where o.slug = 'alertin') alertas;`;

const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
  method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: sql }), signal: AbortSignal.timeout(30000),
});
const out = await res.text();
if (!res.ok) { console.error('Agents', res.status, out.slice(0, 400)); process.exit(1); }
console.log('espejo ok', out.slice(0, 200));
