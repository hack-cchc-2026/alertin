import type { NextConfig } from 'next';

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseWs = supabase.replace(/^https:/, 'wss:');
const esProduccion = process.env.NODE_ENV === 'production';
// Servidor del agente: el monitor de cada módulo se incrusta desde ahí (Dispositivos → Abrir monitor). Solo el origen.
const agente = (() => {
  try {
    const u = new URL(process.env.ALERTIN_AGENTE_URL ?? '');
    return u.protocol === 'https:' ? u.origin : '';
  } catch {
    return '';
  }
})();

const comunes = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

// CSP de la app. En desarrollo Next necesita eval, así que solo se aplica en producción.
const cspApp = [
  "default-src 'self'",
  // 'wasm-unsafe-eval' y blob:: el decodificador Draco (wasm, servido desde /draco) y las texturas del módulo 3D.
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  `connect-src 'self' blob: data:${supabase ? ` ${supabase} ${supabaseWs}` : ''}`,
  "form-action 'self' https://accounts.google.com" + (supabase ? ` ${supabase}` : ''),
  `frame-src ${agente || "'none'"}`,
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

// La misma CSP que la consola de conectores tiene en su propio vercel.json (../frontend/vercel.json).
const cspConectores =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'";

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/((?!conectores(?:/|$)|logos/).*)',
        headers: esProduccion ? [...comunes, { key: 'Content-Security-Policy', value: cspApp }] : comunes,
      },
      { source: '/(conectores|logos)/:path*', headers: [...comunes, { key: 'Content-Security-Policy', value: cspConectores }] },
      { source: '/conectores', headers: [...comunes, { key: 'Content-Security-Policy', value: cspConectores }] },
    ];
  },
  async rewrites() {
    return [
      // La consola estática vive en public/conectores/ (la copia scripts/copiar-conectores.mjs).
      { source: '/conectores', destination: '/conectores/index.html' },
      // La consola pide sus logos con ruta relativa («logos/x.png»); desde /conectores eso resuelve a /logos/….
      { source: '/logos/:archivo', destination: '/conectores/logos/:archivo' },
    ];
  },
};

export default config;
