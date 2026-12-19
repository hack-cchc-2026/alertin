import Link from 'next/link';
import type { Obra } from '@/lib/tipos';

type Props = {
  activo: 'monitor' | 'franja' | 'bitacora' | 'propuestas';  // /franja no usa este encabezado: es la vista limpia para proyectar
  modo: 'ejemplo' | 'real';
  obra: Obra;
  obras: Obra[];
  correo: string | null;
};

const SECCIONES = [
  { id: 'monitor', ruta: '/', nombre: 'Monitor' },
  { id: 'franja', ruta: '/franja', nombre: 'Franja' },
  { id: 'bitacora', ruta: '/bitacora', nombre: 'Bitácora' },
  { id: 'propuestas', ruta: '/propuestas', nombre: 'Propuestas' },
] as const;

export function Encabezado({ activo, modo, obra, obras, correo }: Props) {
  const conObra = (ruta: string) => (modo === 'real' ? `${ruta}?obra=${encodeURIComponent(obra.id)}` : ruta);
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
        <nav className="nav">
          {SECCIONES.map((s) => (
            <Link key={s.id} href={conObra(s.ruta)} className={s.id === activo ? 'nav-activo' : undefined}>{s.nombre}</Link>
          ))}
          <a href="/conectores">Conectores</a>
        </nav>
        <div className="usuario">
          {correo ? (
            <form action="/salir" method="post">
              <span className="usuario-correo">{correo}</span>
              <button className="boton boton-texto" type="submit">Salir</button>
            </form>
          ) : null}
        </div>
      </header>
    </>
  );
}
