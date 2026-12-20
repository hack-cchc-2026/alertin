#!/usr/bin/env node
// Semáforo en la terminal: lee /monitor.json del servidor (local por defecto) y lo muestra en una pantalla.
//   npm run monitor                                   → http://localhost:<PUERTO>/monitor.json (loopback, sin token)
//   DEMO_TOKEN=… npm run monitor -- --url https://alertin-agente.vercel.app
//   npm run monitor -- --vigilar                      → se repite cada 5 s
// Sale con código 0 si está verde, 1 si amarillo, 2 si rojo (sirve para un chequeo antes de subir al escenario).
const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const base = (arg('--url') || `http://localhost:${process.env.PORT || 8790}`).replace(/\/$/, '');
const EMOJI = { verde: '🟢', amarillo: '🟡', rojo: '🔴' };
const hace = (iso) => { if (!iso) return 'nunca'; const s = Math.round((Date.now() - Date.parse(iso)) / 1000); return s < 60 ? `hace ${s} s` : `hace ${Math.round(s / 60)} min`; };
async function una() {
  try {
    const r = await fetch(`${base}/monitor.json`, { headers: process.env.DEMO_TOKEN ? { 'x-alertin-token': process.env.DEMO_TOKEN } : {}, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}${r.status === 403 ? ' (falta DEMO_TOKEN)' : ''}`);
    const d = await r.json();
    console.log(`\n${EMOJI[d.global]}  ${d.veredicto}   (${base}, ${new Date(d.generado).toLocaleTimeString('es-CL')})\n`);
    for (const p of d.piezas) console.log(`${EMOJI[p.color]} ${p.nombre.padEnd(34)} ${p.motivo.slice(0, 48).padEnd(48)} ${hace(p.ultima)}${p.critica ? '' : '  (no crítica)'}`);
    return { verde: 0, amarillo: 1, rojo: 2 }[d.global];
  } catch (e) { console.log(`🔴 El servidor no responde en ${base}: ${e.message}`); return 2; }
}
if (process.argv.includes('--vigilar')) { for (;;) { console.clear(); await una(); await new Promise((ok) => setTimeout(ok, 5000)); } }
process.exit(await una());
