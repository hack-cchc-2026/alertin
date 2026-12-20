import { leerActivosAgente, leerEventosAgente } from '@/lib/agente-servidor';
import { normalizarActivos } from '@/lib/activos';
import { normalizarEventos } from '@/lib/eventos';
import { ORGANIGRAMA } from '@/lib/demo/obra';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';

// GET /api/resumen[?desde=ISO] → lo que pasa ahora en la obra: eventos del agente (/eventos) + quién tiene la tarjeta
// pasada (/firmware/api/activos). Lee DESDE EL SERVIDOR con el token del monitor (nunca llega al navegador).
// El navegador lo pide cada 1,5 s. Sin datos personales: nombre en obra, cargo y módulo (CONTRATO-EVENTOS.md §3).
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const sinCache = { 'Cache-Control': 'no-store' };
  if (!puedeVer(await rolDemo(), 'monitor')) return Response.json({ error: 'sin acceso' }, { status: 403, headers: sinCache });
  const d = new URL(request.url).searchParams.get('desde');
  const desde = d && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : null;
  const [ev, act] = await Promise.all([leerEventosAgente(desde), leerActivosAgente()]);
  const o = ev.json && typeof ev.json === 'object' ? (ev.json as { ahora?: unknown }) : {};
  return Response.json({
    eventos: normalizarEventos(ev.json),
    fuente: ev.estado,
    ahora: typeof o.ahora === 'string' ? o.ahora : new Date().toISOString(),
    activos: normalizarActivos(act, ORGANIGRAMA),
    conectado: act !== null || ev.estado === 'ok',
  }, { headers: sinCache });
}
