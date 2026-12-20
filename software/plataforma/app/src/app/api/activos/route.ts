import { leerActivosAgente } from '@/lib/agente-servidor';
import { normalizarActivos } from '@/lib/activos';
import { ORGANIGRAMA } from '@/lib/demo/obra';

// GET /api/activos → quién tiene la tarjeta pasada ahora (organigrama en verde). Requiere sesión (proxy.ts).
// Lee el agente con el token del monitor (solo lectura, solo en el servidor) y devuelve ids de nodo, no datos personales.
export const dynamic = 'force-dynamic';

export async function GET() {
  const j = await leerActivosAgente();
  return Response.json({ ...normalizarActivos(j, ORGANIGRAMA), conectado: j !== null }, { headers: { 'Cache-Control': 'no-store' } });
}
