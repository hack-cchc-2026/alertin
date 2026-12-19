import { Encabezado } from '@/components/Encabezado';
import { BorradoresListos } from '@/components/BorradoresListos';
import { borradoresEjemplo, desdePropuestas } from '@/lib/borradores';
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
  // En modo ejemplo se ven los borradores de la demo (correo a Fabián, WhatsApp, compra…). En modo real, las filas de
  // public.propuestas; aprobar o descartar lo decide la base (public.decidir_propuesta).
  const borradores = ctx.modo === 'ejemplo' ? borradoresEjemplo() : desdePropuestas(datos.propuestas, datos.personas);
  return (
    <>
      <Encabezado activo="propuestas" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
      <main className="pagina pp-pagina">
        <div className="pp-titulo">
          <h1>Propuestas</h1>
          {ctx.modo === 'ejemplo' ? <span className="pp-demo">Demo</span> : null}
        </div>
        <BorradoresListos key={ctx.obra.id} modo={ctx.modo} borradores={borradores} miCargo={datos.miCargo} />
      </main>
    </>
  );
}
