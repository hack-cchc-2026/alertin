'use client';

import { useState } from 'react';
import type { Automatizacion } from '@/lib/demo/obra';

// Interruptores visuales: en modo ejemplo no se guardan.
export function ListaAutomatizaciones({ items, puedeCambiar }: { items: Automatizacion[]; puedeCambiar: boolean }) {
  const [activas, setActivas] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((a) => [a.id, a.activa])));
  return (
    <ul className="autos">
      {items.map((a) => (
        <li key={a.id} className={`auto${activas[a.id] ? '' : ' auto-apagada'}`}>
          <div className="auto-cuerpo">
            <p className="auto-nombre">{a.nombre}</p>
            <p><span className="auto-et">Cuando</span> {a.cuando}</p>
            <p><span className="auto-et">Hace</span> {a.hace}</p>
            <p><span className="auto-et">A quién</span> {a.destino}</p>
          </div>
          <div className="auto-lado">
            <label className="interruptor" title={puedeCambiar ? 'Modo ejemplo: el cambio no se guarda' : 'Solo la administración cambia automatizaciones'}>
              <input type="checkbox" checked={activas[a.id]} disabled={!puedeCambiar}
                onChange={(e) => setActivas((x) => ({ ...x, [a.id]: e.target.checked }))} />
              <span className="interruptor-pista" aria-hidden />
              <span>{activas[a.id] ? 'Activa' : 'Apagada'}</span>
            </label>
            <span className="meta">Última: {a.ultima}</span>
            <span className="meta">Hoy: {a.veces} {a.veces === 1 ? 'vez' : 'veces'}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
