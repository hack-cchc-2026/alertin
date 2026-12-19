import Link from 'next/link';
import { SECCIONES, nombreRol, puedeVer, type RolDemo } from '@/lib/demo/roles';

// Lo que ve un cargo cuando entra a una sección que no le corresponde (en la demo).
export function SinPermisoRol({ rol, seccion }: { rol: RolDemo; seccion: string }) {
  const suyas = SECCIONES.filter((s) => puedeVer(rol, s.id));
  return (
    <main className="pagina">
      <section className="panel sin-permiso">
        <p className="etiqueta">Vista de demo como {nombreRol(rol)}</p>
        <h1>{seccion}: no es para tu cargo</h1>
        <p className="meta">Alertín no muestra esta sección a {nombreRol(rol).toLowerCase()}. En la versión real lo decide la base de datos con tu sesión, no esta pantalla.</p>
        <div className="sin-permiso-links">
          {suyas.map((s) => <Link key={s.id} className="boton" href={s.ruta}>{s.nombre}</Link>)}
        </div>
      </section>
    </main>
  );
}
