import { Onboarding } from '@/components/Onboarding';
import { supabaseConfigurado } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Crear tu cuenta · Alertín' };

// Pantalla pública, antes de entrar. En modo ejemplo no envía mensajes ni crea cuentas.
export default function Pagina() {
  const numero = (process.env.NEXT_PUBLIC_ALERTIN_WHATSAPP ?? '').replace(/\D/g, '');
  return <Onboarding numeroAlertin={numero.length >= 8 && numero.length <= 15 ? numero : null} ejemplo={!supabaseConfigurado} />;
}
