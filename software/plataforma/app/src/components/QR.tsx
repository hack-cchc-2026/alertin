'use client';

import qrcode from 'qrcode-generator';

// Código QR dibujado en el navegador (qrcode-generator, MIT). Sin red: el enlace nunca sale a un servicio externo.
function matriz(texto: string) {
  const q = qrcode(0, 'M');
  q.addData(texto, 'Byte');
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return { n, d };
}

/** SVG en texto para descargar (fondo blanco y margen de 4 módulos, como pide la norma). */
export function svgQR(texto: string, tam = 512): string {
  const { n, d } = matriz(texto);
  const m = 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="${-m} ${-m} ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges"><rect x="${-m}" y="${-m}" width="${n + 2 * m}" height="${n + 2 * m}" fill="#fff"/><path d="${d}" fill="#070a1c"/></svg>`;
}

export function QR({ texto, tam = 220, etiqueta = 'Código QR de la invitación' }: { texto: string; tam?: number; etiqueta?: string }) {
  const { n, d } = matriz(texto);
  const m = 2;
  return (
    <svg className="qr" width={tam} height={tam} viewBox={`${-m} ${-m} ${n + 2 * m} ${n + 2 * m}`} shapeRendering="crispEdges" role="img" aria-label={etiqueta}>
      <rect x={-m} y={-m} width={n + 2 * m} height={n + 2 * m} fill="#fff" rx="1.5" />
      <path d={d} fill="#070a1c" />
    </svg>
  );
}
