import { MarcoDemo } from '@/components/MarcoDemo';
import { ListaComunicaciones, RegistroAcciones } from '@/components/Filtrables';
import { COMUNICACIONES, REGISTRO, RESUMENES, nodo } from '@/lib/demo/obra';
import { nodoDeRol, veTodoElCanal } from '@/lib/demo/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Comunicaciones · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="comunicaciones" nombre="Comunicaciones de hoy"
      bajada="Radio transcrita por tramos, WhatsApp, llamadas, correos y planos enviados. Cada 2 horas Alertín le manda un resumen a la administradora.">
      {(rol) => {
        if (!veTodoElCanal(rol)) {
          const yo = nodo(nodoDeRol(rol))!;
          const mias = COMUNICACIONES.filter((c) => yo.canales.includes(c.canal) || c.para === yo.id || c.de === yo.id);
          return (
            <>
              <p className="aviso-rol">Como {yo.cargo.toLowerCase()} ves solo {yo.canales.join(' y ')} y lo que Alertín te envió a ti. Los otros canales y el resumen cada 2 h son de la administración.</p>
              <ListaComunicaciones items={mias} />
            </>
          );
        }
        return (
          <>
            <section className="panel">
              <h2>Resumen cada 2 horas</h2>
              <div className="resumenes">
                {RESUMENES.map((r) => (
                  <article key={r.hora} className="resumen">
                    <header><span className="resumen-hora">{r.hora}</span><span className="meta">{r.rango} · enviado por WhatsApp</span></header>
                    <ul>{r.puntos.map((p) => <li key={p} className={p.startsWith('⚠') ? 'resumen-alerta' : undefined}>{p.replace(/^⚠\s*/, '')}</li>)}</ul>
                  </article>
                ))}
              </div>
              <p className="meta">Resúmenes escritos como ejemplo para la demo.</p>
            </section>
            <ListaComunicaciones items={COMUNICACIONES} />
            <RegistroAcciones items={REGISTRO} />
          </>
        );
      }}
    </MarcoDemo>
  );
}
