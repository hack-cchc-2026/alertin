import Link from 'next/link';
import type { Obra } from '@/lib/tipos';
import { SECCIONES, nodoDeRol, nombreRol, puedeVer, type Seccion } from '@/lib/demo/roles';
import { nodo } from '@/lib/demo/obra';
import { Avatar } from './Avatar';
import { rolDemo } from '@/lib/demo/rol-servidor';
import { SelectorRol } from './SelectorRol';
import { BotonMenu, BotonTema, Velo } from './Cromo';

type Props = {
  activo: Seccion;  // /franja no usa este encabezado: es la vista limpia para proyectar
  modo: 'ejemplo' | 'real';
  obra: Obra;
  obras: Obra[];
  correo: string | null;
};

// Íconos de línea, 24 px, dibujados aquí (sin librería).
const ICONO: Record<string, string> = {
  monitor: 'M3 5h18v11H3zM8 20h8M12 16v4',
  obra: 'M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6M9 11h.01M15 11h.01',
  organigrama: 'M10 3h4v4h-4zM3 17h4v4H3zM10 17h4v4h-4zM17 17h4v4h-4zM12 7v5M5 17v-5h14v5M12 12v5',
  comunicaciones: 'M4 5h16v10H9l-5 4z',
  dispositivos: 'M8 3h8v18H8zM8 7h8M12 17h.01',
  asistencia: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4M8 14l2.5 2.5L16 12',
  automatizaciones: 'M13 3 5 14h6l-1 7 8-11h-6z',
  conectores: 'M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0zM12 16v5',
  franja: 'M3 6h18v12H3zM7 10h10M7 14h6',
  bitacora: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4',
  propuestas: 'M5 12l4 4 10-10',
  consola: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  onboarding: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21a8 8 0 0 1 16 0',
};

function Icono({ id }: { id: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONO[id]} /></svg>;
}

// Menú final (19-dic, feedback del administrador de obra). Asistencia, Franja, Bitácora, Consola, Comunicaciones y Obra
// salen del menú (las rutas siguen): la asistencia la cubre Dispositivos (cada dispositivo tiene su persona).
const MENU: Seccion[] = ['monitor', 'propuestas', 'organigrama', 'dispositivos', 'conectores', 'automatizaciones'];

// «Obra Sede CChC (demo)» → «Sede CChC».
const obraCorta = (nombre: string) => nombre.replace(/^Obra\s+/i, '').replace(/\s*\(demo\)\s*$/i, '');

export async function Encabezado({ activo, modo, obra, obras, correo }: Props) {
  const rol = await rolDemo();
  const porDefecto = obras[0]?.id === obra.id && modo === 'ejemplo';
  const conObra = (ruta: string) => (porDefecto ? ruta : `${ruta}?obra=${encodeURIComponent(obra.id)}`);
  const menu = MENU.map((id) => SECCIONES.find((s) => s.id === id)!).filter((s) => puedeVer(rol, s.id));
  const otrasObras = obras.filter((o) => o.id !== obra.id);
  // Quién entra: la persona del organigrama demo que tiene ese cargo (el administrador de obra es Rodrigo Requena).
  const yo = nodo(nodoDeRol(rol));
  const nombreYo = yo?.nombre ?? nombreRol(rol);
  const cargoYo = yo?.cargo ?? nombreRol(rol);

  const obraSel = (
    <span className="al-obra">
      <span className="al-obra-corta" title={obra.nombre}>{obraCorta(obra.nombre)}</span>
      {otrasObras.map((o) => (
        <Link key={o.id} className="al-obra-otra" href={`/?obra=${encodeURIComponent(o.id)}`}>{obraCorta(o.nombre)}</Link>
      ))}
    </span>
  );

  return (
    <>
      <header className="g-top al-top">
        <div className="al-top-izq">
          <BotonMenu />
          <Link href={conObra('/')} className="g-top__brand al-marca-movil"><span className="marca-punto" aria-hidden />Alertín</Link>
        </div>
        <div className="al-pildora">{obraSel}</div>
        <div className="g-top__acts">
          <BotonTema />
          <details className="al-yo">
            <summary aria-label={`${nombreYo}, ${cargoYo}`} title={correo ?? undefined}>
              <Avatar nombre={nombreYo} area={yo?.area ?? 'mando'} foto={yo?.foto} tam={34} />
              <span className="al-yo-txt"><b>{nombreYo}</b><span>{cargoYo}</span></span>
            </summary>
            <div className="al-yo-menu">
              <SelectorRol rol={rol} />
              {correo ? (
                <form action="/salir" method="post" className="al-salir">
                  <button className="g-btn g-btn--sm" type="submit" title={correo}>Salir</button>
                </form>
              ) : null}
            </div>
          </details>
        </div>
      </header>

      <div className="al-luz" aria-hidden />
      <aside className="g-side al-side" id="al-side" data-open="false" aria-label="Menú">
        <Link href={conObra('/')} className="g-side__brand"><span className="marca-punto" aria-hidden /><b>Alertín</b></Link>
        <div className="al-side-movil">{obraSel}</div>
        <nav className="g-nav" aria-label="Secciones">
          {menu.map((s) => (
            <Link key={s.id} href={conObra(s.ruta)} className="g-nav__i" aria-current={s.id === activo ? 'page' : undefined}>
              <Icono id={s.id} /><span>{s.nombre}</span>
            </Link>
          ))}
          <a href="/onboarding" className="g-nav__i"><Icono id="onboarding" /><span>Onboarding</span></a>
        </nav>
      </aside>
      <Velo />

      {obra.pausada ? (
        <div className="franja-pausa" role="status">Alertín está en pausa en esta obra.</div>
      ) : null}
    </>
  );
}
