import { MarcoDemo } from '@/components/MarcoDemo';
import { ConsolaConectores } from '@/components/ConsolaConectores';
import '../conectores.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Conectores · Alertín' };

// Una sola página: arriba lo que la obra usa, abajo el catálogo completo de la consola. Modo ejemplo.
export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="conectores" nombre="Conectores" bajada="">
      {(rol) => <ConsolaConectores puedeCambiar={rol === 'AO'} />}
    </MarcoDemo>
  );
}
