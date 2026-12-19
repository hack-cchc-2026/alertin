// Oyente de canal (regla 8): solo canales DECLARADOS en la obra, solo genera alertas, guarda solo la transcripción
// del tramo que disparó la alerta (nunca audio; los tramos sin alerta no se guardan).
import { datos, obraDemo } from './datos.mjs';
import { clasificarGravedad } from './clasificar.mjs';
import { alertarAdministrador } from './agente.mjs';
import { log, guardarJsonl } from './bitacora.mjs';
import { registrarTurno } from './conversaciones.mjs';

const DEDUPE_MS = 60 * 1000;
const recientes = new Map(); // canal+motivos → hora
/** Panel «Reiniciar datos»: olvida qué alertas ya sonaron (la siguiente vuelve a llamar). */
export function reiniciarCanal() { recientes.clear(); }

export async function transcripcionCanal({ canal, texto, forzar = false } = {}) {
  const t0 = Date.now();
  const def = datos().canales.canales.find((c) => c.id === canal && c.declarado);
  if (!def) { log('aviso', `Canal «${canal}» no declarado en la obra: no se escucha`); return { ok: false, status: 403, error: 'canal no declarado' }; }
  const obraId = def.obra_id === 'A' && obraDemo() ? obraDemo() : def.obra_id;
  const obra = datos().personas.obras.find((o) => o.id === obraId);
  const tramo = String(texto || '').slice(0, 500).trim();
  const g = clasificarGravedad(tramo);
  if (!g.grave) { log('info', `${def.nombre}: tramo sin alerta (no se guarda)`); return { ok: true, grave: false, ms: Date.now() - t0 }; }

  const clave = `${canal}|${g.motivos.join(',')}`;
  if (!forzar && recientes.has(clave) && Date.now() - recientes.get(clave) < DEDUPE_MS) {
    log('info', `${def.nombre}: misma alerta hace menos de 1 min, no se repite la llamada`);
    return { ok: true, grave: true, repetida: true, motivos: g.motivos, ms: Date.now() - t0 };
  }
  recientes.set(clave, Date.now());
  log('aviso', `🚨 ${def.nombre}: ${g.etiquetas.join(' + ')}${g.lugar.texto ? ` · ${g.lugar.texto}` : ''}`, { canal, grave: true });
  const llamada = await alertarAdministrador(obra.id, obra.nombre, { origen: `en el ${def.nombre.split(' (')[0].toLowerCase()}`, etiquetas: g.etiquetas, lugar: g.lugar.texto });
  const ms = Date.now() - t0;
  registrarTurno({ canal: 'canal', quien: { nombre: def.nombre.split(' (')[0], cargo: 'Canal de radio' }, pregunta: tramo,
    respuesta: `Alerta: ${g.etiquetas.join(' + ')}${g.lugar.texto ? ` en ${g.lugar.texto}` : ''}. Llamé al administrador de obra.`, acciones: [llamada.ok ? { herramienta: 'llamada.hacer', modo: llamada.modo } : { herramienta: 'llamada.hacer', ok: false }] });
  guardarJsonl('alertas.jsonl', { origen: 'oyente_canal', canal, obra: obra.id, transcripcion: tramo, motivos: g.motivos, lugar: g.lugar.texto, llamada: llamada.ok, modo: llamada.modo, ms });
  log(ms <= 10000 ? 'ok' : 'aviso', `Alerta → llamada en ${(ms / 1000).toFixed(1)} s (meta ≤ 10 s)`, { canal });
  return { ok: true, grave: true, motivos: g.motivos, etiquetas: g.etiquetas, lugar: g.lugar.texto, llamada, ms };
}
