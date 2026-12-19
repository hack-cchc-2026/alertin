import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigurado } from '@/lib/supabase/config';

// Refresca la sesión de Supabase en cada pedido y manda a /entrar a quien no tiene sesión.
// Sin Supabase configurado (modo ejemplo) no hace nada.
const PUBLICAS = ['/entrar', '/auth/', '/conectores', '/logos/', '/onboarding', '/api/asistencia', '/legal/'];

export async function proxy(request: NextRequest) {
  if (!supabaseConfigurado) return NextResponse.next();

  let respuesta = NextResponse.next({ request });
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await sb.auth.getUser();
  const ruta = request.nextUrl.pathname;
  if (!data.user && !PUBLICAS.some((p) => ruta === p || ruta.startsWith(p.endsWith('/') ? p : `${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = '/entrar';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return respuesta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|webp)$).*)'],
};
