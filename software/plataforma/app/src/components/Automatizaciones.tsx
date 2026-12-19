'use client';

import { useState } from 'react';
import type { Automatizacion } from '@/lib/demo/obra';
import { DIAS, GRAFICAS, HORAS, type Icono } from '@/lib/demo/automatizaciones-graficas';

// Automatizaciones como tarjetas gráficas: disparador → destino, actividad de la semana e interruptor grande.
// Modo ejemplo: el interruptor no se guarda.

const LOGO: Partial<Record<Icono, string>> = {
  whatsapp: '/logos/conectores/whatsapp.svg',
  correo: '/logos/conectores/gmail.svg',
  radio: '/logos/catalogo/dev-radio.svg',
};
const COLOR: Record<Icono, string> = {
  reloj: '#5b8def', palabra: '#e5484d', viento: '#2bb5a8', plano: '#f26b1d', camion: '#d9a21b',
  whatsapp: '#25d366', llamada: '#e5484d', radio: '#ffb551', correo: '#ea4335',
};

function Dibujo({ i }: { i: Icono }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (i) {
    case 'reloj': return <><circle {...p} cx="12" cy="12" r="9" /><path {...p} d="M12 7v5l3 2" /></>;
    case 'palabra': return <><path {...p} d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z" /><path {...p} d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>;
    case 'viento': return <path {...p} d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8" />;
    case 'plano': return <><path {...p} d="M4 4h12l4 4v12H4z" /><path {...p} d="M8 10h8M8 14h8M8 18h4M12 10v8" /></>;
    case 'camion': return <><path {...p} d="M2 6h11v10H2zM13 10h5l3 3v3h-8" /><circle {...p} cx="6" cy="18" r="2" /><circle {...p} cx="17" cy="18" r="2" /></>;
    case 'llamada': return <path {...p} d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z" />;
    default: return null;
  }
}

export function Icon({ i, tam = 52 }: { i: Icono; tam?: number }) {
  const logo = LOGO[i];
  return (
    <span className={`au-ic${logo ? ' is-logo' : ''}`} style={{ width: tam, height: tam, ['--c' as string]: COLOR[i] }}>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden><Dibujo i={i} /></svg>
      )}
    </span>
  );
}

function Barras({ valores, etiquetas, alto = 56, resalta }: { valores: number[]; etiquetas: string[]; alto?: number; resalta?: number }) {
  const max = Math.max(1, ...valores);
  const w = 100 / valores.length;
  return (
    <div className="au-barras">
      <svg viewBox={`0 0 100 ${alto}`} preserveAspectRatio="none" style={{ height: alto }} aria-hidden>
        {valores.map((v, k) => {
          const h = v === 0 ? 2 : Math.max(5, (v / max) * (alto - 4));
          return <rect key={k} x={k * w + w * 0.18} y={alto - h} width={w * 0.64} height={h} rx="1.6"
            className={k === resalta ? 'is-hoy' : v === 0 ? 'is-cero' : ''} />;
        })}
      </svg>
      <div className="au-barras__ej">{etiquetas.map((e, k) => <span key={k} className={k === resalta ? 'is-hoy' : ''}>{e}</span>)}</div>
    </div>
  );
}

export function ListaAutomatizaciones({ items, puedeCambiar }: { items: Automatizacion[]; puedeCambiar: boolean }) {
  const [activas, setActivas] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((a) => [a.id, a.activa])));
  const total = items.reduce((s, a) => s + a.veces, 0);
  const porHora = HORAS.map((_, h) => items.reduce((s, a) => s + (GRAFICAS[a.id]?.hoy[h] ?? 0), 0));
  const maxVeces = Math.max(1, ...items.map((a) => a.veces));
  const [globo, setGlobo] = useState<string | null>(null);
  const avisar = (t: string) => { setGlobo(t); setTimeout(() => setGlobo(null), 2600); };
  const nActivas = items.filter((a) => activas[a.id]).length;

  return (
    <div className="au">
      <section className="au-resumen" aria-label="Actividad de hoy">
        <div className="au-kpi">
          <b>{total}</b>
          <span>veces hoy</span>
          <em><i /> {nActivas} de {items.length} activas</em>
        </div>
        <div className="au-resumen__horas">
          <Barras valores={porHora} etiquetas={HORAS.map((h, k) => (k % 2 === 0 ? h : ''))} alto={84} />
        </div>
        <ul className="au-ranking">
          {items.map((a) => {
            const g = GRAFICAS[a.id];
            return (
              <li key={a.id} className={activas[a.id] ? '' : 'is-off'}>
                {g ? <Icon i={g.de} tam={26} /> : null}
                <span className="au-ranking__n">{g?.titulo ?? a.nombre}</span>
                <span className="au-ranking__b"><i style={{ width: `${(a.veces / maxVeces) * 100}%` }} /></span>
                <b>{a.veces}</b>
              </li>
            );
          })}
        </ul>
      </section>

      <ul className="au-grid">
        {items.map((a) => {
          const g = GRAFICAS[a.id];
          const on = activas[a.id];
          return (
            <li key={a.id} className={`au-card${on ? '' : ' is-off'}`}>
              <div className="au-card__top">
                <div className="au-flujo" aria-hidden>
                  {g ? <Icon i={g.de} /> : null}
                  <svg className="au-flecha" viewBox="0 0 40 12"><path d="M0 6h34M29 1l6 5-6 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  {g ? <Icon i={g.a} /> : null}
                </div>
                <button type="button" role="switch" aria-checked={on} aria-label={`${g?.titulo ?? a.nombre}: ${on ? 'activa' : 'apagada'}`}
                  className="au-sw" disabled={!puedeCambiar}
                  title={puedeCambiar ? 'Modo ejemplo: no se guarda' : 'Solo la administración la cambia'}
                  onClick={() => { setActivas((x) => ({ ...x, [a.id]: !x[a.id] })); avisar(`${g?.titulo ?? a.nombre}: ${on ? 'apagada' : 'activa'} (ejemplo)`); }}>
                  <span className="au-sw__pista"><span className="au-sw__bola" /></span>
                  <span className="au-sw__t">{on ? 'Activa' : 'Apagada'}</span>
                </button>
              </div>
              <div>
                <h3 className="au-card__t">{g?.titulo ?? a.nombre}</h3>
                <p className="au-card__l">{g?.linea ?? a.hace}</p>
              </div>
              <div className="au-card__graf">
                {g ? <Barras valores={g.semana} etiquetas={DIAS} alto={44} resalta={6} /> : null}
                <div className="au-card__num">
                  <b>{a.veces}</b><span>hoy</span>
                  <small>{a.ultima}</small>
                </div>
              </div>
            </li>
          );
        })}
        <li>
          <button type="button" className="au-nueva" disabled={!puedeCambiar}
            title={puedeCambiar ? undefined : 'Solo la administración crea automatizaciones'}
            onClick={() => avisar('Modo ejemplo: aquí se arma una automatización nueva')}>
            <span><svg viewBox="0 0 24 24" aria-hidden><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
            Nueva automatización
          </button>
        </li>
      </ul>
      <div className="au-globo" role="status" aria-live="polite" data-on={globo ? '' : undefined}>{globo}</div>
    </div>
  );
}
