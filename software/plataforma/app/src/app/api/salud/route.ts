import { leerSaludAgente } from '@/lib/agente-servidor';
import { normalizarSalud, type Pieza } from '@/lib/salud';

// Hacia afuera solo color y una etiqueta fija: ni errores crudos del agente ni saldos de proveedores.
const ETIQUETA: Record<Pieza['color'], string> = { verde: 'responde', amarillo: 'con aviso', rojo: 'no responde', gris: 'sin medir' };
const publica = (p: Pieza): Pieza => ({ ...p, valor: null, motivo: p.modo && p.modo !== 'real' ? 'simulado: funciona con plan B' : ETIQUETA[p.color] });

// GET /api/salud → semáforo del monitor del agente (/monitor.json) normalizado: franja del Resumen y estado vivo de
// Conectores. Solo colores y motivos; sin llaves ni URLs internas. El navegador lo pide cada 30 s.
export const dynamic = 'force-dynamic';

export async function GET() {
  const s = normalizarSalud(await leerSaludAgente());
  return Response.json({ ...s, piezas: s.piezas.map(publica) }, { headers: { 'Cache-Control': 'no-store' } });
}
