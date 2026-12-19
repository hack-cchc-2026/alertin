import Link from 'next/link';
import type { Obra } from '@/lib/tipos';
import { SECCIONES, puedeVer, type Seccion } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';
import { SelectorRol } from './SelectorRol';

type Props = {
  activo: Seccion;  // /franja no usa este encabezado: es la vista limpia para proyectar
  modo: 'ejemplo' | 'real';
  obra: Obra;
  obras: Obra[];
  correo: string | null;
};

export async function Encabezado({ activo, modo, obra, obras, correo }: Props) {
  const rol = await rolDemo();
  const porDefecto = obras[0]?.id === obra.id && modo === 'ejemplo';
  const conObra = (ruta: string) => (porDefecto ? ruta : `${ruta}?obra=${encodeURIComponent(obra.id)}`);
  const visibles = SECCIONES.filter((s) => puedeVer(rol, s.id));
  const principales = visibles.filter((s) => s.principal);
  const otras = visibles.filter((s) => !s.principal);
  return (
    <>
      {modo === 'ejemplo' ? (
        <div className="franja-ejemplo" role="status">
          MODO EJEMPLO · datos ficticios · Supabase sin configurar (ver software/plataforma/app/README.md)
        </div>
      ) : null}
      {obra.pausada ? (
        <div className="franja-pausa" role="status">Alertín está en pausa en esta obra: no responde por radio ni WhatsApp.</div>
      ) : null}
      <header className="encabezado">
        <div className="marca">
          <span className="marca-punto" aria-hidden />
          <span className="marca-nombre">Alertín</span>
        </div>
        <div className="obra">
          <span className="obra-nombre">{obra.nombre}</span>
          {obras.length > 1 ? (
            <span className="obra-otras">
              {obras.filter((o) => o.id !== obra.id).map((o) => (
                <Link key={o.id} href={`/?obra=${encodeURIComponent(o.id)}`}>{o.nombre}{o.estado === 'pasada' ? ' (pasada)' : ''}</Link>
              ))}
            </span>
          ) : null}
        </div>
        <div className="encabezado-der">
          <SelectorRol rol={rol} />
          {correo ? (
            <form action="/salir" method="post" className="usuario">
              <span className="usuario-correo">{correo}</span>
              <button className="boton boton-texto" type="submit">Salir</button>
            </form>
          ) : null}
        </div>
        <nav className="nav" aria-label="Secciones">
          {principales.map((s) => (
            <Link key={s.id} href={conObra(s.ruta)} className={s.id === activo ? 'nav-activo' : undefined}>{s.nombre}</Link>
          ))}
          <details className="nav-mas">
            <summary className={otras.some((s) => s.id === activo) ? 'nav-activo' : undefined}>Más</summary>
            <div className="nav-mas-lista">
              {otras.map((s) => <Link key={s.id} href={conObra(s.ruta)}>{s.nombre}</Link>)}
              <a href="/conectores">Consola de conectores</a>
              <a href="/onboarding">Onboarding</a>
            </div>
          </details>
        </nav>
      </header>
    </>
  );
}
