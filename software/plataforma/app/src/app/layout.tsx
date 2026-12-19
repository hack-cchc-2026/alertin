import type { Metadata, Viewport } from 'next';
import { Montserrat } from 'next/font/google';
import './al-vidrio.css';
import './globals.css';
import './monitor.css';

const montserrat = Montserrat({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-montserrat' });

export const metadata: Metadata = {
  title: 'Alertín · monitor de obra',
  description: 'Plataforma de Alertín, el agente de obra. Hack 2026 CChC.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#060709' },
    { media: '(prefers-color-scheme: light)', color: '#f3f5f9' },
  ],
};

// Dos temas (dark y light). El sistema operativo decide solo la primera visita; después manda el botón sol/luna.
const TEMA = `(function(){var d=document.documentElement,t=null;try{t=localStorage.getItem("alertin-tema")}catch(e){}
if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
d.dataset.theme=t;d.style.colorScheme=t;})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL" data-brand="alertin" suppressHydrationWarning className={montserrat.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA }} />
      </head>
      <body className={`g-app ${montserrat.className}`}>{children}</body>
    </html>
  );
}
