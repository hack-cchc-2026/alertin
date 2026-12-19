'use client';

import '@/app/propuestas.css';
import { useEffect, useState, useTransition } from 'react';
import { decidir } from '@/app/propuestas/acciones';
import { Avatar } from './Avatar';
import { frase, type Borrador, type CanalBorrador } from '@/lib/borradores';
import { CARGOS } from '@/lib/tipos';

type Props = { modo: 'ejemplo' | 'real'; borradores: Borrador[]; miCargo: string | null };

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
const ESTADO = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Descartada' } as const;
const VIA = { radio: 'por radio', whatsapp: 'por WhatsApp', alertin: '' } as const;

export function LogoCanal({ canal, tam = 40 }: { canal: CanalBorrador; tam?: number }) {
  if (canal === 'alertin') {
    return (
      <span className="pp-logo pp-logo-alertin" style={{ width: tam, height: tam }} aria-label="Alertín" role="img">
        <svg viewBox="0 0 24 24" width={tam * 0.55} height={tam * 0.55} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="7" y="7" width="10" height="14" rx="2.5" /><path d="M10 7V3M10 12h4M10 15.5h4" /><path d="M4.5 9a6 6 0 0 0 0 8M19.5 9a6 6 0 0 1 0 8" />
        </svg>
      </span>
    );
  }
  const src = canal === 'gmail' ? '/logos/conectores/gmail.svg' : '/logos/conectores/whatsapp.svg';
  return (
    <span className="pp-logo" style={{ width: tam, height: tam }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={canal === 'gmail' ? 'Gmail' : 'WhatsApp'} width={tam * 0.6} height={tam * 0.6} />
    </span>
  );
}

function Icono({ d, tam = 18 }: { d: string; tam?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const I = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  lapiz: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  basura: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13',
  candado: 'M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9h-13z',
  clip: 'M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7',
  x: 'M6 6l12 12M18 6L6 18',
};

function Chip({ estado }: { estado: Borrador['estado'] }) {
  return <span className={`pp-chip pp-chip-${estado}`}>{ESTADO[estado]}</span>;
}

// Línea de la regla, una sola: qué pasa al aprobar.
function Regla({ canal }: { canal: CanalBorrador }) {
  const texto = canal === 'gmail' ? 'Queda como borrador en Gmail. Lo envía una persona.'
    : canal === 'whatsapp' ? 'Sale por WhatsApp solo con tu «sí».'
    : 'Nada cambia la obra sin tu «sí».';
  return <p className="pp-regla"><Icono d={I.candado} tam={15} />{texto}</p>;
}

function Tarjeta({ b, abrir }: { b: Borrador; abrir: () => void }) {
  return (
    <li>
      <button type="button" className={`pp-tarjeta g-glass pp-${b.estado}`} onClick={abrir}>
        <span className="pp-cab">
          <LogoCanal canal={b.canal} />
          <span className="pp-cab-txt">
            <b>{frase(b)}</b>
            <span className="pp-quien">
              <Avatar nombre={b.pidio.nombre} area={b.pidio.area} foto={b.pidio.foto} tam={20} />
              {b.pidio.nombre.split(' ')[0]} {VIA[b.pidio.via]} · {hora(b.creado_en)}
            </span>
          </span>
          <Chip estado={b.estado} />
        </span>
        <span className={`pp-mini pp-mini-${b.canal}`} aria-hidden>
          {b.canal === 'whatsapp' ? (
            <span className="pp-mini-burbuja">{b.cuerpo}</span>
          ) : (
            <>
              {b.asunto ? <span className="pp-mini-asunto">{b.asunto}</span> : null}
              <span className="pp-mini-cuerpo">{b.canal === 'gmail' ? b.cuerpo.split('\n').slice(2).join(' ') : b.cuerpo}</span>
            </>
          )}
          {b.adjunto ? <span className="pp-mini-adjunto"><Icono d={I.clip} tam={13} />{b.adjunto}</span> : null}
        </span>
      </button>
    </li>
  );
}

function Vista({ b, texto, setTexto, puedeDecidir, editable, pendiente, onDecidir, cerrar }: {
  b: Borrador; texto: string; setTexto: (s: string) => void; puedeDecidir: boolean; editable: boolean; pendiente: boolean;
  onDecidir: (aprobar: boolean) => void; cerrar: () => void;
}) {
  const [editando, setEditando] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [cerrar]);

  const cuerpo = editando ? (
    <textarea className="pp-editor" value={texto} onChange={(e) => setTexto(e.target.value)} rows={b.canal === 'gmail' ? 12 : 4} aria-label="Texto del borrador" autoFocus />
  ) : null;

  return (
    <>
      <div className="g-veil" onClick={cerrar} aria-hidden />
      <div className="g-sheet pp-hoja" role="dialog" aria-modal="true" aria-labelledby="pp-hoja-t">
        <div className="pp-hoja-cab">
          <LogoCanal canal={b.canal} tam={44} />
          <div className="pp-hoja-cab-txt">
            <h2 id="pp-hoja-t">{frase(b)}</h2>
            <span className="pp-quien">
              <Avatar nombre={b.pidio.nombre} area={b.pidio.area} foto={b.pidio.foto} tam={22} />
              Lo pidió {b.pidio.nombre} {VIA[b.pidio.via]} · {hora(b.creado_en)}
            </span>
          </div>
          <Chip estado={b.estado} />
          <button type="button" className="g-icon-btn pp-x" onClick={cerrar} aria-label="Cerrar"><Icono d={I.x} /></button>
        </div>

        <div className="pp-hoja-cuerpo">
          {b.canal === 'gmail' ? (
            <div className="pp-correo">
              <div className="pp-correo-barra">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logos/conectores/gmail.svg" alt="" width={18} height={18} />
                <span>Borrador</span>
              </div>
              <div className="pp-correo-fila"><span>Para</span><b>{b.para?.nombre}</b><em>{b.para?.detalle}</em></div>
              <div className="pp-correo-fila"><span>Asunto</span><b>{b.asunto}</b></div>
              {cuerpo ?? <div className="pp-correo-texto">{texto}</div>}
              {b.adjunto ? <span className="pp-adjunto"><Icono d={I.clip} tam={15} />{b.adjunto}</span> : null}
            </div>
          ) : b.canal === 'whatsapp' ? (
            <div className="pp-wa">
              <div className="pp-wa-barra">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logos/conectores/whatsapp.svg" alt="" width={18} height={18} />
                <b>{b.para?.nombre}</b><span>{b.para?.detalle}</span>
              </div>
              <div className="pp-wa-fondo">
                {cuerpo ?? <p className="pp-wa-burbuja">{texto}<span>{hora(b.creado_en)} ✓✓</span></p>}
              </div>
            </div>
          ) : (
            <div className="pp-alertin">
              <span className="pp-alertin-t">{b.asunto}</span>
              {cuerpo ?? <p>{texto}</p>}
            </div>
          )}
          <p className="pp-fuente">Fuente: {b.fuente}</p>
        </div>

        <div className="pp-hoja-pie">
          {b.estado === 'pendiente' && puedeDecidir ? (
            <>
              <div className="pp-botones">
                <button type="button" className="g-btn g-btn--pri g-btn--lg" disabled={pendiente} onClick={() => onDecidir(true)}><Icono d={I.check} />Aprobar</button>
                {editable ? (
                  <button type="button" className="g-btn g-btn--lg" aria-pressed={editando} onClick={() => setEditando((x) => !x)}>
                    <Icono d={editando ? I.check : I.lapiz} />{editando ? 'Listo' : 'Editar'}
                  </button>
                ) : null}
                <button type="button" className="g-btn g-btn--lg g-btn--neg" disabled={pendiente} onClick={() => onDecidir(false)}><Icono d={I.basura} />Descartar</button>
              </div>
              <Regla canal={b.canal} />
            </>
          ) : b.estado === 'pendiente' ? (
            <p className="pp-regla">Espera el «sí» de {CARGOS[b.aprueba_cargo] ?? b.aprueba_cargo}.</p>
          ) : (
            <p className="pp-regla">
              <Icono d={b.estado === 'aprobada' ? I.check : I.basura} tam={15} />
              {b.estado === 'aprobada' ? 'Aprobada' : 'Descartada'}{b.decidio ? ` por ${b.decidio}` : ''}
              {b.estado === 'aprobada' && b.canal === 'gmail' ? ' · está en borradores de Gmail' : ''}
            </p>
          )}
        </div>
      </div>
    </>
  );
}

export function BorradoresListos({ modo, borradores: iniciales, miCargo }: Props) {
  const [lista, setLista] = useState(iniciales);
  const [textos, setTextos] = useState<Record<string, string>>(() => Object.fromEntries(iniciales.map((b) => [b.id, b.cuerpo])));
  const [abierto, setAbierto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<'pendientes' | 'todas'>('pendientes');
  const [canal, setCanal] = useState<CanalBorrador | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const yoDecido = (b: Borrador) => miCargo === b.aprueba_cargo || miCargo === 'AO';
  const pendientes = lista.filter((b) => b.estado === 'pendiente');
  const visibles = (filtro === 'pendientes' ? pendientes : lista).filter((b) => !canal || b.canal === canal);
  const base = filtro === 'pendientes' ? pendientes : lista;
  const canales = (['gmail', 'whatsapp', 'alertin'] as CanalBorrador[]).map((c) => ({ c, n: base.filter((b) => b.canal === c).length })).filter((x) => x.n > 0);
  const actual = lista.find((b) => b.id === abierto) ?? null;

  function marcar(b: Borrador, aprobar: boolean) {
    setLista((xs) => xs.map((x) => x.id === b.id ? { ...x, estado: aprobar ? 'aprobada' : 'rechazada', decidio: 'tú' } : x));
    const msj = !aprobar ? 'Descartado'
      : b.canal === 'gmail' ? 'Aprobado · queda en borradores de Gmail'
      : b.canal === 'whatsapp' ? 'Aprobado · listo para WhatsApp'
      : 'Aprobado';
    setToast(modo === 'ejemplo' ? `${msj} (demo)` : msj);
    setAbierto(null);
  }

  function onDecidir(b: Borrador, aprobar: boolean) {
    if (modo === 'ejemplo' || !b.propuestaId) { marcar(b, aprobar); return; }
    const id = b.propuestaId;
    iniciar(async () => {
      const r = await decidir(id, aprobar);
      if (!r.ok) { setToast(r.mensaje ?? 'No se pudo guardar.'); return; }
      marcar(b, aprobar);
    });
  }

  return (
    <>
      <div className="pp-barra">
        <div className="g-seg" role="tablist" aria-label="Filtro">
          <button type="button" role="tab" aria-selected={filtro === 'pendientes'} onClick={() => setFiltro('pendientes')}>Pendientes <span className="g-num">{pendientes.length}</span></button>
          <button type="button" role="tab" aria-selected={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas <span className="g-num">{lista.length}</span></button>
        </div>
        <div className="pp-canales" role="group" aria-label="Canal">
          {canales.map(({ c, n }) => (
            <button key={c} type="button" className="pp-canal" aria-pressed={canal === c} onClick={() => setCanal(canal === c ? null : c)}
              aria-label={`${c === 'gmail' ? 'Gmail' : c === 'whatsapp' ? 'WhatsApp' : 'Alertín'}: ${n}`}>
              <LogoCanal canal={c} tam={30} /><span className="g-num">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <div className="pp-vacio g-glass">
          <LogoCanal canal="alertin" tam={56} />
          <b>Todo al día</b>
        </div>
      ) : (
        <ul className="pp-grilla">
          {visibles.map((b) => <Tarjeta key={b.id} b={b} abrir={() => setAbierto(b.id)} />)}
        </ul>
      )}

      {actual ? (
        <Vista
          key={actual.id}
          b={actual}
          texto={textos[actual.id] ?? actual.cuerpo}
          setTexto={(s) => setTextos((t) => ({ ...t, [actual.id]: s }))}
          puedeDecidir={yoDecido(actual)}
          editable={modo === 'ejemplo' || actual.canal !== 'alertin'}
          pendiente={pendiente}
          onDecidir={(a) => onDecidir(actual, a)}
          cerrar={() => setAbierto(null)}
        />
      ) : null}

      {toast ? <div className="g-toast pp-toast" role="status"><Icono d={I.check} />{toast}</div> : null}
    </>
  );
}
