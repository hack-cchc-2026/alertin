import { Encabezado } from '@/components/Encabezado';
import { ListaPropuestas } from '@/components/ListaPropuestas';
import { SinAcceso } from '@/components/SinAcceso';
import { datosPropuestas } from '@/lib/datos';
import { resolverPagina } from '@/lib/pagina';
import { SinPermisoRol } from '@/components/SinPermisoRol';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Propuestas · Alertín' };

// Lo que se reportó con el botón REPORTE. Alertín propone; una persona decide.
export default async function Propuestas({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  if (!puedeVer(rol, 'propuestas')) {
    return (
      <>
        <Encabezado activo="propuestas" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
        <SinPermisoRol rol={rol} seccion="Propuestas" />
      </>
    );
  }
  const datos = await datosPropuestas(ctx.obra.id, ctx.modo);
  return (
    <>
      <Encabezado activo="propuestas" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
      <main className="pagina">
        <div className="titulo-pagina">
          <h1>Propuestas</h1>
          <p className="meta">Alertín propone; una persona decide. Nada cambia la obra sin un «sí».</p>
        </div>
        <ListaPropuestas key={ctx.obra.id} modo={ctx.modo} {...datos} />
      </main>
    </>
  );
}
