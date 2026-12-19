import { Encabezado } from '@/components/Encabezado';
import { Monitor } from '@/components/Monitor';
import { SinAcceso } from '@/components/SinAcceso';
import { datosMonitor } from '@/lib/datos';
import { resolverPagina } from '@/lib/pagina';
import { SinPermisoRol } from '@/components/SinPermisoRol';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';

export const dynamic = 'force-dynamic';

// Monitor en vivo: lo que se proyecta 5 s en la demo (tarjeta → cargo → consulta → alerta).
export default async function Inicio({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  if (!puedeVer(rol, 'monitor')) {
    return (
      <>
        <Encabezado activo="monitor" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
        <SinPermisoRol rol={rol} seccion="Monitor" />
      </>
    );
  }
  const datos = await datosMonitor(ctx.obra.id, ctx.modo);
  return (
    <>
      <Encabezado activo="monitor" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
      <Monitor key={ctx.obra.id} modo={ctx.modo} obraId={ctx.obra.id} {...datos} />
    </>
  );
}
