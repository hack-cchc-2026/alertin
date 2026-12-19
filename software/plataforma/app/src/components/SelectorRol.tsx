'use client';

import { usePathname } from 'next/navigation';
import { ROLES, type RolDemo } from '@/lib/demo/roles';

// «Vista de demo como…»: simula qué ve cada cargo. No es control de acceso (eso lo decide la base con la sesión).
export function SelectorRol({ rol }: { rol: RolDemo }) {
  const ruta = usePathname() ?? '/';
  return (
    <label className="selector-rol" title="Simulación para la demo: no da ni quita permisos reales">
      <span className="selector-rol-texto">Vista de demo como</span>
      <select
        value={rol}
        onChange={(e) => {
          const q = new URLSearchParams({ como: e.target.value, volver: ruta + window.location.search });
          window.location.href = `/demo/rol?${q.toString()}`;
        }}
      >
        {ROLES.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
      </select>
    </label>
  );
}
