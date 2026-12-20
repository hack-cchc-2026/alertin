import Link from 'next/link';
import { Encabezado } from '@/components/Encabezado';
import { SinAcceso } from '@/components/SinAcceso';
import { SinPermisoRol } from '@/components/SinPermisoRol';
import { resolverPagina } from '@/lib/pagina';
import { puedeVer } from '@/lib/demo/roles';
import { rolDemo } from '@/lib/demo/rol-servidor';
import { configAgente, leerModulos } from '@/lib/agente-servidor';
import { esIdModulo, urlEsquema, urlMonitor } from '@/lib/modulos-cintura';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ modulo: string }> }) {
  const { modulo } = await params;
  return { title: `${esIdModulo(modulo) ? modulo : 'Módulo'} · Monitor · Alertín`, referrer: 'no-referrer' as const };
}

// Monitor en tiempo real de un módulo de cintura: el /firmware del servidor del agente, incrustado en solo lectura.
// El token de monitor NO escribe (el agente rechaza toda escritura con él); igual llega solo a los cargos que ven Dispositivos.
export default async function Pagina({ params, searchParams }: {
  params: Promise<{ modulo: string }>;
  searchParams: Promise<{ obra?: string; ver?: string }>;
}) {
  const { modulo } = await params;
  if (!esIdModulo(modulo)) notFound();
  const sp = await searchParams;
  const ctx = await resolverPagina(Promise.resolve({ obra: sp.obra }));
  if (ctx.modo === 'sin_obras') return <SinAcceso correo={ctx.correo} />;
  const rol = await rolDemo();
  const encabezado = <Encabezado activo="dispositivos" modo={ctx.modo} obra={ctx.obra} obras={ctx.obras} correo={ctx.correo} />;
  if (!puedeVer(rol, 'dispositivos')) return <>{encabezado}<SinPermisoRol rol={rol} seccion="Monitor del módulo" /></>;

  const q = (extra?: string) => {
    const u = new URLSearchParams();
    if (sp.obra) u.set('obra', sp.obra);
    if (extra) u.set('ver', extra);
    const s = u.toString();
    return s ? `?${s}` : '';
  };
  const esquema = sp.ver === 'esquema';
  const cfg = configAgente();
  const lectura = cfg ? await leerModulos() : null;
  const responde = lectura?.estado === 'ok';
  const m = lectura?.modulos.find((x) => x.modulo === modulo);

  return (
    <>
      {encabezado}
      <main className="pagina mon">
        <header className="mon-cabeza">
          <Link className="mon-volver" href={`/dispositivos${q()}`}>← Dispositivos</Link>
          <h1 className="mon-titulo">{esquema ? 'Esquema' : 'Monitor'} <span>· {modulo}</span></h1>
          {m ? (
            <span className={`mc-estado ${m.enLinea ? 'is-on' : 'is-off'}`}>
              <span className={`mc-punto ${m.enLinea ? 'mc-punto-on' : 'mc-punto-off'}`} aria-hidden />{m.enLinea ? 'En línea' : 'Sin señal'}
            </span>
          ) : responde ? <span className="meta">sin telemetría todavía</span> : null}
          {cfg && responde ? (
            <nav className="mon-acc">
              {esquema
                ? <Link className="boton" href={`/dispositivos/${modulo}${q()}`}>Monitor</Link>
                : <Link className="boton" href={`/dispositivos/${modulo}${q('esquema')}`}>Esquema de conexiones</Link>}
            </nav>
          ) : null}
        </header>
        {cfg && responde ? (
          <iframe
            className="mon-marco"
            title={esquema ? `Esquema de conexiones del módulo ${modulo}` : `Monitor en tiempo real del módulo ${modulo}`}
            src={esquema ? urlEsquema(cfg.origen, cfg.token) : urlMonitor(cfg.origen, modulo, cfg.token)}
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin"
            allow="autoplay"
          />
        ) : (
          <div className="mc-vacio">
            <span className="mc-punto mc-punto-off" aria-hidden />
            <div>
              <strong>{cfg ? 'El servidor del agente no responde' : 'Monitor sin conectar'}</strong>
              <p className="meta">{cfg ? 'Reintenta en unos segundos.' : 'Falta enlazar la plataforma con el servidor del agente.'}</p>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
