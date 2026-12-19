import type { Area } from '@/lib/demo/obra';

// Avatar de una persona. Con foto (solo integrantes del equipo que la autorizaron): la foto en círculo.
// Sin foto: un retrato ilustrado, determinista a partir del nombre. No es la cara de nadie: es un dibujo.
// En terreno lleva casco; en oficina, no.

const FONDOS = ['#fde7d4', '#fbe3e8', '#e3efe6', '#e5ecf8', '#f4ead9', '#ece6f6', '#fff1cc', '#e0f0ef'];
const PIELES = ['#f1c7a5', '#e0ac85', '#c98d66', '#a8704c', '#f5d3b8', '#8d5a3b'];
const PELOS = ['#2b2118', '#4a3122', '#6b4a2f', '#1d1d1f', '#8a5a33', '#b9b2a8'];
const ROPAS = ['#f26b1d', '#2f5d8a', '#3f7d5c', '#7a4fa3', '#c2410c', '#475467', '#0f766e', '#b45309'];
const CASCOS: Partial<Record<Area, string>> = {
  terreno: '#ffffff', partida: '#ffc629', grua: '#f26b1d', prevencion: '#2f9e44', bodega: '#ffc629',
};

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function Avatar({ nombre, area, tam = 40, foto }: { nombre: string; area: Area; tam?: number; foto?: string }) {
  if (foto) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="avatar avatar-foto" src={foto} alt={`Foto de ${nombre}`} width={tam} height={tam} loading="lazy" decoding="async" />
    );
  }
  const h = hash(nombre);
  const elige = <T,>(xs: T[], k: number) => xs[(h >>> k) % xs.length];
  const fondo = elige(FONDOS, 0), piel = elige(PIELES, 3), pelo = elige(PELOS, 6), ropa = elige(ROPAS, 9);
  const peinado = (h >>> 12) % 4; // 0 corto · 1 largo · 2 tomado · 3 rapado
  const casco = CASCOS[area];
  const id = `av${h.toString(36)}`;
  return (
    <svg className="avatar" width={tam} height={tam} viewBox="0 0 64 64" role="img" aria-label={`Retrato ilustrado de ${nombre}`}>
      <defs><clipPath id={id}><circle cx="32" cy="32" r="32" /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect width="64" height="64" fill={fondo} />
        {!casco && peinado === 1 ? <path d="M17 30c0-12 7-19 15-19s15 7 15 19v16H17z" fill={pelo} /> : null}
        <path d="M10 64c1-12 10-18 22-18s21 6 22 18z" fill={ropa} />
        <path d="M27 40h10v8c-2 2-8 2-10 0z" fill={piel} />
        <ellipse cx="32" cy="29" rx="11" ry="12.5" fill={piel} />
        {casco ? (
          <>
            <path d="M19 26c0-9 6-14 13-14s13 5 13 14z" fill={casco} stroke="#00000022" />
            <rect x="16" y="24.5" width="32" height="4" rx="2" fill={casco} stroke="#00000022" />
          </>
        ) : peinado === 3 ? (
          <path d="M21 25c1-8 5-12 11-12s10 4 11 12c-3-4-7-5-11-5s-8 1-11 5z" fill={pelo} opacity="0.75" />
        ) : (
          <path d="M20 28c-1-10 5-16 12-16s13 5 12 16c-3-5-7-7-12-7s-9 2-12 7z" fill={pelo} />
        )}
        {!casco && peinado === 2 ? <circle cx="32" cy="11" r="5" fill={pelo} /> : null}
        <circle cx="27.5" cy="30" r="1.4" fill="#2b2118" />
        <circle cx="36.5" cy="30" r="1.4" fill="#2b2118" />
        <path d="M28.5 35.5c2 1.8 5 1.8 7 0" fill="none" stroke="#7a3b2a" strokeWidth="1.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
