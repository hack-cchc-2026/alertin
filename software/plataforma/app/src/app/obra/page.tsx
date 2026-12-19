import { MarcoDemo } from '@/components/MarcoDemo';
import { consultar, plataformaConfigurada, type Resultado } from '@/lib/plataforma-planos';
import { PROYECTO_DEMO as P, diaDotacion, type Avance, type Incidencia, type Lamina, type Protocolo, type Inspeccion, type NoConformidad } from '@/lib/proyecto';
import { diaSemana } from '@/lib/dotacion';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Obra · Alertín' };

// La obra demo vista DESDE la plataforma de planos (en vivo, por su API) con respaldo local rotulado. Solo lectura.
type LamViva = Lamina & { anotaciones?: { revision: string; estado: string }[] };
const ESP: Record<string, string> = { arquitectura: 'Arquitectura', estructura: 'Estructura', sanitaria: 'Sanitaria', electrica: 'Eléctrica', climatizacion: 'Climatización', seguridad: 'Seguridad' };
const PRIO: Record<string, string> = { critica: 'pill-sin_senal', alta: 'pill-sin_senal', media: 'pill-lat-lento', baja: '' };
const EST: Record<string, string> = { aprobado: 'pill-en_linea', aprobado_con_observaciones: 'pill-lat-lento', rechazado: 'pill-sin_senal', detenido: 'pill-sin_senal', programado: '' };
const fecha = (f: string | null) => (f ? `${Number(f.slice(8, 10))}-${f.slice(5, 7)}` : '—');

function Origen({ r }: { r: Resultado<unknown> }) {
  return r.ok
    ? <span className="pill pill-en_linea" title={`Respondió en ${r.ms} ms`}>En vivo · plataforma de planos</span>
    : <span className="pill pill-lat-lento" title={r.motivo}>Respaldo local · {r.motivo}</span>;
}

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="obra" nombre="Obra · proyecto demo"
      bajada="Lo que Alertín consulta en la plataforma de planos de la obra: láminas y revisiones, avance, calidad e incidencias. Solo lectura. Todo es ficticio salvo las cotas del edificio.">
      {async () => {
        const [rS01, rLam, rInc, rCal, rAvS1, rAvP8] = await Promise.all([
          consultar<{ lamina: LamViva }>('laminas', { codigo: 'S01' }),
          consultar<{ laminas: { codigo: string; revision_vigente: string; fecha_vigente: string }[] }>('laminas'),
          consultar<{ abiertas: Incidencia[]; cerradas: Incidencia[]; terreno: { id: string; tipo: string; titulo: string; estado: string }[] }>('incidencias'),
          consultar<{ protocolos: Protocolo[]; inspecciones_ito: Inspeccion[]; no_conformidades: NoConformidad[] }>('calidad'),
          consultar<{ partidas: Avance[] }>('avance', { piso: 'S01' }),
          consultar<{ partidas: Avance[] }>('avance', { piso: 'P08' }),
        ]);
        // Láminas: la vigente de cada una sale de la plataforma si respondió; el historial, del proyecto.
        const vivas = rLam.ok ? new Map(rLam.datos.laminas.map((l) => [l.codigo, l])) : null;
        const anotS01 = rS01.ok ? rS01.datos.lamina.anotaciones ?? [] : [];
        const laminas: LamViva[] = P.laminas.map((l) => ({ ...l, ...(vivas?.get(l.codigo) ? { revision_vigente: vivas.get(l.codigo)!.revision_vigente, fecha_vigente: vivas.get(l.codigo)!.fecha_vigente } : {}), anotaciones: l.codigo === 'S01' ? anotS01 : [] }));
        const abiertas = rInc.ok ? rInc.datos.abiertas : P.incidencias.filter((i) => i.estado === 'abierta');
        const cerradas = rInc.ok ? rInc.datos.cerradas : P.incidencias.filter((i) => i.estado !== 'abierta');
        const terreno = rInc.ok ? rInc.datos.terreno : [];
        const cal = rCal.ok ? rCal.datos : P.calidad;
        const avance = [...(rAvS1.ok ? rAvS1.datos.partidas : P.avance.filter((a) => a.piso === 'S01')), ...(rAvP8.ok ? rAvP8.datos.partidas : P.avance.filter((a) => a.piso === 'P08')),
          ...P.avance.filter((a) => !['S01', 'P08'].includes(a.piso))];
        const hoy = diaDotacion();
        const enVivo = [rS01, rLam, rInc, rCal, rAvS1, rAvP8].filter((r) => r.ok).length;
        return (
          <>
            <div className="kpis">
              <div className="kpi"><span className="kpi-num">{P.ficha.avance_fisico.real_pct} %</span><span className="kpi-txt">avance real · programado {P.ficha.avance_fisico.programado_pct} %</span></div>
              <div className="kpi"><span className={`kpi-num ${abiertas.length ? '' : 'kpi-ok'}`}>{abiertas.length}</span><span className="kpi-txt">incidencias abiertas{terreno.length ? ` + ${terreno.length} de terreno por validar` : ''}</span></div>
              <div className="kpi"><span className="kpi-num">{hoy.total}</span><span className="kpi-txt">personas en obra · {diaSemana(hoy.fecha)} {fecha(hoy.fecha)}{hoy.de_la_demo ? ' (jornada de la demo)' : ''}</span></div>
              <div className="kpi"><span className={`kpi-num ${enVivo === 6 ? 'kpi-ok' : 'kpi-gris'}`}>{enVivo}/6</span><span className="kpi-txt">{plataformaConfigurada() ? 'consultas en vivo a la plataforma' : 'plataforma sin configurar: respaldo local'}</span></div>
            </div>

            <section className="panel">
              <h2>El proyecto</h2>
              <p><strong>{P.ficha.nombre}</strong>: {P.ficha.que_es}. {P.ficha.etapa}.</p>
              <div className="tabla-envoltura"><table className="tabla">
                <thead><tr><th>Frente</th><th>Qué se hace</th><th>Lámina</th></tr></thead>
                <tbody>{P.ficha.frentes.map((f) => <tr key={f.piso}><td className="mono">{f.piso}</td><td>{f.que}</td><td className="mono">{f.lamina}</td></tr>)}</tbody>
              </table></div>
              <p className="meta">Constructora: {P.ficha.constructora} · mandante: {P.ficha.mandante} · ITO: {P.ficha.ito}. {P.ficha.edificio}.</p>
            </section>

            <section className="panel">
              <h2>Láminas y revisiones <Origen r={rLam} /></h2>
              <div className="tabla-envoltura"><table className="tabla">
                <thead><tr><th>Lámina</th><th>Especialidad</th><th>Nivel</th><th>Vigente</th><th>Historial</th></tr></thead>
                <tbody>{laminas.map((l) => (
                  <tr key={l.codigo}>
                    <td><strong className="mono">{l.codigo}</strong><br /><span className="meta">{l.titulo}</span></td>
                    <td>{ESP[l.especialidad] ?? l.especialidad}</td>
                    <td className="mono">{l.piso}</td>
                    <td style={{ whiteSpace: 'nowrap' }}><span className="pill pill-en_linea">rev. {l.revision_vigente}</span> <span className="meta">{fecha(l.fecha_vigente)}</span>
                      {l.anotaciones?.length ? <><br /><span className="pill pill-lat-lento">{l.anotaciones.map((a) => a.revision).join(', ')} por validar</span></> : null}</td>
                    <td className="meta">{l.revisiones.map((r) => `${r.revision} ${fecha(r.fecha)}${r.estado === 'reemplazada' ? ' (reemplazada)' : ''}`).join(' → ')}</td>
                  </tr>))}</tbody>
              </table></div>
              <p className="meta">Las anotaciones que pide terreno por WhatsApp («anota en el cruce C-4…») crean en la plataforma una revisión R03-A1, A2… pendiente de validar. <Origen r={rS01} /></p>
            </section>

            <section className="panel">
              <h2>Avance por partida y piso <Origen r={rAvS1} /></h2>
              <div className="tabla-envoltura"><table className="tabla">
                <thead><tr><th>Nivel</th><th>Partida</th><th>Real</th><th>Programado</th><th>Fuente</th></tr></thead>
                <tbody>{avance.map((a) => (
                  <tr key={a.piso + a.partida}>
                    <td className="mono">{a.piso}</td><td>{a.partida} · {a.nombre}</td>
                    <td><span className={`pill ${a.atraso ? 'pill-lat-lento' : a.real_pct >= 100 ? 'pill-en_linea' : ''}`}>{a.real_pct} %</span></td>
                    <td className="hora">{a.programado_pct} %</td><td className="meta">{a.fuente}</td>
                  </tr>))}</tbody>
              </table></div>
              <p className="meta">Corte {P.ficha.avance_fisico.corte}. Amarillo: bajo lo programado.</p>
            </section>

            <section className="panel">
              <h2>Calidad <Origen r={rCal} /></h2>
              <div className="tabla-envoltura"><table className="tabla">
                <thead><tr><th>Protocolo o ensayo</th><th>Nivel</th><th>Estado</th><th>Fecha</th><th>Revisa</th></tr></thead>
                <tbody>{cal.protocolos.map((p) => (
                  <tr key={p.id}>
                    <td><span className="mono">{p.id}</span> · {p.titulo}{p.obs ? <><br /><span className="meta">{p.obs}</span></> : null}</td>
                    <td className="mono">{p.piso}</td><td><span className={`pill ${EST[p.estado] ?? ''}`}>{p.estado.replace(/_/g, ' ')}</span></td>
                    <td className="hora">{fecha(p.fecha)}</td><td className="meta">{p.revisa}</td>
                  </tr>))}</tbody>
              </table></div>
              <h3>Inspecciones de la ITO</h3>
              <ul>{cal.inspecciones_ito.map((i) => <li key={i.id}><span className="mono">{i.id}</span> · {fecha(i.fecha)} · {i.tema}: <strong>{i.resultado.replace(/_/g, ' ')}</strong>. <span className="meta">{i.obs} ({i.inspector})</span></li>)}</ul>
              <h3>No conformidades</h3>
              <ul>{cal.no_conformidades.map((n) => <li key={n.id}><span className="mono">{n.id}</span> · {n.titulo} · <span className={`pill ${n.estado === 'abierta' ? 'pill-sin_senal' : 'pill-en_linea'}`}>{n.estado}</span> <span className="meta">{n.estado === 'abierta' ? `plazo ${fecha(n.plazo)} · ${n.responsable}` : `cerrada ${fecha(n.cierre)}`}</span></li>)}</ul>
            </section>

            <section className="panel">
              <h2>Incidencias <Origen r={rInc} /></h2>
              <div className="tabla-envoltura"><table className="tabla">
                <thead><tr><th>Incidencia</th><th>Nivel</th><th>Prioridad</th><th>Estado</th><th>Responsable</th></tr></thead>
                <tbody>{[...abiertas, ...cerradas].map((i) => (
                  <tr key={i.id}>
                    <td><span className="mono">{i.id}</span> · {i.titulo}<br /><span className="meta">{i.detalle}</span></td>
                    <td className="mono">{i.piso}</td><td><span className={`pill ${i.estado === 'abierta' ? PRIO[i.prioridad] ?? '' : ''}`}>{i.prioridad}</span></td>
                    <td>{i.estado === 'abierta' ? `abierta ${fecha(i.abierta)}` : `cerrada ${fecha(i.cerrada)}`}</td><td className="meta">{i.responsable}</td>
                  </tr>))}</tbody>
              </table></div>
              {terreno.length ? <p><strong>Reportadas por terreno con Alertín:</strong> {terreno.map((t) => `${t.titulo} (${t.estado === 'validado' ? 'validada' : 'por validar'})`).join(' · ')}</p> : null}
            </section>

            <section className="panel">
              <h2>Dotación de hoy por cargo</h2>
              <p className="meta">{diaSemana(hoy.fecha)} {fecha(hoy.fecha)}{hoy.de_la_demo ? ' · jornada de la demo' : ''} · {hoy.jornada === 'sin_faena' ? 'sin faena' : `${hoy.total} de ${P.ficha.dotacion_contratada} contratados`}{hoy.antes_de_las_8 != null ? ` · ${hoy.antes_de_las_8} antes de las 8:00` : ''}. Conteos sin nombres: así lo responde Alertín a «¿cuánta gente hay hoy?».</p>
              <div className="tabla-envoltura"><table className="tabla">
                <thead><tr><th>Cargo</th><th>Presentes</th><th>Contratados</th></tr></thead>
                <tbody>{hoy.por_cargo.filter((c) => c.presentes > 0).map((c) => <tr key={c.cargo}><td>{c.cargo}</td><td className="hora">{c.presentes}</td><td className="hora meta">{c.contratada}</td></tr>)}</tbody>
              </table></div>
              <p className="meta">Semana: {P.dotacion.map((d) => `${diaSemana(d.fecha).slice(0, 3)} ${d.total}`).join(' · ')}</p>
            </section>
            <p className="meta">{P._rotulo}</p>
          </>
        );
      }}
    </MarcoDemo>
  );
}
