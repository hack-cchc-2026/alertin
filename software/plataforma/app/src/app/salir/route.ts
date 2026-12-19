import { NextResponse, type NextRequest } from 'next/server';
import { supabaseConfigurado } from '@/lib/supabase/config';
import { supabaseServidor } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  if (supabaseConfigurado) {
    const sb = await supabaseServidor();
    await sb.auth.signOut();
  }
  return NextResponse.redirect(new URL('/entrar', request.nextUrl.origin), { status: 303 });
}
