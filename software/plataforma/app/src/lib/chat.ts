// Chat del Monitor: funciones PURAS (se prueban con `npm test`, chat.test.ts). La lectura con red está en agente-servidor.ts.
// Radio 1 = la oficial (lo que reporta el agente de verdad). Radios 2, 3 y 4 = ejemplo, solo si el usuario las aprieta.

export type Canal = 'radio' | 'whatsapp' | 'canal' | 'llamada' | 'correo';
export type TipoAccion = 'whatsapp' | 'llamada' | 'correo' | 'plano';

export type MensajeChat = {
  id: string;
  t: string;             // ISO
  modulo: string | null;
  canal: Canal;
  quien: { nombre: string; cargo: string; foto?: string };
  lado: 'persona' | 'alertin';
  texto: string;
  accion?: { tipo: TipoAccion; estado: string };
};

export type RadioId = 1 | 2 | 3 | 4;
export const RADIOS: RadioId[] = [1, 2, 3, 4];
export const MAX_CHAT = 100;

const CANALES: Canal[] = ['radio', 'whatsapp', 'canal', 'llamada', 'correo'];
const ACCIONES: TipoAccion[] = ['whatsapp', 'llamada', 'correo', 'plano'];
const ID_MODULO = /^[A-Z0-9-]{1,16}$/;
const txt = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

/** Respuesta del agente ({ mensajes } o arreglo) → lista limpia, del más viejo al más nuevo, máximo 100. */
export function normalizarChat(json: unknown): MensajeChat[] {
  const lista = Array.isArray(json) ? json : json && typeof json === 'object' && Array.isArray((json as { mensajes?: unknown }).mensajes) ? (json as { mensajes: unknown[] }).mensajes : [];
  const vistos = new Set<string>();
  const out: MensajeChat[] = [];
  for (const x of lista.slice(-300)) {
    if (!x || typeof x !== 'object') continue;
    const r = x as Record<string, unknown>;
    const id = txt(r.id, 40), texto = txt(r.texto, 400), t = txt(r.t, 40);
    if (!id || !texto || !t || Number.isNaN(Date.parse(t)) || vistos.has(id)) continue;
    if (!CANALES.includes(r.canal as Canal) || (r.lado !== 'persona' && r.lado !== 'alertin')) continue;
    vistos.add(id);
    const q = (r.quien && typeof r.quien === 'object' ? r.quien : {}) as Record<string, unknown>;
    const a = (r.accion && typeof r.accion === 'object' ? r.accion : null) as Record<string, unknown> | null;
    out.push({
      id, t: new Date(t).toISOString(), texto,
      modulo: typeof r.modulo === 'string' && ID_MODULO.test(r.modulo) ? r.modulo : null,
      canal: r.canal as Canal,
      lado: r.lado,
      quien: r.lado === 'alertin' ? { nombre: 'Alertín', cargo: 'Agente' } : { nombre: txt(q.nombre, 60) ?? 'Sin nombre', cargo: txt(q.cargo, 60) ?? '' },
      ...(a && ACCIONES.includes(a.tipo as TipoAccion) ? { accion: { tipo: a.tipo as TipoAccion, estado: txt(a.estado, 20) ?? 'hecha' } } : {}),
    });
  }
  return out.sort((a, b) => a.t.localeCompare(b.t)).slice(-MAX_CHAT);
}

/** Junta lo que ya había con lo nuevo (sin duplicar) y deja los últimos 100. */
export function juntarChat(antes: MensajeChat[], nuevos: MensajeChat[]): MensajeChat[] {
  const porId = new Map(antes.map((m) => [m.id, m]));
  for (const m of nuevos) porId.set(m.id, m);
  return [...porId.values()].sort((a, b) => a.t.localeCompare(b.t)).slice(-MAX_CHAT);
}

/**
 * Qué módulo es la Radio 1: ALERTIN_RADIO_OFICIAL si es un ID válido; si no, el primer módulo real que reporta
 * (en línea primero). Sin nada: null (el monitor queda esperando señal).
 */
export function radioOficial(env: string | undefined, modulos: { modulo: string; enLinea: boolean }[]): string | null {
  const fijo = (env ?? '').trim().toUpperCase();
  if (ID_MODULO.test(fijo)) return fijo;
  const m = [...modulos].sort((a, b) => Number(b.enLinea) - Number(a.enLinea))[0];
  return m?.modulo ?? null;
}

/** Iniciales de un nombre (máx. 2). */
export const iniciales = (nombre: string) => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');

/** Hora corta 13:05 en Chile. */
export const horaCorta = (iso: string) =>
  new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Santiago' });

// ── Radios 2, 3 y 4: conversaciones de EJEMPLO (obra demo). Personas del organigrama demo; textos ficticios. ──
type Linea = [lado: 'persona' | 'alertin', texto: string, accion?: TipoAccion, canal?: Canal];
const EJEMPLO: Record<2 | 3 | 4, { modulo: string; quien: { nombre: string; cargo: string; foto?: string }; lineas: Linea[] }> = {
  2: {
    modulo: 'RAD-3', quien: { nombre: 'Martín', cargo: 'Jefe de terreno', foto: '/equipo/martin.webp' },
    lineas: [
      ['persona', '¿A qué hora llega el hormigón de la losa del piso 8?'],
      ['alertin', 'A las 10:30, 42 m³. Programa de hormigonado.'],
      ['persona', 'Avísale al proveedor que vamos 20 minutos atrasados.'],
      ['alertin', 'Te dejé el correo en borrador. Lo envías tú.', 'correo'],
    ],
  },
  3: {
    modulo: 'RAD-14', quien: { nombre: 'Vicente', cargo: 'Operador de grúa', foto: '/equipo/vicente.webp' },
    lineas: [
      ['persona', '¿Cómo está el viento en la torre?'],
      ['alertin', '42 km/h, sobre el umbral de 40. Detén el izaje.', 'llamada'],
      ['persona', '¿Y ahora?'],
      ['alertin', 'Bajó a 31 km/h. Pide el visto bueno al jefe de obra.'],
    ],
  },
  4: {
    modulo: 'RAD-4', quien: { nombre: 'Luis Paredes', cargo: 'Capataz de enfierradura' },
    lineas: [
      ['persona', 'Mándame el detalle de la viga del eje B, piso 8.'],
      ['alertin', 'V-B8 25x60, lámina E-08 rev C. Te llega al WhatsApp.', 'plano'],
      ['persona', '¿Cuánto cuesta el fierro del piso 8?'],
      ['alertin', 'Eso no lo manejo para tu cargo. Pregúntale a la oficina técnica.'],
    ],
  },
};

/** Conversación de ejemplo de la radio 2, 3 o 4, con horas relativas a `ahora`. */
export function chatEjemplo(radio: 2 | 3 | 4, ahora: number): MensajeChat[] {
  const e = EJEMPLO[radio];
  const n = e.lineas.length;
  return e.lineas.map(([lado, texto, accion, canal], i) => ({
    id: `ej-${radio}-${i}`,
    t: new Date(ahora - (n - i) * 4 * 60_000 - radio * 60_000).toISOString(),
    modulo: e.modulo,
    canal: canal ?? 'radio',
    lado,
    texto,
    quien: lado === 'alertin' ? { nombre: 'Alertín', cargo: 'Agente' } : e.quien,
    ...(accion ? { accion: { tipo: accion, estado: accion === 'correo' ? 'borrador' : 'hecha' } } : {}),
  }));
}

/** Lo que muestra «Hablado hoy»: mensajes, personas distintas y acciones por tipo. Sin rankear personas. */
export function resumenHoy(mensajes: MensajeChat[]) {
  const personas = new Set(mensajes.filter((m) => m.lado === 'persona').map((m) => m.quien.nombre));
  const acciones: Record<TipoAccion, number> = { whatsapp: 0, llamada: 0, correo: 0, plano: 0 };
  for (const m of mensajes) if (m.accion) acciones[m.accion.tipo] += 1;
  return { consultas: mensajes.filter((m) => m.lado === 'persona').length, personas: personas.size, acciones };
}
