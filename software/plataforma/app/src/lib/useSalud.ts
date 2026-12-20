'use client';

import { useEffect, useState } from 'react';
import { SIN_SALUD, type Salud } from './salud';

/** Salud del monitor del agente (/api/salud), cada 30 s. La usan la franja del Resumen y Conectores (mismo dato). */
export function useSalud(cadaMs = 30_000): Salud {
  const [salud, setSalud] = useState<Salud>(SIN_SALUD);
  useEffect(() => {
    let vivo = true;
    const leer = async () => {
      try {
        const r = await fetch('/api/salud', { cache: 'no-store' });
        if (r.ok && vivo) setSalud((await r.json()) as Salud);
      } catch { /* sin red: queda lo último */ }
    };
    leer();
    const t = setInterval(leer, cadaMs);
    return () => { vivo = false; clearInterval(t); };
  }, [cadaMs]);
  return salud;
}
