'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

// Botón sol/luna: dos estados. Muestra el ícono del tema activo y cambia al otro.
export function BotonTema() {
  const [tema, setTema] = useState<'dark' | 'light' | null>(null);
  useEffect(() => { setTema(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'); }, []);
  const cambiar = () => {
    const d = document.documentElement;
    const t = d.dataset.theme === 'dark' ? 'light' : 'dark';
    d.dataset.theme = t;
    d.style.colorScheme = t;
    try { localStorage.setItem('alertin-tema', t); } catch {}
    setTema(t);
  };
  return (
    <button className="g-theme" type="button" onClick={cambiar} aria-label={tema === 'light' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}>
      <svg className="g-i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
      <svg className="g-i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="4.2" /><path d="M12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" /></svg>
    </button>
  );
}

// Botón de menú (≤ 900 px): abre la barra lateral como cajón. Se cierra con Escape, con el velo o al navegar.
export function BotonMenu() {
  const ruta = usePathname();
  useEffect(() => { abrir(false); }, [ruta]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') abrir(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <button className="g-icon-btn g-menu" type="button" aria-label="Abrir menú" aria-controls="al-side" onClick={() => abrir(true)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>
  );
}

export function Velo() {
  return <div className="g-veil al-veil" data-open="false" onClick={() => abrir(false)} aria-hidden />;
}

function abrir(si: boolean) {
  const v = si ? 'true' : 'false';
  document.getElementById('al-side')?.setAttribute('data-open', v);
  document.querySelector('.al-veil')?.setAttribute('data-open', v);
}
