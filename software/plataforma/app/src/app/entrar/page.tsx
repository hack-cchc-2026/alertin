import { redirect } from 'next/navigation';
import { supabaseConfigurado } from '@/lib/supabase/config';
import { supabaseServidor } from '@/lib/supabase/server';
import { entrarConGoogle } from './acciones';

export const metadata = { title: 'Entrar · Alertín' };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  if (supabaseConfigurado) {
    const sb = await supabaseServidor();
    const { data } = await sb.auth.getUser();
    if (data.user) redirect('/');
  }
  return (
    <main className="entrar">
      <div className="tarjeta-entrar">
        <p className="sobretitulo">Alertín · la radio de la obra, con cerebro</p>
        <h1>Entrar</h1>
        <p>Oficina de obra: entra con tu cuenta de Google. Solo ves las obras donde tienes una invitación activa.</p>
        {supabaseConfigurado ? (
          <form action={entrarConGoogle}>
            <button className="boton boton-primario boton-grande" type="submit">Continuar con Google</button>
          </form>
        ) : (
          <p className="aviso-ejemplo">
            Supabase no está configurado: la app está en <strong>modo ejemplo</strong> y no pide login.{' '}
            <a href="/">Ir al monitor</a>
          </p>
        )}
        {error ? <p className="error">No se pudo entrar. Vuelve a intentarlo.</p> : null}
        <p className="pie-entrar">¿Primera vez? <a href="/onboarding?vista=cuenta">Crea tu cuenta y conecta tu WhatsApp</a>.</p>
        <p className="pie-entrar">Terreno no usa esta pantalla: entra con su tarjeta en el módulo o por WhatsApp.</p>
      </div>
    </main>
  );
}
