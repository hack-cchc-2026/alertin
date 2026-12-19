import { leerRadioOficial } from '@/lib/agente-servidor';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';

// GET /api/conversaciones[?desde=ISO] → la Radio 1 (la oficial), su estado y su chat, leídos del agente DESDE EL SERVIDOR.
// El token del monitor (ALERTIN_MONITOR_TOKEN) nunca llega al navegador. Con Supabase, el proxy exige sesión.
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const sinCache = { 'Cache-Control': 'no-store' };
  if (!puedeVer(await rolDemo(), 'monitor')) return Response.json({ error: 'sin acceso' }, { status: 403, headers: sinCache });
  const d = new URL(request.url).searchParams.get('desde');
  const desde = d && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : null;
  return Response.json(await leerRadioOficial(desde), { headers: sinCache });
}
