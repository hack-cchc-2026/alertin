import { MarcoDemo } from '@/components/MarcoDemo';
import { Organigrama } from '@/components/Organigrama';
import { CONECTORES_OBRA, ORGANIGRAMA } from '@/lib/demo/obra';
import { nodoDeRol } from '@/lib/demo/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Organigrama · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const radios = ORGANIGRAMA.filter((n) => n.radio);
  const enLinea = radios.filter((n) => n.radio!.estado === 'en_linea').length;
  const cuadrillas = ORGANIGRAMA.reduce((s, n) => s + (n.cuadrilla ?? 0), 0);
  return (
    <MarcoDemo searchParams={searchParams} seccion="organigrama" nombre="Organigrama de obra"
      bajada="Quién es quién, con qué radio, qué puede pedirle a Alertín y qué software tiene conectado. Toca una persona para ver su ficha.">
      {(rol) => (
        <>
          <div className="kpis">
            <div className="kpi"><span className="kpi-num">{ORGANIGRAMA.length}</span><span className="kpi-txt">personas con cargo</span></div>
            <div className="kpi"><span className="kpi-num">{enLinea}/{radios.length}</span><span className="kpi-txt">radios en línea</span></div>
            <div className="kpi"><span className="kpi-num">{cuadrillas}</span><span className="kpi-txt">en cuadrillas de partida</span></div>
            <div className="kpi"><span className="kpi-num">{CONECTORES_OBRA.length}</span><span className="kpi-txt">conectores de la obra</span></div>
          </div>
          <section className="panel org-panel">
            <Organigrama rol={rol} yo={nodoDeRol(rol)} />
            <p className="org-leyenda">
              <span><i className="ley-linea" /> depende de</span>
              <span><i className="ley-lateral" /> inspección (fuera de la línea de mando)</span>
              <span><i className="ley-conversan" /> se coordinan por radio</span>
              <span><span className="punto punto-en_linea" /> en línea</span>
              <span><span className="punto punto-sin_senal" /> sin señal</span>
            </p>
          </section>
        </>
      )}
    </MarcoDemo>
  );
}
