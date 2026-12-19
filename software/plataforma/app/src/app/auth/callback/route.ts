import { NextResponse, type NextRequest } from 'next/server';
import { supabaseServidor } from '@/lib/supabase/server';

// Vuelta del login con Google: cambia el código por la sesión y entra al monitor.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const codigo = url.searchParams.get('code');
  if (codigo) {
    const sb = await supabaseServidor();
    const { error } = await sb.auth.exchangeCodeForSession(codigo);
    if (!error) return NextResponse.redirect(new URL('/', url.origin));
  }
  return NextResponse.redirect(new URL('/entrar?error=1', url.origin));
}
