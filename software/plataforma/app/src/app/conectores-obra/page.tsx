import { MarcoDemo } from '@/components/MarcoDemo';
import { ConsolaConectores } from '@/components/ConsolaConectores';
import '../conectores.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Conectores · Alertín' };

// Conectores de la obra en una sola página: arriba los que se usan, con su estado REAL (monitor del agente), y abajo el
// catálogo completo. Cambiar permisos o conectar es de ejemplo: solo cambia la pantalla.
export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  return (
    <MarcoDemo searchParams={searchParams} seccion="conectores" nombre="Conectores"
      bajada="Lo que Alertín usa en esta obra y si está vivo ahora. Solo lectura: lo que crea queda como borrador o propuesta.">
      {(rol) => <ConsolaConectores puedeCambiar={rol === 'AO' || rol === 'JT'} />}
    </MarcoDemo>
  );
}
