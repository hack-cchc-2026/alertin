// Carga en registro/historial.jsonl lo que ya pasó antes del registro en vivo: mensajes de WhatsApp (Twilio) y
// llamadas con transcripción (ElevenLabs). Se corre a mano una vez; no toca nada, solo lee.
//   node software/agente/whatsapp/historial.mjs
import fs from 'node:fs';
import path from 'node:path';
import { cargarEnv } from './twilio.mjs';

process.chdir(import.meta.dirname); cargarEnv();
const sid = process.env.TWILIO_ACCOUNT_SID, de = process.env.TWILIO_WHATSAPP_FROM;
const auth = { Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64') };
const personas = (() => { try { return JSON.parse(fs.readFileSync('personas.local.json', 'utf8')); } catch { return {}; } })();
const tel = (t) => String(t || '').replace(/^whatsapp:/, '');
const out = [];
let url = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json?PageSize=200`;
while (url) {
  const j = await (await fetch(url, { headers: auth })).json();
  for (const m of j.messages || []) {
    if (m.from !== de && m.to !== de) continue;
    const entra = m.to === de, t = tel(entra ? m.from : m.to), per = personas[t];
    out.push({ ts: new Date(m.date_created).toISOString(), canal: 'whatsapp', dir: entra ? 'entra' : 'sale', tel: t, nombre: per?.nombre || '', cargo: per?.cargo || 'visitante',
      tipo: !entra && /^🚨 Alerta de Alertín/.test(m.body || '') ? 'alerta' : Number(m.num_media) > 0 ? (entra ? 'adjunto' : 'plano') : 'texto', texto: m.body || '', estado: m.status, error: m.error_code, sid: m.sid, historial: true });
  }
  url = j.next_page_uri ? `https://api.twilio.com${j.next_page_uri}` : null;
}
const conv = await (await fetch(`https://api.elevenlabs.io/v1/convai/conversations?agent_id=${process.env.ELEVENLABS_AGENT_ID || 'agent_6701ma63sfahe1ws4sbag1xbt1nv'}&page_size=100`, { headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY } })).json();
for (const c of conv.conversations || []) {
  const d = await (await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${c.conversation_id}`, { headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY } })).json();
  const turnos = (d.transcript || []).filter((t) => t.message).map((t) => ({ quien: t.role === 'agent' ? 'Alertín' : 'persona', texto: t.message, seg: t.time_in_call_secs }));
  if (!turnos.length) continue;
  const ph = d.metadata?.phone_call || {};
  out.push({ ts: new Date((c.start_time_unix_secs || 0) * 1000).toISOString(), canal: d.metadata?.phone_call ? 'llamada' : 'web', dir: ph.direction === 'inbound' ? 'entra' : 'sale',
    tel: ph.external_number || '', tipo: 'llamada', conversacion: c.conversation_id, duracion_s: c.call_duration_secs, transcripcion: turnos, resumen: d.analysis?.transcript_summary || '', historial: true });
}
out.sort((a, b) => a.ts.localeCompare(b.ts));
fs.mkdirSync('registro', { recursive: true });
fs.writeFileSync('registro/historial.jsonl', out.map((e) => JSON.stringify(e)).join('\n') + '\n', { mode: 0o600 });
console.log(`${out.length} eventos: ${out.filter((e) => e.tipo !== 'llamada').length} mensajes, ${out.filter((e) => e.tipo === 'llamada').length} llamadas`);
