import type { Area } from '@/lib/demo/obra';

// Avatar por defecto: iniciales sobre el color del área. Nunca fotos (la foto solo con autorización, ver onboarding).
const COLOR: Record<Area, string> = {
  mando: '#f26b1d', terreno: '#c2410c', tecnica: '#1d6ff2', calidad: '#7c3aed', inspeccion: '#4a4f57',
  prevencion: '#d97706', bodega: '#0f766e', partida: '#b45309', grua: '#be123c',
};

export function Avatar({ nombre, area, tam = 40 }: { nombre: string; area: Area; tam?: number }) {
  const ini = nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return (
    <svg className="avatar" width={tam} height={tam} viewBox="0 0 40 40" role="img" aria-label={`Avatar de ${nombre}`}>
      <circle cx="20" cy="20" r="20" fill={COLOR[area]} />
      <circle cx="20" cy="20" r="18.5" fill="none" stroke="#fff" strokeOpacity="0.35" />
      <text x="20" y="25" textAnchor="middle" fontSize="14" fontWeight="800" fill="#fff" fontFamily="inherit">{ini}</text>
    </svg>
  );
}
