'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

// Cliente del navegador con la llave publicable + la sesión del usuario. Solo para Realtime y lecturas bajo RLS.
let cliente: SupabaseClient | null = null;
export function supabaseNavegador(): SupabaseClient {
  cliente ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY);
  return cliente;
}
