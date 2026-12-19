// Sin estas dos variables la app corre en «modo ejemplo» (datos ficticios rotulados), para no bloquear a nadie.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_KEY);
