import { Encabezado } from '@/components/Encabezado';
import { SinAcceso } from '@/components/SinAcceso';
import { datosBitacora } from '@/lib/datos';
import { resolverPagina } from '@/lib/pagina';
import { SinPermisoRol } from '@/components/SinPermisoRol';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';
import { ACCION, CARGOS, DECISION, hora } from '@/lib/tipos';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bitácora · Alertín' };

function usd(v: number | string | null) {
  if (v === null || v === undefined) return '—';
  return `US$ ${Number(v).toFixed(4)}`;
}

// Bitácora de la obra: cada consulta con su decisión y su fuente, y cada acción que tomó Alertín.
// No rankea personas: no hay totales por persona.
export default async function Bitacora({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  if (!puedeVer(rol, 'bitacora')) {
    return (
      <>
        <Encabezado activo="bitacora" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
        <SinPermisoRol rol={rol} seccion="Bitácora" />
      </>
    );
  }
  const { consultas, acciones } = await datosBitacora(ctx.obra.id, ctx.modo);
  const costo = consultas.reduce((s, c) => s + Number(c.costo_usd ?? 0), 0);
  return (
    <>
      <Encabezado activo="bitacora" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />
      <main className="pagina">
        <div className="titulo-pagina">
          <h1>Bitácora</h1>
          <p className="meta">
            {consultas.length} consultas · {acciones.length} acciones · costo de IA de la obra {usd(costo)} · solo se agrega, nunca se edita
          </p>
        </div>

        <section className="panel">
          <h2>Consultas</h2>
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Hora</th><th>Canal</th><th>Cargo</th><th>Pregunta</th><th>Decisión</th><th>Clase</th><th>Herramienta</th><th>Fuente</th><th>Costo</th>
                </tr>
              </thead>
              <tbody>
                {consultas.length === 0 ? <tr><td colSpan={9} className="vacio">Sin consultas todavía.</td></tr> : null}
                {consultas.map((c) => (
                  <tr key={c.id}>
                    <td className="hora">{hora(c.creado_en)}</td>
                    <td>{c.canal}{c.boton ? ` · ${c.boton}` : ''}</td>
                    <td>{c.cargo ? CARGOS[c.cargo] ?? c.cargo : '—'}</td>
                    <td>
                      <p className="pregunta">«{c.texto}»</p>
                      {c.respuesta ? <p className="respuesta">{c.respuesta}</p> : null}
                    </td>
                    <td><span className={`decision decision-${c.decision}`}>{DECISION[c.decision]}</span></td>
                    <td>{c.clase ?? '—'}</td>
                    <td className="mono">{c.herramienta ?? '—'}</td>
                    <td>{c.fuente ?? <em>sin fuente</em>}</td>
                    <td className="mono">{usd(c.costo_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <h2>Acciones</h2>
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead>
                <tr><th>Hora</th><th>Acción</th><th>Para</th><th>Qué</th><th>Estado</th><th>Fuente</th></tr>
              </thead>
              <tbody>
                {acciones.length === 0 ? <tr><td colSpan={6} className="vacio">Sin acciones todavía.</td></tr> : null}
                {acciones.map((a) => (
                  <tr key={a.id}>
                    <td className="hora">{hora(a.creado_en)}</td>
                    <td><span className={`chip chip-${a.tipo}`}>{ACCION[a.tipo]}</span></td>
                    <td>{a.destino}</td>
                    <td>{a.resumen}</td>
                    <td>{a.estado.replace('_', ' ')}</td>
                    <td>{a.fuente ?? <em>sin fuente</em>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="meta">El correo queda siempre como borrador: lo envía una persona.</p>
        </section>
      </main>
    </>
  );
}
