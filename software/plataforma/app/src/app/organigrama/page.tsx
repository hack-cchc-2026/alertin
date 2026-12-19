import { MarcoDemo } from '@/components/MarcoDemo';
import { Organigrama } from '@/components/Organigrama';
import { ORGANIGRAMA } from '@/lib/demo/obra';
import { CONECTORES } from '@/lib/demo/conectores';
import { nodoDeRol } from '@/lib/demo/roles';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Organigrama · Alertín' };

export default function Pagina({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const radios = ORGANIGRAMA.filter((n) => n.radio);
  const enLinea = radios.filter((n) => n.radio!.estado === 'en_linea').length;
  return (
    <MarcoDemo searchParams={searchParams} seccion="organigrama" nombre="Organigrama de obra"
      bajada={`Toca a una persona para ver su perfil, sus conectores y sus permisos · ${ORGANIGRAMA.length} personas · ${enLinea}/${radios.length} radios en línea · ${CONECTORES.length} conectores`}>
      {(rol) => (
        <section className="panel org-panel">
          <Organigrama rol={rol} yo={nodoDeRol(rol)} />
        </section>
      )}
    </MarcoDemo>
  );
}
