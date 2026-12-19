import { MarcoDemo } from '@/components/MarcoDemo';
import { ListaAutomatizaciones } from '@/components/Automatizaciones';
import { AUTOMATIZACIONES } from '@/lib/demo/obra';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Automatizaciones · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="automatizaciones" nombre="Automatizaciones y alertas"
      bajada="Lo que Alertín hace solo, cuándo lo hizo por última vez y cuántas veces hoy. Avisa y propone; las decisiones las toma una persona.">
      {(rol) => {
        const mias = AUTOMATIZACIONES.filter((a) => a.roles.includes(rol));
        return (
          <>
            {rol !== 'AO' ? <p className="aviso-rol">Ves las automatizaciones que te afectan. Solo la administración las enciende o apaga.</p> : null}
            <ListaAutomatizaciones items={mias} puedeCambiar={rol === 'AO'} />
            <p className="meta">Modo ejemplo: los interruptores no se guardan.</p>
          </>
        );
      }}
    </MarcoDemo>
  );
}
