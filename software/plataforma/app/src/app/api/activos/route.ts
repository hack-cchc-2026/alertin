import { leerActivosAgente } from '@/lib/agente-servidor';
import { normalizarActivos } from '@/lib/activos';
import { ORGANIGRAMA } from '@/lib/demo/obra';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';

// GET /api/activos → quién tiene la tarjeta pasada ahora (organigrama en verde). Requiere sesión (proxy.ts).
// Lee el agente con el token del monitor (solo lectura, solo en el servidor) y devuelve ids de nodo, no datos personales.
export const dynamic = 'force-dynamic';

export async function GET() {
  // Quién pasó su tarjeta es uso de tarjetas (dato personal): solo los roles que ven el monitor (AO, JT, PR).
  if (!puedeVer(await rolDemo(), 'monitor')) return Response.json({ activos: [], aviso: null, conectado: false }, { headers: { 'Cache-Control': 'no-store' } });
  const j = await leerActivosAgente();
  return Response.json({ ...normalizarActivos(j, ORGANIGRAMA), conectado: j !== null }, { headers: { 'Cache-Control': 'no-store' } });
}
