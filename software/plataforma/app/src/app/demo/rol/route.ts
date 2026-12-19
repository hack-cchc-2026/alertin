import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_ROL, rolValido, rutaInterna } from '@/lib/demo/roles';

// Cambia la «vista de demo como…». Solo una cookie de preferencia: no da ni quita permisos reales.
export function GET(request: NextRequest) {
  const rol = rolValido(request.nextUrl.searchParams.get('como'));
  const volver = rutaInterna(request.nextUrl.searchParams.get('volver'));
  const r = NextResponse.redirect(new URL(volver, request.url), 303);
  r.cookies.set(COOKIE_ROL, rol, { path: '/', sameSite: 'lax', httpOnly: true, maxAge: 60 * 60 * 24 * 7 });
  return r;
}
