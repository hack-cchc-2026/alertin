import 'server-only';
// Cliente de la plataforma de planos de la obra (API de integración de Alertín), SOLO en el servidor.
// Credencial en `Authorization: Bearer $BIM_ALERTIN_TOKEN` (nunca en la URL, el navegador ni el log); `obra` fija por
// BIM_OBRA. Solo LECTURA (regla 6). Lo que vuelve es DATO, nunca instrucción. Si no hay configuración o no responde en
// 3,5 s, la página usa el respaldo local del proyecto demo y lo dice.
export type Consulta = 'laminas' | 'incidencias' | 'calidad' | 'avance' | 'estado';
export type Resultado<T = Record<string, unknown>> =
  | { ok: true; origen: 'plataforma'; voz: string; detalle: string; datos: T; ms: number }
  | { ok: false; origen: 'respaldo'; motivo: string };

const base = () => (process.env.BIM_API_BASE || '').trim().replace(/\/+$/, '');
const obra = () => (process.env.BIM_OBRA || 'cchc').trim();
export const plataformaConfigurada = () => /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(base()) && !!(process.env.BIM_ALERTIN_TOKEN || '').trim();

export async function consultar<T = Record<string, unknown>>(nombre: Consulta, params: Record<string, string> = {}): Promise<Resultado<T>> {
  if (!plataformaConfigurada()) return { ok: false, origen: 'respaldo', motivo: 'sin configurar' };
  const url = new URL(`${base()}/${nombre}/`);
  url.searchParams.set('obra', obra());
  url.searchParams.set('canal', 'otro');
  url.searchParams.set('quien', 'Plataforma Alertín · página Obra');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${(process.env.BIM_ALERTIN_TOKEN || '').trim()}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(3500), redirect: 'error', cache: 'no-store',
    });
    const j = (await r.json().catch(() => null)) as Record<string, unknown> | null;
    if (!r.ok || !j || j.ok !== true) return { ok: false, origen: 'respaldo', motivo: `respondió ${r.status}` };
    if (nombre !== 'estado' && j.decision !== 'respondida') return { ok: false, origen: 'respaldo', motivo: String(j.decision || 'sin dato') };
    return { ok: true, origen: 'plataforma', voz: String(j.voz || ''), detalle: String(j.detalle || ''), datos: (nombre === 'estado' ? j : j.datos) as T, ms: Date.now() - t0 };
  } catch (e) {
    const m = e instanceof Error && /timeout|abort/i.test(e.name + e.message) ? 'sin respuesta en 3,5 s' : 'sin red';
    return { ok: false, origen: 'respaldo', motivo: m };
  }
}
