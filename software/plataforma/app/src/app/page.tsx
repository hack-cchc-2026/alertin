import { Encabezado } from '@/components/Encabezado';
import { MonitorChat } from '@/components/MonitorChat';
import { SinAcceso } from '@/components/SinAcceso';
import { resolverPagina } from '@/lib/pagina';
import { SinPermisoRol } from '@/components/SinPermisoRol';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';
import { leerRadioOficial } from '@/lib/agente-servidor';

export const dynamic = 'force-dynamic';

// Monitor: las conversaciones de la obra como chat. Radio 1 = la oficial (leída del agente); 2-4 = ejemplo, a pedido.
export default async function Inicio({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  const cabeza = <Encabezado activo="monitor" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />;
  if (!puedeVer(rol, 'monitor')) return <>{cabeza}<SinPermisoRol rol={rol} seccion="Monitor" /></>;
  const inicial = await leerRadioOficial();
  return <>{cabeza}<MonitorChat key={ctx.obra.id} inicial={inicial} /></>;
}
