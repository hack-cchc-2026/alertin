import { responderAsistencia } from '@/lib/asistencia';

// GET /api/asistencia?obra=CCHC&persona=<nombre o cargo>
// Lo consulta el agente de WhatsApp con «Authorization: Bearer <ALERTIN_ASISTENCIA_TOKEN>». Datos de ejemplo (ficticios).
export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  const url = new URL(request.url);
  const r = responderAsistencia(url.searchParams, request.headers.get('authorization'), process.env.ALERTIN_ASISTENCIA_TOKEN);
  return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
}
