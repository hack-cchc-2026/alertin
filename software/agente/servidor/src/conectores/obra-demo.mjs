// Respaldo LOCAL del proyecto demo de la obra CCHC (FICTICIO): datos/proyecto-demo/proyecto-demo.json, generado por su
// generar.py. Lo usa el agente cuando la plataforma de planos (o la de asistencia) no responde, y lo dice («respaldo»).
// Mismas preguntas que la API: revisión de una lámina, incidencias, calidad y avance por piso, y dotación del día
// (conteo por cargo, sin nombres). Solo lectura. La voz sale corta; el detalle va al WhatsApp.
import fs from 'node:fs';
import path from 'node:path';
import { DIR_DATOS } from '../datos.mjs';

export const ARCHIVO_PROYECTO = path.join(DIR_DATOS, 'proyecto-demo', 'proyecto-demo.json');
let cache;
export const proyecto = () => (cache ||= JSON.parse(fs.readFileSync(ARCHIVO_PROYECTO, 'utf8')));

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fechaDicha = (f) => { const m = String(f || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${Number(m[3])} de ${MESES[Number(m[2]) - 1]}` : ''; };
/** Piso del agente (-1, 8) → código del proyecto (S01, P08). */
export const codigoPiso = (piso) => (piso == null ? null : piso < 0 ? `S${String(-piso).padStart(2, '0')}` : `P${String(piso).padStart(2, '0')}`);
export const nombrePiso = (piso) => (piso == null ? 'La obra' : piso < 0 ? `Subterráneo ${-piso}` : `Piso ${piso}`);
const pisoDeCodigo = (c) => (/^S\d+$/.test(c) ? -Number(c.slice(1)) : /^P\d+$/.test(c) ? Number(c.slice(1)) : null);
const FUENTE = 'proyecto demo (respaldo local, ficticio)';

/** Revisión vigente de una lámina. → { ok, voz, detalle, codigo, revision, fecha } */
export function revisionLocal(codigo) {
  const l = proyecto().laminas.find((x) => x.codigo === String(codigo || '').toUpperCase());
  if (!l) return { ok: false, motivo: 'no_encontrada' };
  const hist = l.revisiones.map((r) => `${r.revision} (${fechaDicha(r.fecha)}${r.estado === 'reemplazada' ? ', reemplazada' : ''})`).join(' → ');
  return {
    ok: true, codigo: l.codigo, revision: l.revision_vigente, fecha: l.fecha_vigente, fuente: FUENTE,
    voz: `La ${l.codigo} está en la revisión ${l.revision_vigente}, del ${fechaDicha(l.fecha_vigente)}.`,
    detalle: `Lámina ${l.codigo} · ${l.titulo}: vigente rev. ${l.revision_vigente} del ${fechaDicha(l.fecha_vigente)} (${l.emitida_por}). Historial: ${hist}.${l.nota ? ` ${l.nota}` : ''}`,
  };
}

/** Incidencias abiertas (y cerradas) de un piso o de la obra. */
export function incidenciasLocal(piso) {
  const cod = codigoPiso(piso);
  const de = proyecto().incidencias.filter((i) => !cod || i.piso === cod);
  const abiertas = de.filter((i) => i.estado === 'abierta'), cerradas = de.filter((i) => i.estado !== 'abierta');
  const orden = { critica: 0, alta: 1, media: 2, baja: 3 };
  const peor = [...abiertas].sort((a, b) => orden[a.prioridad] - orden[b.prioridad])[0];
  const voz = !abiertas.length ? `${nombrePiso(piso)}: sin incidencias abiertas.`
    : `${nombrePiso(piso)}: ${abiertas.length} incidencias abiertas${peor && orden[peor.prioridad] <= 1 ? `, una ${peor.prioridad}: ${peor.titulo.toLowerCase()}` : ''}.`;
  const detalle = `${nombrePiso(piso)} · incidencias abiertas: ${abiertas.map((i) => `${i.id} ${i.titulo} (${i.prioridad}, ${i.responsable})`).join('; ') || 'ninguna'}. Cerradas: ${cerradas.map((i) => `${i.id} ${i.titulo}`).join('; ') || 'ninguna'}.`;
  return { ok: true, voz, detalle, abiertas: abiertas.length, fuente: FUENTE };
}

/** Protocolos, inspecciones y no conformidades de un piso o de la obra. */
export function calidadLocal(piso) {
  const cod = codigoPiso(piso), c = proyecto().calidad;
  const prot = c.protocolos.filter((p) => !cod || p.piso === cod);
  const nc = c.no_conformidades.filter((n) => (!cod || n.piso === cod) && n.estado === 'abierta');
  const cuenta = (e) => prot.filter((p) => p.estado === e).length;
  const partes = [cuenta('aprobado') && `${cuenta('aprobado')} protocolos aprobados`, cuenta('rechazado') && `${cuenta('rechazado')} rechazado`, cuenta('programado') && `${cuenta('programado')} programado`].filter(Boolean);
  const voz = `${nombrePiso(piso)}: ${partes.join(', ') || 'sin protocolos'}. ${nc.length ? `${nc.length} no conformidad abierta.` : 'Sin no conformidades abiertas.'}`;
  const detalle = `${nombrePiso(piso)} · calidad: ${prot.map((p) => `${p.id} ${p.titulo}: ${p.estado.replace(/_/g, ' ')}${p.obs ? ` (${p.obs})` : ''}`).join('; ')}. No conformidades abiertas: ${nc.map((n) => `${n.id} ${n.titulo}, plazo ${fechaDicha(n.plazo)}`).join('; ') || 'ninguna'}.`;
  return { ok: true, voz, detalle, fuente: FUENTE };
}

/** Avance por partida de un piso (null si el piso no tiene partidas en el proyecto). */
export function avanceLocal(piso) {
  const cod = codigoPiso(piso);
  const filas = proyecto().avance.filter((a) => a.piso === cod);
  if (!filas.length) return { ok: false, motivo: 'sin_dato' };
  const corto = (a) => `${a.nombre.replace(/ de losa y vigas$/, '').replace(/ y extracción$/, '').toLowerCase()} ${a.real_pct} %${a.atraso ? ' atrasado' : ''}`;
  const enCurso = filas.filter((a) => a.real_pct < 100);
  return {
    ok: true, fuente: FUENTE,
    voz: `${nombrePiso(piso)}: ${(enCurso.length ? enCurso : filas).slice(0, 3).map(corto).join(', ')}.`,
    detalle: `${nombrePiso(piso)} · avance al ${fechaDicha(filas[0].fecha)}: ${filas.map((a) => `${a.partida} ${a.nombre} ${a.real_pct} % (programado ${a.programado_pct} %)`).join('; ')}.`,
  };
}

/** Día de dotación: `fecha` o ALERTIN_DEMO_FECHA o hoy en Chile; sin datos → la jornada de la demo, y lo dice. */
export function diaDotacion(fecha = null, ahora = Date.now()) {
  const p = proyecto();
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(ahora));
  const pedida = fecha || (process.env.ALERTIN_DEMO_FECHA || '').trim() || hoy;
  const d = p.dotacion.find((x) => x.fecha === pedida);
  return d ? { ...d, de_la_demo: false } : { ...p.dotacion.find((x) => x.fecha === p.ficha.fecha_demo), de_la_demo: true };
}

/** Voz y detalle de una dotación (de la plataforma o local). Sin nombres. */
export function textoDotacion(d) {
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const dia = DIAS[new Date(`${d.fecha}T12:00:00Z`).getUTCDay()];
  const cuando = d.de_la_demo ? `En la jornada del ${dia} ${fechaDicha(d.fecha)}` : 'Hoy';
  if (d.jornada === 'sin_faena' || !d.total) return { voz: `${cuando} no hay faena: nadie marcó entrada.`, detalle: `${cuando} (${dia}) no hay faena en la obra.` };
  const top = [...d.por_cargo].filter((c) => c.presentes > 0).sort((a, b) => b.presentes - a.presentes);
  return {
    voz: `${cuando} hay ${d.total} personas en obra${d.antes_de_las_8 != null ? `, ${d.antes_de_las_8} antes de las ocho` : ''}.`,
    detalle: `${cuando} (${dia} ${fechaDicha(d.fecha)}${d.jornada === 'extraordinaria_hormigonado' ? ', jornada extraordinaria de hormigonado' : ''}): ${d.total} personas en obra${d.contratada ? ` de ${d.contratada} contratadas` : ''}. Por cargo: ${top.map((c) => `${c.cargo} ${c.presentes}`).join(', ')}. Conteo del control de acceso, sin nombres.`,
  };
}
