// Salud de la demo para la franja del Resumen y el estado vivo de Conectores: funciones PURAS (salud.test.ts).
// Fuentes que acepta (las dos traen filas con id + color):
//  · GET /monitor.json del agente: { generado, global, veredicto, piezas: [{ id, nombre, color, motivo, modo, saldo? }] }
//  · el vigía de T0 (software/vigia): filas { id: 'twilio_saldo' | 'elevenlabs_creditos' | 'openrouter' | 'vercel_app'…, color, valor, motivo }
// Lo que no se midió queda gris «sin medir»: nunca se pinta verde algo que nadie revisó.

export type Color = 'verde' | 'amarillo' | 'rojo' | 'gris';
export type Pieza = { id: string; nombre: string; color: Color; motivo: string; modo: string | null; valor: string | null };
export type Salud = { generado: string | null; global: Color; piezas: Pieza[]; conectado: boolean };

const COLORES: Color[] = ['verde', 'amarillo', 'rojo', 'gris'];
const ORDEN: Record<Color, number> = { gris: 0, verde: 1, amarillo: 2, rojo: 3 };
const txt = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export const SIN_SALUD: Salud = { generado: null, global: 'gris', piezas: [], conectado: false };

export function normalizarSalud(json: unknown): Salud {
  const o = json && typeof json === 'object' ? (json as Record<string, unknown>) : null;
  if (!o) return SIN_SALUD;
  const crudas = Array.isArray(o.piezas) ? o.piezas : Array.isArray(o.filas) ? o.filas : [];
  const piezas: Pieza[] = [];
  for (const x of crudas.slice(0, 80)) {
    const r = x && typeof x === 'object' ? (x as Record<string, unknown>) : null;
    const id = r ? txt(r.id, 40) : null;
    if (!r || !id) continue;
    const saldo = r.saldo && typeof r.saldo === 'object' ? (r.saldo as Record<string, unknown>) : null;
    const color = COLORES.includes(r.color as Color) ? (r.color as Color) : 'gris';
    piezas.push({
      id, color,
      nombre: txt(r.nombre, 60) ?? id,
      motivo: txt(r.motivo, 140) ?? '',
      modo: txt(r.modo, 20),
      valor: saldo ? `${String(saldo.valor ?? '')} ${String(saldo.unidad ?? '')}`.trim().slice(0, 40) || null : txt(typeof r.valor === 'number' ? String(r.valor) : r.valor, 40),
    });
  }
  const global = COLORES.includes(o.global as Color) ? (o.global as Color) : piezas.reduce<Color>((m, p) => (ORDEN[p.color] > ORDEN[m] ? p.color : m), 'gris');
  return { generado: txt(o.generado, 40), global, piezas, conectado: true };
}

/** Une dos lecturas (monitor del agente + vigía): por id, gana la que tiene color medido. */
export function unirSalud(a: Salud, b: Salud): Salud {
  if (!b.conectado) return a;
  if (!a.conectado) return b;
  const porId = new Map(a.piezas.map((p) => [p.id, p]));
  for (const p of b.piezas) if (!porId.has(p.id) || porId.get(p.id)!.color === 'gris') porId.set(p.id, p);
  const piezas = [...porId.values()];
  return { generado: a.generado ?? b.generado, global: piezas.reduce<Color>((m, p) => (ORDEN[p.color] > ORDEN[m] ? p.color : m), 'gris'), piezas, conectado: true };
}

// Franja discreta del Resumen: los cuatro proveedores que pueden botar la demo.
// Cada uno junta las filas del vigía (prefijo) y la pieza del monitor que depende de él.
export const PROVEEDORES = [
  { id: 'twilio', nombre: 'Twilio', prefijos: ['twilio'], piezas: ['whatsapp'] },
  { id: 'elevenlabs', nombre: 'ElevenLabs', prefijos: ['elevenlabs'], piezas: ['llamada'] },
  { id: 'openrouter', nombre: 'OpenRouter', prefijos: ['openrouter'], piezas: ['agente'] },
  { id: 'vercel', nombre: 'Vercel', prefijos: ['vercel'], piezas: ['plataforma', 'nube'] },
] as const;

export type EstadoProveedor = { id: string; nombre: string; color: Color; motivo: string };

const peor = (ps: Pieza[]) => ps.reduce<Pieza | null>((m, p) => (!m || ORDEN[p.color] > ORDEN[m.color] ? p : m), null);
const limpio = (id: string) => id.replace(/^agente_/, '');

export function franja(s: Salud): EstadoProveedor[] {
  return PROVEEDORES.map((pv) => {
    const mias = s.piezas.filter((p) => pv.prefijos.some((x) => limpio(p.id).startsWith(x)) || (pv.piezas as readonly string[]).includes(limpio(p.id)));
    const p = peor(mias.filter((x) => x.color !== 'gris'));
    if (!p) return { id: pv.id, nombre: pv.nombre, color: 'gris' as Color, motivo: s.conectado ? 'sin medir' : 'vigía sin conexión' };
    return { id: pv.id, nombre: pv.nombre, color: p.color, motivo: [p.valor, p.motivo].filter(Boolean).join(' · ') || p.nombre };
  });
}

// Conector de la obra → pieza del monitor que dice si está vivo de verdad.
export const PIEZA_DE_CONECTOR: Record<string, string> = {
  whatsapp: 'whatsapp', llamada: 'llamada', gmail: 'correo', planos: 'bim', 'radio-alertin': 'modulo',
};

export type Vivo = { estado: 'vivo' | 'simulado' | 'atento' | 'caido' | 'sin_medir'; texto: string; motivo: string };

/** ¿Está vivo de verdad? Vivo = modo real y verde. Simulado = el agente lo hace sin el servicio real. */
export function estadoConector(s: Salud, conector: string): Vivo | null {
  const id = PIEZA_DE_CONECTOR[conector];
  if (!id) return null;
  const p = s.piezas.find((x) => limpio(x.id) === id);
  if (!p || p.color === 'gris') return { estado: 'sin_medir', texto: 'Sin verificar', motivo: s.conectado ? 'el monitor no informa esta pieza' : 'sin conexión con el monitor del agente: no se sabe si está vivo' };
  if (p.modo && p.modo !== 'real') return { estado: 'simulado', texto: 'Simulado', motivo: p.motivo || `modo ${p.modo}` };
  if (p.color === 'rojo') return { estado: 'caido', texto: 'Caído', motivo: p.motivo };
  if (p.color === 'amarillo') return { estado: 'atento', texto: 'Con aviso', motivo: p.motivo };
  return { estado: 'vivo', texto: 'En vivo', motivo: p.motivo };
}
