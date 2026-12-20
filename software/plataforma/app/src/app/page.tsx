import { Encabezado } from '@/components/Encabezado';
import { Resumen, type AlertaObra } from '@/components/Resumen';
import { SinAcceso } from '@/components/SinAcceso';
import { SinPermisoRol } from '@/components/SinPermisoRol';
import { resolverPagina } from '@/lib/pagina';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';
import { OBRA_DEMO } from '@/lib/demo/obra';
import { PROYECTO_DEMO } from '@/lib/proyecto';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Resumen · Alertín' };

// Alertas de la obra cuando todavía no llega ninguna en vivo: incidencias abiertas de prioridad alta (obra demo, ficticia).
const ORDEN_PRIORIDAD: Record<string, number> = { alta: 0, media: 1, baja: 2 };
const ALERTAS_OBRA: AlertaObra[] = PROYECTO_DEMO.incidencias
  .filter((i) => i.estado !== 'cerrada')
  .sort((a, b) => (ORDEN_PRIORIDAD[a.prioridad] ?? 3) - (ORDEN_PRIORIDAD[b.prioridad] ?? 3) || b.abierta.localeCompare(a.abierta))
  .slice(0, 3)
  .map((i) => ({ id: i.id, titulo: i.titulo, detalle: i.detalle, piso: i.piso, prioridad: i.prioridad }));

// Resumen (la raíz «/»): alertas, lo que pasa ahora y lo que Alertín dejó preparado. Lo que más se muestra en la demo.
export default async function Inicio({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  return (
    <>
      <Encabezado activo="monitor" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
      {puedeVer(rol, 'monitor')
        ? <Resumen alertasObra={ALERTAS_OBRA} obra={OBRA_DEMO.nombre.replace(/\s*\(demo\)$/, '')} />
        : <SinPermisoRol rol={rol} seccion="Resumen" />}
    </>
  );
}
