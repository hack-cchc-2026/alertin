import { MarcoDemo } from '@/components/MarcoDemo';
import { Avatar } from '@/components/Avatar';
import { LogoConector } from '@/components/LogoConector';
import { ACCIONES, CONECTORES, PARA, quienes } from '@/lib/demo/conectores';
import { ORGANIGRAMA } from '@/lib/demo/obra';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Conectores · Alertín' };

// Orden del organigrama para las caras de quienes lo usan.
const ORDEN = ORGANIGRAMA.map((n) => n.id);

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="conectores" nombre="Conectores de la obra"
      bajada="El software al que Alertín tiene acceso en esta obra y quién lo usa. Solo lectura: lo que se crea queda como borrador o propuesta.">
      {() => (
        <>
          <div className="conectores">
            {CONECTORES.map((c) => {
              const usan = quienes(c.id, 'ver').sort((a, b) => ORDEN.indexOf(a) - ORDEN.indexOf(b));
              return (
                <article key={c.id} className="conector">
                  <header>
                    <LogoConector id={c.id} tam={52} />
                    <div>
                      <h3>{c.nombre}</h3>
                      <p className="meta">{PARA[c.id]}</p>
                    </div>
                  </header>
                  <div className="conector-usan">
                    <span className="avatares">
                      {usan.slice(0, 7).map((id) => {
                        const n = ORGANIGRAMA.find((x) => x.id === id)!;
                        return <span key={id} title={`${n.nombre} · ${n.cargo}`}><Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={32} /></span>;
                      })}
                      {usan.length > 7 ? <span className="avatares-mas">+{usan.length - 7}</span> : null}
                    </span>
                    <span className="meta">{usan.length === 1 ? '1 persona' : `${usan.length} personas`}</span>
                  </div>
                  <dl className="conector-acciones">
                    {ACCIONES.map((a) => <div key={a.id} title={a.ayuda}><dt>{a.nombre}</dt><dd>{quienes(c.id, a.id).length}</dd></div>)}
                  </dl>
                </article>
              );
            })}
          </div>
          <section className="panel consola-link">
            <div>
              <h2>Consola completa de conectores</h2>
              <p className="meta">Todos los conectores disponibles y los permisos por conector.</p>
            </div>
            <a className="boton boton-primario" href="/conectores">Abrir la consola</a>
          </section>
        </>
      )}
    </MarcoDemo>
  );
}
