// Eventos del agente para el Resumen: funciones PURAS (se prueban con `npm test`, eventos.test.ts).
// Formato: docs/arquitectura/CONTRATO-EVENTOS.md §3 (lo define T0 con T1). La lectura con red está en agente-servidor.ts.
// Reglas: sin audio (8), sin montos ni datos personales (5 y 15). Lo que no calza con el contrato se descarta.

export const TIPOS = ['tarjeta', 'consulta', 'alerta', 'propuesta', 'borrador', 'whatsapp', 'llamada', 'anotacion', 'aviso_idioma'] as const;
export const CANALES = ['radio', 'whatsapp', 'llamada_entrante', 'llamada_saliente', 'panel', 'terminal'] as const;
export type TipoEvento = (typeof TIPOS)[number];
export type CanalEvento = (typeof CANALES)[number];

export type Evento = {
  id: string;
  t: string;
  tipo: TipoEvento;
  canal: CanalEvento | null;
  quien: { persona_id: string | null; nombre: string; cargo: string | null; modulo: string | null } | null;
  titulo: string;
  detalle: string | null;
  fuente: string | null;
  estado: 'ok' | 'pendiente' | 'error';
  severidad: 'info' | 'aviso' | 'critica' | null;
  adjunto: { tipo: string; url: string | null; miniatura: string | null } | null;
  borrador: { para: string; asunto: string; gmail_url: string | null } | null;
  propuesta: { codigo: string | null; texto: string; espera: string | null } | null;
  derivado?: boolean;   // lo armó la app (p. ej. tarjeta vista en /firmware/api/activos), no vino de /eventos
};

export const MAX_EVENTOS = 200;
/** «Rodrigo Requena» y «rodrigo» son la misma persona: el agente puede mandar solo el nombre. */
export const primerNombre = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
const txt = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const de = <T extends string>(v: unknown, lista: readonly T[]) => (lista.includes(v as T) ? (v as T) : null);

/** Solo https y solo hosts permitidos: nada de rutas relativas, javascript:, data:, http plano ni otros dominios. */
export function urlSegura(v: unknown, hosts: (h: string) => boolean): string | null {
  const s = txt(v, 2000);
  if (!s || /[\\\u0000-\u001f]/.test(s)) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && hosts(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}
// «Abrir en Gmail» abre solo Gmail. Las miniaturas, solo el Blob de Vercel o el servidor del agente.
export const esGmail = (h: string) => h === 'mail.google.com';
export const esAlmacen = (h: string) => h.endsWith('.blob.vercel-storage.com') || h === 'alertin-agente.vercel.app';

/** Respuesta de GET /eventos ({ eventos } o arreglo) → lista limpia del más viejo al más nuevo. */
export function normalizarEventos(json: unknown): Evento[] {
  const o = obj(json);
  const lista = Array.isArray(json) ? json : Array.isArray(o?.eventos) ? (o!.eventos as unknown[]) : [];
  const vistos = new Set<string>();
  const out: Evento[] = [];
  for (const x of lista.slice(-500)) {
    const r = obj(x);
    if (!r) continue;
    const id = txt(r.id, 80), t = txt(r.t, 40), tipo = de(r.tipo, TIPOS);
    if (!id || !t || !tipo || Number.isNaN(Date.parse(t)) || vistos.has(id)) continue;
    const q = obj(r.quien), a = obj(r.adjunto), b = obj(r.borrador), p = obj(r.propuesta);
    const titulo = txt(r.titulo, 80) ?? (p ? txt(p.texto, 80) : null) ?? (b ? txt(b.asunto, 80) : null);
    if (!titulo) continue;
    vistos.add(id);
    out.push({
      id, t: new Date(t).toISOString(), tipo, titulo,
      canal: de(r.canal, CANALES),
      quien: q && txt(q.nombre, 60) ? { persona_id: txt(q.persona_id, 16), nombre: txt(q.nombre, 60)!, cargo: txt(q.cargo, 40), modulo: txt(q.modulo, 16) } : null,
      detalle: txt(r.detalle, 280),
      fuente: txt(r.fuente, 80),
      estado: de(r.estado, ['ok', 'pendiente', 'error'] as const) ?? 'ok',
      severidad: de(r.severidad, ['info', 'aviso', 'critica'] as const),
      adjunto: a ? { tipo: txt(a.tipo, 20) ?? 'archivo', url: urlSegura(a.url_firmada ?? a.url, esAlmacen), miniatura: urlSegura(a.miniatura, esAlmacen) } : null,
      borrador: b && txt(b.para, 120) ? { para: txt(b.para, 120)!, asunto: txt(b.asunto, 160) ?? '(sin asunto)', gmail_url: urlSegura(b.gmail_url, esGmail) } : null,
      propuesta: p && txt(p.texto, 280) ? { codigo: txt(p.codigo, 40), texto: txt(p.texto, 280)!, espera: txt(p.espera, 120) } : null,
    });
  }
  return out.sort((x, y) => x.t.localeCompare(y.t));
}

/** Junta lo que ya había con lo nuevo (sin duplicar) y deja los últimos 200. Un evento real reemplaza al derivado igual. */
export function juntarEventos(antes: Evento[], nuevos: Evento[]): Evento[] {
  const porId = new Map(antes.map((e) => [e.id, e]));
  for (const e of nuevos) porId.set(e.id, e);
  let lista = [...porId.values()];
  const reales = lista.filter((e) => e.tipo === 'tarjeta' && !e.derivado);
  lista = lista.filter((e) => !(e.derivado && e.tipo === 'tarjeta' && reales.some((r) =>
    primerNombre(r.quien?.nombre) === primerNombre(e.quien?.nombre) && Math.abs(Date.parse(r.t) - Date.parse(e.t)) < 90_000)));
  return lista.sort((x, y) => x.t.localeCompare(y.t)).slice(-MAX_EVENTOS);
}

/**
 * Tarjetas nuevas vistas en /firmware/api/activos → eventos «tarjeta validada» (derivados).
 * `antes` son los nodos que ya estaban activos en la lectura anterior; solo los que aparecen generan evento.
 */
export function tarjetasNuevas(
  antes: Set<string>,
  activos: { nodo: string; modulo: string | null; tipo: 'tarjeta' | 'aviso' }[],
  personas: { id: string; nombre: string; cargo: string }[],
  ahora: number,
): Evento[] {
  const out: Evento[] = [];
  for (const a of activos) {
    if (a.tipo !== 'tarjeta' || antes.has(a.nodo)) continue;
    const p = personas.find((x) => x.id === a.nodo);
    if (!p) continue;
    out.push({
      id: `tarjeta-${a.nodo}-${Math.floor(ahora / 1000)}`, t: new Date(ahora).toISOString(), tipo: 'tarjeta', canal: 'radio',
      quien: { persona_id: null, nombre: p.nombre, cargo: p.cargo, modulo: a.modulo },
      titulo: `${p.nombre.split(' ')[0]} pasó su tarjeta${a.modulo ? ` en ${a.modulo}` : ''}`, detalle: `${p.cargo} · validado`,
      fuente: null, estado: 'ok', severidad: null, adjunto: null, borrador: null, propuesta: null, derivado: true,
    });
  }
  return out;
}

const PESO = { critica: 3, aviso: 2, info: 1 } as const;
const hoyChile = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Santiago' });

/** Lo que pinta el Resumen, en sus cuatro bloques. */
export function clasificar(eventos: Evento[], ahora: number) {
  const nuevos = [...eventos].sort((x, y) => y.t.localeCompare(x.t));
  const hoy = hoyChile(new Date(ahora).toISOString());
  const deHoy = nuevos.filter((e) => hoyChile(e.t) === hoy);
  const alertas = nuevos
    .filter((e) => e.tipo === 'alerta' && ahora - Date.parse(e.t) < 3 * 3600_000)
    .sort((x, y) => (PESO[y.severidad ?? 'info'] - PESO[x.severidad ?? 'info']) || y.t.localeCompare(x.t))
    .slice(0, 3);
  const borradores = nuevos.filter((e) => e.tipo === 'borrador' && e.borrador).slice(0, 4);
  const propuestas = nuevos.filter((e) => e.tipo === 'propuesta' && e.estado === 'pendiente').slice(0, 4);
  const actividad = nuevos.filter((e) => e.tipo !== 'borrador' && e.tipo !== 'propuesta').slice(0, 14);
  const cuenta = (f: (e: Evento) => boolean) => deHoy.filter(f).length;
  const contadores = {
    consultas: cuenta((e) => e.tipo === 'consulta'),
    tarjetas: cuenta((e) => e.tipo === 'tarjeta'),
    whatsapp: cuenta((e) => e.tipo === 'whatsapp'),
    llamadas: cuenta((e) => e.tipo === 'llamada'),
  };
  return { alertas, borradores, propuestas, actividad, contadores };
}

/** Hace cuánto, corto y en español: «ahora», «hace 40 s», «hace 3 min», «13:05». */
export function haceCuanto(iso: string, ahora: number): string {
  const s = Math.max(0, Math.round((ahora - Date.parse(iso)) / 1000));
  if (s < 10) return 'ahora';
  if (s < 60) return `hace ${s} s`;
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  return new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Santiago' });
}
