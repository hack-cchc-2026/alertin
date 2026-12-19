'use client';

import { useEffect, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { ORGANIGRAMA, SOFTWARE, type NodoObra, type Software } from '@/lib/demo/obra';
import type { RolDemo } from '@/lib/demo/roles';

// Posición de cada nodo en la grilla del organigrama (columna, fila). 7 columnas x 4 filas.
const POS: Record<string, [number, number]> = {
  ITOE: [0, 0], AO: [3, 0], ITOI: [6, 0],
  CAL: [1, 1], JT: [3, 1], OT: [5, 1], PRA: [6, 1],
  PR: [1, 2], JO: [3, 2], BOD: [5, 2],
  MAE: [0, 3], CAP1: [1, 3], CAP2: [2, 3], CAP3: [3, 3], GRU: [4, 3], RIG: [5, 3],
};
const COL = 190, FILA = 200, W = 178, H = 150;
const ANCHO = 7 * COL, ALTO = 3 * FILA + H;
const x = (c: number) => c * COL + (COL - W) / 2;
const y = (f: number) => f * FILA;
const cx = (id: string) => x(POS[id][0]) + W / 2;

const CORTO: Record<Software, string> = { whatsapp: 'WA', gmail: 'Gmail', drive: 'Drive', calendar: 'Cal', bim: 'Planos', asistencia: 'Asist', llamada: 'Tel' };

function arbol(padre: string, hijos: string[]): string {
  const [, fp] = POS[padre];
  const bus = y(fp) + H + (FILA - H) / 2;
  const xs = [cx(padre), ...hijos.map(cx)];
  let d = `M${cx(padre)},${y(fp) + H} V${bus} M${Math.min(...xs)},${bus} H${Math.max(...xs)}`;
  for (const h of hijos) d += ` M${cx(h)},${bus} V${y(POS[h][1])}`;
  return d;
}

export function Organigrama({ rol, yo }: { rol: RolDemo; yo: string }) {
  const [sel, setSel] = useState<NodoObra | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // El árbol se escala para caber en el ancho disponible (hasta 72 %); si aun así no cabe, scroll con aviso en el borde.
  const envoltura = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  const [corte, setCorte] = useState({ izq: false, der: false });
  useEffect(() => {
    const el = envoltura.current;
    if (!el) return;
    const medir = () => {
      const e = Math.max(0.72, Math.min(1, el.clientWidth / ANCHO));
      setEscala(e);
      const max = el.scrollWidth - el.clientWidth;
      setCorte({ izq: el.scrollLeft > 2, der: max - el.scrollLeft > 2 });
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    el.addEventListener('scroll', medir, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener('scroll', medir); };
  }, []);

  const hijosDe = (id: string) => ORGANIGRAMA.filter((n) => n.depende === id && !n.lateral).map((n) => n.id);
  const lineas = ['AO', 'JT', 'JO'].map((p) => arbol(p, hijosDe(p)));
  const filaMedia = (f: number) => y(f) + H / 2;

  return (
    <>
      <div className="org-marco" data-izq={corte.izq} data-der={corte.der}>
      <div className="org-lienzo-envoltura" ref={envoltura}>
        <div className="org-lienzo" style={{ width: ANCHO, height: ALTO, zoom: escala }}>
          <svg className="org-lineas" width={ANCHO} height={ALTO} aria-hidden>
            {lineas.map((d, i) => <path key={i} d={d} />)}
            {/* ITO: inspección, fuera de la línea de mando */}
            <path className="org-lateral" d={`M${x(0) + W},${filaMedia(0)} H${x(3)}`} />
            <path className="org-lateral" d={`M${x(3) + W},${filaMedia(0)} H${x(6)}`} />
            {/* Jefe de terreno y oficina técnica conversan entre sí */}
            <path className="org-conversan" d={`M${x(3) + W},${filaMedia(1)} H${x(5)}`} />
            {/* Maestra con su capataz; practicante con oficina técnica */}
            <path d={`M${x(0) + W},${filaMedia(3)} H${x(1)}`} />
            <path d={`M${x(5) + W},${filaMedia(1)} H${x(6)}`} />
            {/* Operador de grúa y rigger comparten el canal de grúa */}
            <path className="org-conversan" d={`M${x(4) + W},${filaMedia(3)} H${x(5)}`} />
          </svg>
          <span className="org-etiqueta-linea" style={{ left: x(0) + W + 6, top: filaMedia(0) - 22 }}>inspección</span>
          <span className="org-etiqueta-linea" style={{ left: x(3) + W + 6, top: filaMedia(1) - 22 }}>coordinan</span>
          {ORGANIGRAMA.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`org-nodo org-${n.area}${n.id === yo ? ' org-yo' : ''}${sel?.id === n.id ? ' org-sel' : ''}`}
              style={{ left: x(POS[n.id][0]), top: y(POS[n.id][1]), width: W, height: H }}
              onClick={() => setSel(n)}
            >
              <NodoContenido n={n} yo={n.id === yo} />
            </button>
          ))}
        </div>
      </div>
      {corte.der ? <span className="org-aviso" aria-hidden>Desliza para ver más →</span> : null}
      </div>

      {/* Celular: lista jerárquica */}
      <ul className="org-lista">
        <NodoLista id="AO" nivel={0} yo={yo} onSel={setSel} />
      </ul>

      {sel ? <Panel n={sel} rol={rol} yo={yo} onCerrar={() => setSel(null)} /> : null}
    </>
  );
}

function NodoContenido({ n, yo }: { n: NodoObra; yo: boolean }) {
  const max = n.software.length > 3 ? 2 : 3;
  const extra = n.software.length - max;
  return (
    <>
      <span className="org-cabeza">
        <Avatar nombre={n.nombre} area={n.area} tam={36} />
        <span className="org-quien">
          <span className="org-nombre">{n.nombre}{yo ? <em className="org-tu"> · tú</em> : null}</span>
          <span className="org-cargo">{n.cargo}</span>
        </span>
      </span>
      <span className="org-radio">
        {n.radio ? (
          <>
            <span className={`punto punto-${n.radio.estado}`} aria-hidden />
            {n.radio.id} · {n.radio.estado === 'en_linea' ? 'en línea' : 'sin señal'}
          </>
        ) : 'sin radio'}
      </span>
      {n.cuadrilla ? <span className="org-cuadrilla">Cuadrilla de {n.cuadrilla}</span> : null}
      <span className="org-chips">
        {n.software.slice(0, max).map((s) => <span key={s} className={`sw sw-${s}`}>{CORTO[s]}</span>)}
        {extra > 0 ? <span className="sw">+{extra}</span> : null}
      </span>
    </>
  );
}

function NodoLista({ id, nivel, yo, onSel }: { id: string; nivel: number; yo: string; onSel: (n: NodoObra) => void }) {
  const n = ORGANIGRAMA.find((x) => x.id === id)!;
  const hijos = ORGANIGRAMA.filter((h) => h.depende === id);
  return (
    <li>
      <button type="button" className={`org-fila org-${n.area}${n.id === yo ? ' org-yo' : ''}`} onClick={() => onSel(n)}>
        <Avatar nombre={n.nombre} area={n.area} tam={34} />
        <span className="org-quien">
          <span className="org-nombre">{n.nombre}{n.id === yo ? <em className="org-tu"> · tú</em> : null}</span>
          <span className="org-cargo">{n.cargo}{n.area === 'inspeccion' ? ' · inspección' : ''}{n.cuadrilla ? ` · cuadrilla ${n.cuadrilla}` : ''}</span>
        </span>
        {n.radio ? <span className={`punto punto-${n.radio.estado}`} title={n.radio.estado === 'en_linea' ? 'en línea' : 'sin señal'} /> : null}
      </button>
      {hijos.length ? (
        <ul>{hijos.map((h) => <NodoLista key={h.id} id={h.id} nivel={nivel + 1} yo={yo} onSel={onSel} />)}</ul>
      ) : null}
    </li>
  );
}

function Panel({ n, rol, yo, onCerrar }: { n: NodoObra; rol: RolDemo; yo: string; onCerrar: () => void }) {
  const veInteracciones = rol === 'AO' || rol === 'JT' || rol === 'PR' || n.id === yo;
  return (
    <div className="panel-lateral-fondo" onClick={onCerrar}>
      <aside className="panel-lateral" role="dialog" aria-label={`Ficha de ${n.nombre}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="panel-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>
        <div className="panel-cabeza">
          <Avatar nombre={n.nombre} area={n.area} tam={56} />
          <div>
            <h3>{n.nombre}</h3>
            <p className="meta">{n.cargo} · persona ficticia</p>
          </div>
        </div>

        <section>
          <h4>Rol en Alertín</h4>
          <p className="panel-rol">{n.rol}</p>
          <ul className="permisos">
            {n.puede.map((p) => <li key={p} className="permiso-si">{p}</li>)}
            {n.noPuede.map((p) => <li key={p} className="permiso-no">{p}</li>)}
          </ul>
        </section>

        <section>
          <h4>Dispositivo vinculado</h4>
          {n.radio ? (
            <dl className="datos">
              <dt>Radio</dt><dd>{n.radio.id}{n.radio.placaHack ? ' · placa del Hack' : ' · ejemplo'}</dd>
              <dt>Estado</dt><dd><span className={`punto punto-${n.radio.estado}`} /> {n.radio.estado === 'en_linea' ? 'En línea' : 'Sin señal'} · {n.radio.senalHaceMin === 0 ? 'ahora' : n.radio.senalHaceMin >= 120 ? `hace ${Math.round(n.radio.senalHaceMin / 60)} h` : `hace ${n.radio.senalHaceMin} min`}</dd>
              <dt>Tarjeta</dt><dd className="mono">{n.radio.tarjeta}</dd>
              <dt>Batería</dt><dd>sin medir</dd>
              <dt>Canales</dt><dd>{n.canales.join(' · ')}</dd>
            </dl>
          ) : <p className="meta">Sin radio asignada.</p>}
        </section>

        <section>
          <h4>Conectores que usa</h4>
          <div className="org-chips grande">
            {n.software.map((s) => <span key={s} className={`sw sw-${s}`}>{SOFTWARE[s]}</span>)}
          </div>
        </section>

        <section>
          <h4>Últimas interacciones</h4>
          {veInteracciones ? (
            <ul className="lista">
              {n.interacciones.map((i, k) => (
                <li key={k}><span className="hora">{i.hora}</span><span className={`chip chip-${i.tipo}`}>{i.tipo}</span><span>{i.texto}</span></li>
              ))}
            </ul>
          ) : <p className="meta">No visible para tu cargo en esta vista de demo.</p>}
        </section>
      </aside>
    </div>
  );
}
