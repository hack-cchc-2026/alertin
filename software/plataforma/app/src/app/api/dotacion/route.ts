import { responderDotacion } from '@/lib/dotacion';

// GET /api/dotacion?obra=CCHC[&fecha=AAAA-MM-DD]
// Lo consulta el agente con «Authorization: Bearer <ALERTIN_ASISTENCIA_TOKEN>». Conteos por cargo, sin nombres (ficticios).
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const url = new URL(request.url);
  const r = responderDotacion(url.searchParams, request.headers.get('authorization'), process.env.ALERTIN_ASISTENCIA_TOKEN);
  return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
}
