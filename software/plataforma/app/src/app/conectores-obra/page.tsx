import { MarcoDemo } from '@/components/MarcoDemo';
import { Avatar } from '@/components/Avatar';
import { CONECTORES_OBRA, nodo } from '@/lib/demo/obra';

const SIGLA: Record<string, string> = { drive: 'Dr', gmail: 'Gm', calendar: 'Cal', bim: 'BIM', asistencia: 'As', whatsapp: 'WA' };

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Conectores · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="conectores" nombre="Conectores de la obra"
      bajada="El software al que Alertín tiene acceso en esta obra, quién lo usa y con qué permiso. Solo lectura: el correo queda como borrador.">
      {() => (
        <>
          <div className="conectores">
            {CONECTORES_OBRA.map((c) => (
              <article key={c.id} className={`conector conector-${c.id}`}>
                <header>
                  <span className={`sw sw-${c.id} conector-sigla`}>{SIGLA[c.id]}</span>
                  <div>
                    <h3>{c.nombre}</h3>
                    <span className={`pill ${c.estado === 'demo' ? '' : 'pill-en_linea'}`}>{c.estado}</span>
                  </div>
                </header>
                <p>{c.para}</p>
                <ul className="permisos">{c.permisos.map((p) => <li key={p} className="permiso-si">{p}</li>)}</ul>
                <div className="conector-usan">
                  <span className="meta">Lo usan {c.usan.length}:</span>
                  <span className="avatares">
                    {c.usan.slice(0, 8).map((id) => { const n = nodo(id)!; return <span key={id} title={`${n.nombre} · ${n.cargo}`}><Avatar nombre={n.nombre} area={n.area} tam={26} /></span>; })}
                  </span>
                </div>
              </article>
            ))}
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
