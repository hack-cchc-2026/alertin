'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseConfigurado } from '@/lib/supabase/config';
import { supabaseServidor } from '@/lib/supabase/server';

// Login de oficina con Google vía Supabase Auth. La URL de vuelta tiene que estar en
// Supabase → Authentication → URL Configuration → Redirect URLs (si no, Supabase la rechaza).
export async function entrarConGoogle() {
  if (!supabaseConfigurado) redirect('/');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https');
  const sb = await supabaseServidor();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${proto}://${host}/auth/callback` },
  });
  if (error || !data.url) redirect('/entrar?error=1');
  redirect(data.url);
}
