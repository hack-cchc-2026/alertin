// Eventos del módulo (firmware/PROTOCOLO.md v0) que llegan por el puente del PC (USB serie → HTTP).
// Devuelve los mensajes PC → ESP32 que el puente debe escribir en la serie (una línea JSON cada uno).
import { resolverTarjeta } from './pasarela.mjs';
import { responder } from './agente.mjs';
import { log } from './bitacora.mjs';

const TURNO_MS = 30 * 60 * 1000; // 30 min sin uso (personas.json, turnos_ejemplo)
const turnos = new Map();         // modulo → { ctx, abierto, ultimo }
const modulos = new Map();        // modulo → último hola/estado

export const estadoModulos = () => ({
  modulos: Object.fromEntries(modulos),
  turnos: Object.fromEntries([...turnos].map(([m, t]) => [m, { nombre: t.ctx.nombre, cargo: t.ctx.cargo_nombre, obra: t.ctx.obra_nombre, desde: new Date(t.abierto).toISOString() }])),
});

/**
 * Hook pendiente: audio PCM 16 bits / 16 kHz mono (bloques 0xA1) → texto.
 * Hoy el puente transcribe y manda `{"tipo":"consulta","texto":"..."}`. Cuando se conecte un STT, va aquí.
 * @returns {Promise<string|null>}
 */
export async function transcribir(_audioPcm) { return null; }

function turnoVigente(modulo) {
  const t = turnos.get(modulo);
  if (!t) return null;
  if (Date.now() - t.ultimo > TURNO_MS) { turnos.delete(modulo); log('info', `Turno de ${modulo} vencido por inactividad`); return null; }
  t.ultimo = Date.now();
  return t;
}

const conPlazo = (p, ms, alVencer) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(alVencer), ms))]);

export async function eventoModulo(ev = {}) {
  const modulo = String(ev.modulo || 'PANEL').slice(0, 40);
  switch (ev.tipo) {
    case 'hola':
    case 'estado':
      modulos.set(modulo, { ...ev, visto: new Date().toISOString() });
      if (ev.tipo === 'hola') log('info', `Módulo ${modulo} conectado (v${ev.version || '?'}, batería ${ev.bateria_mv || '?'} mV)`, { modulo });
      return { mensajes: ev.tipo === 'hola' ? [{ tipo: 'led', color: 'azul', modo: 'parpadeo' }] : [] };
    case 'error':
      log('error', `Módulo ${modulo}: falla en ${ev.pieza}: ${ev.detalle || ''}`, { modulo });
      return { mensajes: [] };
    case 'tarjeta': {
      const r = resolverTarjeta(ev.uid);
      if (!r.ok) {
        turnos.delete(modulo);
        log('aviso', `Tarjeta ${ev.uid || '(vacía)'} rechazada: ${r.motivo}`, { modulo, turno: false });
        return { mensajes: [{ tipo: 'rol', cargo: null, nombre: null, permitido: false }, { tipo: 'led', color: 'naranjo', modo: 'parpadeo' }], voz: r.texto };
      }
      turnos.set(modulo, { ctx: r.ctx, abierto: Date.now(), ultimo: Date.now() });
      log('ok', `🪪 ${r.ctx.nombre} · ${r.ctx.cargo_nombre} · ${r.ctx.obra_nombre} (módulo ${modulo})`, { modulo, cargo: r.ctx.cargo, cargo_nombre: r.ctx.cargo_nombre, obra: r.ctx.obra_nombre, persona: r.ctx.nombre, turno: true });
      return { mensajes: [{ tipo: 'rol', cargo: r.ctx.cargo_nombre, nombre: r.ctx.nombre, permitido: true }, { tipo: 'led', color: 'azul', modo: 'fijo' }], ctx: { nombre: r.ctx.nombre, cargo: r.ctx.cargo_nombre, obra: r.ctx.obra_nombre } };
    }
    case 'boton':
      if (ev.estado === 'apretado') { log('info', `Botón ${ev.boton} apretado (${modulo})`, { modulo }); return { mensajes: [{ tipo: 'acuse' }] }; }
      return { mensajes: [] };
    case 'audio_fin': {
      const texto = await transcribir(ev.audio);
      if (!texto) return { mensajes: [{ tipo: 'acuse' }], voz: 'Todavía no transcribo audio. Usa el panel de demo.', pendiente: 'transcribir(audio)' };
      return eventoModulo({ ...ev, tipo: 'consulta', texto });
    }
    case 'consulta': {
      const texto = String(ev.texto || '').slice(0, 500).trim();
      const t = turnoVigente(modulo);
      if (!t) return { mensajes: [{ tipo: 'rol', cargo: null, nombre: null, permitido: false }], voz: 'Pasa tu tarjeta primero.' };
      if (!texto) return { mensajes: [{ tipo: 'acuse' }], voz: 'No te escuché. Repite corto.' };
      log('info', `🎙️ ${t.ctx.cargo_nombre} (${ev.boton || 'consulta'}): «${texto}»`, { modulo });
      // Regla 13: nunca silencio. Si tarda más de 5 s, se avisa y la respuesta sigue por WhatsApp.
      const r = await conPlazo(responder(t.ctx, texto, { canal: 'radio' }), 5000, { voz: 'Lo busco y te llega al WhatsApp.', decision: 'en_curso' });
      return { mensajes: [{ tipo: 'acuse' }], voz: r.voz, resultado: r };
    }
    default:
      return { error: `tipo desconocido: ${ev.tipo}` };
  }
}
