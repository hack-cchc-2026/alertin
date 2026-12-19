import { MarcoDemo } from '@/components/MarcoDemo';
import { ListaAutomatizaciones } from '@/components/Automatizaciones';
import { AUTOMATIZACIONES } from '@/lib/demo/obra';
import '../automatizaciones.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Automatizaciones · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="automatizaciones" nombre="Automatizaciones" bajada="">
      {(rol) => <ListaAutomatizaciones items={AUTOMATIZACIONES.filter((a) => a.roles.includes(rol))} puedeCambiar={rol === 'AO'} />}
    </MarcoDemo>
  );
}
