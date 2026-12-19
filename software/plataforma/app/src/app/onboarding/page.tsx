import { OnboardingInicio, type VistaOnboarding } from '@/components/OnboardingInicio';
import { supabaseConfigurado } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Onboarding · Alertín' };

const VISTAS: VistaOnboarding[] = ['invitar', 'masiva', 'cuenta'];

// Pantalla pública. Invitar (enlace + QR), carga masiva (CSV) o crear la propia cuenta.
// En la demo no envía mensajes, no crea cuentas y no escribe en ninguna base.
export default async function Pagina({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  const numero = (process.env.NEXT_PUBLIC_ALERTIN_WHATSAPP ?? '').replace(/\D/g, '');
  return (
    <OnboardingInicio
      vista={VISTAS.includes(vista as VistaOnboarding) ? (vista as VistaOnboarding) : 'invitar'}
      numeroAlertin={numero.length >= 8 && numero.length <= 15 ? numero : null}
      ejemplo={!supabaseConfigurado}
    />
  );
}
