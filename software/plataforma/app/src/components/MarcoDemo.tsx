import type { ReactNode } from 'react';
import { Encabezado } from './Encabezado';
import { SinAcceso } from './SinAcceso';
import { SinPermisoRol } from './SinPermisoRol';
import { resolverPagina } from '@/lib/pagina';
import { puedeVer, type RolDemo, type Seccion } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';

type Props = {
  searchParams: Promise<{ obra?: string }>;
  seccion: Seccion;
  nombre: string;
  bajada?: string;
  children: (rol: RolDemo, obra: { id: string; modo: 'ejemplo' | 'real' }) => ReactNode | Promise<ReactNode>;
};

// Marco común de las secciones de la demo: encabezado y título (sin banners de «datos de ejemplo», 19-dic).
export async function MarcoDemo({ searchParams, seccion, nombre, bajada, children }: Props) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  return (
    <>
      <Encabezado activo={seccion} modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
      {puedeVer(rol, seccion) ? (
        <main className="pagina">
          <div className="titulo-pagina">
            <h1>{nombre}</h1>
            {bajada ? <p className="meta">{bajada}</p> : null}
          </div>
          {await children(rol, { id: ctx.obra.id, modo: ctx.modo })}
        </main>
      ) : (
        <SinPermisoRol rol={rol} seccion={nombre} />
      )}
    </>
  );
}
