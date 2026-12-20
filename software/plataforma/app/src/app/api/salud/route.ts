import { leerSaludAgente } from '@/lib/agente-servidor';
import { normalizarSalud } from '@/lib/salud';

// GET /api/salud → semáforo del monitor del agente (/monitor.json) normalizado: franja del Resumen y estado vivo de
// Conectores. Solo colores y motivos; sin llaves ni URLs internas. El navegador lo pide cada 30 s.
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(normalizarSalud(await leerSaludAgente()), { headers: { 'Cache-Control': 'no-store' } });
}
