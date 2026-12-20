import Link from 'next/link';
import { MarcoDemo } from '@/components/MarcoDemo';
import { Avatar } from '@/components/Avatar';
import { DISPOSITIVOS, nodo } from '@/lib/demo/obra';
import { ModulosCintura } from '@/components/ModulosCintura';
import { leerModulos } from '@/lib/agente-servidor';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dispositivos · Alertín' };

export default async function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const { obra: obraPedida } = await searchParams;
  const conObra = (ruta: string) => (obraPedida ? `${ruta}?obra=${encodeURIComponent(obraPedida)}` : ruta);
  const asignados = DISPOSITIVOS.filter((d) => d.asignado);
  const enLinea = DISPOSITIVOS.filter((d) => d.estado === 'en_linea');
  const ultima = Math.min(...enLinea.map((d) => d.senalHaceMin ?? Infinity));
  return (
    <MarcoDemo searchParams={searchParams} seccion="dispositivos" nombre="Dispositivos"
      bajada="Los módulos de cintura conectados y su monitor en tiempo real.">
      {async () => {
        const lectura = await leerModulos();
        return (
          <>
            <ModulosCintura lectura={lectura} conObra={conObra} />

            <p className="seccion-ejemplo">Ejemplo · radios de la obra demo</p>
            <div className="kpis">
              <div className="kpi"><span className="kpi-num">{asignados.length}/{DISPOSITIVOS.length}</span><span className="kpi-txt">radios asignadas</span></div>
              <div className="kpi"><span className="kpi-num kpi-ok">{enLinea.length}</span><span className="kpi-txt">en línea ahora</span></div>
              <div className="kpi"><span className="kpi-num">{ultima === 0 ? 'ahora' : `${ultima} min`}</span><span className="kpi-txt">última señal</span></div>
              <div className="kpi"><span className="kpi-num kpi-gris">sin medir</span><span className="kpi-txt">batería (la placa no la mide)</span></div>
              <div className="kpi"><span className="kpi-num">{asignados.length}</span><span className="kpi-txt">tarjetas NFC asignadas</span></div>
            </div>

            <section className="panel">
              <h2>Radios vinculadas a personas</h2>
              <div className="tabla-envoltura">
                <table className="tabla tabla-dispositivos">
                  <thead><tr><th>Radio</th><th>Persona</th><th>Estado</th><th>Última señal</th><th>Batería</th><th>Tipo</th></tr></thead>
                  <tbody>
                    {DISPOSITIVOS.map((d) => {
                      const n = d.asignado ? nodo(d.asignado) : undefined;
                      return (
                        <tr key={d.id}>
                          <td><strong>{d.id}</strong></td>
                          <td>{n ? <span className="persona-celda"><Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={28} /><span>{n.nombre}<br /><span className="meta">{n.cargo}</span></span></span> : <span className="meta">Sin asignar</span>}</td>
                          <td><span className={`pill pill-${d.estado}`}>{d.estado === 'en_linea' ? 'En línea' : d.estado === 'sin_senal' ? 'Sin señal' : 'Sin asignar'}</span></td>
                          <td>{d.senalHaceMin === null ? '—' : d.senalHaceMin === 0 ? 'ahora' : d.senalHaceMin >= 120 ? `hace ${Math.round(d.senalHaceMin / 60)} h` : `hace ${d.senalHaceMin} min`}</td>
                          <td className="meta">{d.bateria}</td>
                          <td className="meta">{d.tipo}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="meta">Las fichas de cada persona están en el <Link href="/organigrama">organigrama</Link>.</p>
            </section>

            <section className="panel proximamente">
              <h2>Próximamente</h2>
              <div className="proximo-grid">
                <div className="proximo"><strong>Cámaras de avance</strong><span className="meta">Fotos diarias de losas y fachada para comparar contra el programa.</span></div>
                <div className="proximo"><strong>Sensores de obra</strong><span className="meta">Anemómetro de grúa, temperatura de hormigón, ruido.</span></div>
                <div className="proximo"><strong>Control de acceso</strong><span className="meta">Torniquetes con tarjeta, para la asistencia del día.</span></div>
              </div>
              <p className="meta">Todavía no están desarrollados: se muestran para dibujar hacia dónde crece la plataforma.</p>
            </section>
          </>
        );
      }}
    </MarcoDemo>
  );
}
