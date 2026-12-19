import 'server-only';
import { redirect } from 'next/navigation';
import { contexto } from './datos';

// Resuelve sesión y obra para una página. Sin sesión → /entrar. Sin obras → la página muestra «Pedir acceso».
export async function resolverPagina(searchParams: Promise<{ obra?: string }>) {
  const { obra } = await searchParams;
  const ctx = await contexto(obra);
  if (ctx.modo === 'sin_sesion') redirect('/entrar');
  return ctx;
}
