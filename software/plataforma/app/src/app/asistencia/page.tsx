import { MarcoDemo } from '@/components/MarcoDemo';
import { Avatar } from '@/components/Avatar';
import { ASISTENCIA_HOY, FUENTE_ASISTENCIA, nodo } from '@/lib/demo/obra';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Asistencia · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const presentes = ASISTENCIA_HOY.filter((m) => m.presente).length;
  return (
    <MarcoDemo searchParams={searchParams} seccion="asistencia" nombre="Asistencia de hoy"
      bajada="Entrada por tarjeta en el torniquete. Alertín responde «¿llegó tal persona?» por WhatsApp, una persona por consulta y solo a cargos autorizados.">
      {() => (
        <>
          <div className="kpis">
            <div className="kpi"><span className="kpi-num kpi-ok">{presentes}</span><span className="kpi-txt">en obra</span></div>
            <div className="kpi"><span className="kpi-num">{ASISTENCIA_HOY.length - presentes}</span><span className="kpi-txt">sin marca hoy</span></div>
            <div className="kpi"><span className="kpi-num kpi-gris">sin RUT</span><span className="kpi-txt">ni rankings de puntualidad</span></div>
          </div>
          <section className="panel">
            <h2>Personas del organigrama</h2>
            <div className="tabla-envoltura">
              <table className="tabla">
                <thead><tr><th>Persona</th><th>Estado</th><th>Entrada</th><th>Nota</th></tr></thead>
                <tbody>
                  {ASISTENCIA_HOY.map((m) => {
                    const n = nodo(m.nodo)!;
                    return (
                      <tr key={m.nodo}>
                        <td><span className="persona-celda"><Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={28} /><span>{n.nombre}<br /><span className="meta">{n.cargo}</span></span></span></td>
                        <td><span className={`pill ${m.presente ? 'pill-en_linea' : ''}`}>{m.presente ? 'En obra' : 'Sin marca'}</span></td>
                        <td className="hora">{m.hora_entrada ?? '—'}</td>
                        <td className="meta">{m.nota ?? ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="meta">Fuente: {FUENTE_ASISTENCIA}. Revisión humana antes de cualquier decisión sobre una persona.</p>
          </section>
          <section className="panel">
            <h2>Así lo consulta Alertín por WhatsApp</h2>
            <div className="chat">
              <p className="burbuja burbuja-yo">¿A qué hora llegó el capataz de moldaje?</p>
              <p className="burbuja">Pedro Soto (capataz de moldaje) marcó entrada a las 07:42. Fuente: control de acceso (datos de ejemplo).</p>
            </div>
            <p className="meta mono">GET /api/asistencia?obra=CCHC&amp;persona=capataz moldaje · Authorization: Bearer …</p>
          </section>
        </>
      )}
    </MarcoDemo>
  );
}
