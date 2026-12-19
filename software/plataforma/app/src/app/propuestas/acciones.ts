'use server';
import { revalidatePath } from 'next/cache';
import { supabaseConfigurado } from '@/lib/supabase/config';
import { supabaseServidor } from '@/lib/supabase/server';

// Aprobar o rechazar un REPORTE. Quien decide si se puede es la base (public.decidir_propuesta revisa el cargo,
// la obra y que no esté pausada); aquí solo se llama con la sesión del usuario.
export async function decidir(id: string, aprobar: boolean): Promise<{ ok: boolean; mensaje?: string }> {
  if (!supabaseConfigurado) return { ok: false, mensaje: 'Modo ejemplo: no se guarda.' };
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, mensaje: 'Propuesta no válida.' };
  const sb = await supabaseServidor();
  const { error } = await sb.rpc('decidir_propuesta', { p_id: id, p_aprobar: aprobar === true });
  if (error) return { ok: false, mensaje: error.message };
  revalidatePath('/propuestas');
  return { ok: true };
}
