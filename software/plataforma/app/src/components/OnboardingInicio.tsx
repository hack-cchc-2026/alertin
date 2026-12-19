'use client';

import '@/app/invitaciones.css';
import { useState } from 'react';
import { BotonTema } from './Cromo';
import { Onboarding } from './Onboarding';
import { CargaMasiva, InvitarUna } from './InvitarPersonas';

export type VistaOnboarding = 'invitar' | 'masiva' | 'cuenta';

const VISTAS: { id: VistaOnboarding; nombre: string; d: string }[] = [
  { id: 'invitar', nombre: 'Invitar', d: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z' },
  { id: 'masiva', nombre: 'Carga masiva', d: 'M4 5h16v14H4zM4 10h16M10 5v14' },
  { id: 'cuenta', nombre: 'Mi cuenta', d: 'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21a8 8 0 0 1 16 0' },
];

// Onboarding: invitar a una persona (enlace + QR), a muchas (CSV) o crear la propia cuenta. Todo local en la demo.
export function OnboardingInicio({ vista: inicial, numeroAlertin, ejemplo }: { vista: VistaOnboarding; numeroAlertin: string | null; ejemplo: boolean }) {
  const [vista, setVista] = useState<VistaOnboarding>(inicial);
  const cambiar = (v: VistaOnboarding) => {
    setVista(v);
    window.history.replaceState(null, '', v === 'invitar' ? '/onboarding' : `/onboarding?vista=${v}`);
  };
  return (
    <main className="inv-pagina">
      <header className="inv-cab">
        <a className="marca" href="/"><span className="marca-punto" aria-hidden /><span className="marca-nombre">Alertín</span></a>
        <h1 className="inv-titulo">Onboarding</h1>
        <div className="g-seg inv-seg" role="tablist" aria-label="Onboarding">
          {VISTAS.map((v) => (
            <button key={v.id} type="button" role="tab" aria-selected={vista === v.id} onClick={() => cambiar(v.id)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={v.d} /></svg>
              {v.nombre}
            </button>
          ))}
        </div>
        <span className="g-sp" />
        <span className="inv-demo">Demo</span>
        <BotonTema />
      </header>
      {vista === 'invitar' ? <InvitarUna /> : vista === 'masiva' ? <CargaMasiva /> : (
        <div className="inv-cuenta-envoltura"><Onboarding numeroAlertin={numeroAlertin} ejemplo={ejemplo} embebido /></div>
      )}
    </main>
  );
}
