import { MarcoDemo } from '@/components/MarcoDemo';
import { Organigrama } from '@/components/Organigrama';
import { ORGANIGRAMA } from '@/lib/demo/obra';
import { CONECTORES } from '@/lib/demo/conectores';
import { nodoDeRol } from '@/lib/demo/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Organigrama · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const radios = ORGANIGRAMA.filter((n) => n.radio);
  const enLinea = radios.filter((n) => n.radio!.estado === 'en_linea').length;
  return (
    <MarcoDemo searchParams={searchParams} seccion="organigrama" nombre="Organigrama de obra"
      bajada="Quién es quién en la obra. Toca a una persona para ver su perfil, los conectores que usa y sus permisos.">
      {(rol) => (
        <>
          <div className="kpis">
            <div className="kpi"><span className="kpi-num">{ORGANIGRAMA.length}</span><span className="kpi-txt">personas con cargo</span></div>
            <div className="kpi"><span className="kpi-num">{enLinea}/{radios.length}</span><span className="kpi-txt">radios en línea</span></div>
            <div className="kpi"><span className="kpi-num">{CONECTORES.length}</span><span className="kpi-txt">conectores de la obra</span></div>
          </div>
          <section className="panel org-panel">
            <Organigrama rol={rol} yo={nodoDeRol(rol)} />
          </section>
        </>
      )}
    </MarcoDemo>
  );
}
