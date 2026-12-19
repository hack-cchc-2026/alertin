import 'server-only';
import { cookies } from 'next/headers';
import { COOKIE_ROL, rolValido, type RolDemo } from './roles';

export async function rolDemo(): Promise<RolDemo> {
  const c = await cookies();
  return rolValido(c.get(COOKIE_ROL)?.value);
}
