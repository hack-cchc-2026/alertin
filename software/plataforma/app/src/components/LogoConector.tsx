import { conector, type ConectorId } from '@/lib/demo/conectores';

// Logo chico de un conector, sin texto visible (el nombre va en el title y en el texto alternativo).
export function LogoConector({ id, tam = 28 }: { id: ConectorId; tam?: number }) {
  const c = conector(id);
  return (
    <span className="logo-conector" style={{ width: tam, height: tam }} title={c.nombre}>
      {c.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.logo} alt={c.nombre} width={tam * 0.64} height={tam * 0.64} loading="lazy" decoding="async" />
      ) : (
        <svg viewBox="0 0 24 24" width={tam * 0.64} height={tam * 0.64} role="img" aria-label={c.nombre}>
          <path d="M5 3h10l4 4v14H5z" fill="none" stroke="#f26b1d" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8 10h8M8 13.5h8M8 17h5M11 10v7" fill="none" stroke="#f26b1d" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
}
