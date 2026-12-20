// Parte diario (20-dic, demo escena 5): lo arma con lo que Alertín YA registró hoy, sin inventar nada.
//   · consultas del día (bitácora: evento `consulta`), por decisión
//   · alertas del oyente de canal (alertas.jsonl) con lugar y si la llamada salió
//   · propuestas por tarjeta (propuestas.mjs): pendientes y aprobadas
//   · asistencia de EJEMPLO de la obra demo, solo en CONTEO (nunca nombres ni horas: Ley 21.719, minimización)
// Pasa por la pasarela como tipo `parte_diario` (clase C3). Por radio dice las cifras en ≤ 15 palabras; el detalle va al WhatsApp.
// «Reiniciar datos» del panel deja una marca de corte: el parte cuenta solo lo que pasó después (no borra la bitácora).
import fs from 'node:fs';
import path from 'node:path';
import { cfg } from './config.mjs';
import { tipoAlmacen, leerSeguro, escribirSeguro } from './almacen.mjs';
import { registrosRecientes } from './bitacora.mjs';
import { propuestasDeObra } from './propuestas.mjs';
import { ARCHIVO_RESPALDO } from './conectores/asistencia.mjs';

export const COMANDO_PARTE = /\bparte (diario|del d[ií]a)\b|\bresumen del d[ií]a\b|\bc[oó]mo (va|fue|estuvo) el d[ií]a\b/i;
const CLAVE_CORTE = 'demo/corte.json';
const ETIQUETA = { propuesta: 'con propuesta', whatsapp: 'por WhatsApp', respondida: 'respondidas', denegada: 'negadas', sin_fuente: 'sin fuente', aclarar: 'por aclarar', solo_whatsapp: 'por WhatsApp' };

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date()); // AAAA-MM-DD
const diaDe = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(iso));

export async function corteDemo() { return (await leerSeguro(CLAVE_CORTE))?.t || null; }
export async function marcarCorte() { const t = new Date().toISOString(); await escribirSeguro(CLAVE_CORTE, { t }, { ttlDias: 2 }); return t; }

function leerJsonl(nombre) {
  const f = path.join(cfg.dirSalida, nombre);
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).slice(-2000).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

/** Registros de hoy (bitácora y alertas), después del último «Reiniciar datos». */
export async function registrosDeHoy() {
  const corte = await corteDemo();
  const dia = hoy();
  let regs;
  if (tipoAlmacen() === 'nube') regs = (await registrosRecientes(1000).catch(() => []));
  else regs = [...leerJsonl('bitacora.jsonl').map((r) => ({ archivo: 'bitacora', ...r })), ...leerJsonl('alertas.jsonl').map((r) => ({ archivo: 'alertas', ...r }))];
  return regs.filter((r) => r.t && diaDe(r.t) === dia && (!corte || r.t > corte));
}

function asistenciaEjemplo(obra) {
  try {
    const d = JSON.parse(fs.readFileSync(ARCHIVO_RESPALDO, 'utf8'));
    if (d.obra !== obra) return null;
    const total = d.registros.length, presentes = d.registros.filter((x) => x.presente).length;
    return { presentes, total, fuente: 'asistencia de ejemplo de la obra demo' };
  } catch { return null; }
}

/** → { cifras, voz, texto } para la obra de `ctx`. */
export async function parteDiario(ctx) {
  const obra = ctx.obra_id;
  const regs = await registrosDeHoy();
  const corte = await corteDemo();
  const consultas = regs.filter((r) => r.archivo === 'bitacora' && r.evento === 'consulta' && r.obra === obra && r.tipo !== 'parte_diario');
  const alertas = regs.filter((r) => r.archivo === 'alertas' && r.obra === obra);
  const props = (await propuestasDeObra(obra)).filter((p) => diaDe(p.t) === hoy() && (!corte || p.t > corte));
  const porDecision = consultas.reduce((a, r) => ({ ...a, [r.decision]: (a[r.decision] || 0) + 1 }), {});
  const denegadas = porDecision.denegada || 0;
  const llamadasEnt = regs.filter((r) => r.archivo === 'bitacora' && r.evento === 'llamada_entrante' && r.obra === obra);
  const nLlamadas = new Set(llamadasEnt.map((r) => r.llamada || r.t)).size;
  const pendientes = props.filter((p) => p.estado === 'pendiente');
  const aprobadas = props.filter((p) => p.estado === 'aprobada');
  const ajenos = props.reduce((n, p) => n + (p.intentos_ajenos || 0), 0);
  const asis = asistenciaEjemplo(obra);
  const cifras = { consultas: consultas.length, denegadas, alertas: alertas.length, propuestas: props.length, pendientes: pendientes.length, aprobadas: aprobadas.length, aprobaciones_negadas: ajenos, asistencia: asis, llamadas_entrantes: nLlamadas };

  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  const voz = `Hoy: ${plural(consultas.length, 'consulta', 'consultas')}, ${plural(alertas.length, 'alerta', 'alertas')}, ${plural(pendientes.length, 'propuesta pendiente', 'propuestas pendientes')}. Detalle al WhatsApp.`;
  const lineas = [
    `Alertín · Parte diario · ${ctx.obra_nombre} · ${hoy()}`,
    `Consultas: ${consultas.length}${consultas.length ? ` (${Object.entries(porDecision).map(([k, v]) => `${v} ${ETIQUETA[k] || k.replace('_', ' ')}`).join(', ')})` : ''}.`,
    `Alertas del canal: ${alertas.length}${alertas.map((a) => `\n• ${a.lugar || 'sin lugar'} · ${(a.motivos || []).join(', ')} · llamada ${a.llamada ? 'hecha' : 'no salió'}`).join('')}`,
    `Propuestas: ${props.length} (${plural(aprobadas.length, 'aprobada', 'aprobadas')}, ${plural(pendientes.length, 'pendiente', 'pendientes')})${props.map((p) => `\n• ${p.estado === 'aprobada' ? '✔' : '…'} ${p.cargo_nombre}: ${p.resumen}`).join('')}`,
    nLlamadas ? `Llamadas entrantes: ${nLlamadas} (${plural(llamadasEnt.length, 'pedido', 'pedidos')}${llamadasEnt.some((r) => r.decision === 'por_confirmar') ? `, ${llamadasEnt.filter((r) => r.decision === 'por_confirmar').length} con «sí» pedido` : ''}).` : null,
    ajenos ? `Intentos de aprobar con otra tarjeta: ${ajenos} (negados).` : null,
    asis ? `Asistencia: ${asis.presentes} de ${asis.total} con entrada marcada (${asis.fuente}, datos ficticios).` : null,
    'Fuente: bitácora de Alertín de hoy. Sin audio, sin nombres.',
  ].filter(Boolean);
  return { cifras, voz, texto: lineas.join('\n').slice(0, 1500) };
}
