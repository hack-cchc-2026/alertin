import { Franja } from '@/components/Franja';
import { SinAcceso } from '@/components/SinAcceso';
import { datosModulo } from '@/lib/datos';
import { resolverPagina } from '@/lib/pagina';

export const dynamic = 'force-dynamic';

// Franja: la vista chica para proyectar (cargo grande + estado del módulo). Pide sesión como el resto.
export default async function PaginaFranja({ searchParams }: { searchParams: Promise<{ obra?: string }> }) {
  const ctx = await resolverPagina(searchParams);
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const datos = await datosModulo(ctx.obra.id, ctx.modo);
  return (
    <>
      {ctx.modo === 'ejemplo' ? (
        <div className="franja-ejemplo" role="status">MODO EJEMPLO · datos ficticios · Supabase sin configurar</div>
      ) : null}
      {ctx.obra.pausada ? <div className="franja-pausa" role="status">Alertín está en pausa en esta obra: no responde por radio ni WhatsApp.</div> : null}
      <Franja key={ctx.obra.id} modo={ctx.modo} obraId={ctx.obra.id} obraNombre={ctx.obra.nombre} {...datos} />
    </>
  );
}
