import { InvitacionNoValida, OnboardingPersona } from '@/components/OnboardingPersona';
import { leerCodigo } from '@/lib/invitacion';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tu invitación · Alertín', robots: { index: false, follow: false } };

// Página pública de cada persona invitada (enlace o QR). En la demo el código no da acceso ni crea cuentas.
export default async function Pagina({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  const inv = leerCodigo(codigo);
  if (!inv) return <InvitacionNoValida />;
  const numero = (process.env.NEXT_PUBLIC_ALERTIN_WHATSAPP ?? '').replace(/\D/g, '');
  return <OnboardingPersona inv={inv} numeroAlertin={numero.length >= 8 && numero.length <= 15 ? numero : null} />;
}
