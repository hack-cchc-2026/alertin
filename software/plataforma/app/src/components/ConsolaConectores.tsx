'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { nodo } from '@/lib/demo/obra';
import { estadoConector, PIEZA_DE_CONECTOR, type Vivo } from '@/lib/salud';
import { useSalud } from '@/lib/useSalud';
import {
  ACCESO, CAPACIDADES, CATALOGO, EN_USO, GRUPOS, item,
  type Capacidad, type EnUso, type ItemCatalogo,
} from '@/lib/demo/consola-conectores';

// Conectores de la obra en una sola pantalla: arriba los que se usan, abajo el catálogo completo.
// Modo ejemplo: todo cambia solo en esta pantalla y avisa con un globo. No llama a ningún servicio.

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function Logo({ c, tam = 44 }: { c: ItemCatalogo; tam?: number }) {
  return (
    <span className="cx-logo" style={{ width: tam, height: tam }}>
      {c.id === 'llamada' ? (
        <svg viewBox="0 0 24 24" aria-hidden><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" fill="none" stroke="#f26b1d" strokeWidth="1.8" strokeLinejoin="round" /></svg>
      ) : c.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.logo} alt="" loading="lazy" decoding="async" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M5 3h10l4 4v14H5z" fill="none" stroke="#f26b1d" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8 10h8M8 13.5h8M8 17h5M11 10v7" fill="none" stroke="#f26b1d" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
}

function IconoCap({ cap }: { cap: Capacidad }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden>
      {cap === 'leer' ? (<><path {...p} d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle {...p} cx="12" cy="12" r="3" /></>) : null}
      {cap === 'enviar' ? <path {...p} d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /> : null}
      {cap === 'borrador' ? (<><path {...p} d="M12 20h9" /><path {...p} d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>) : null}
    </svg>
  );
}

function Caras({ usan, max = 5 }: { usan: { nodo: string }[]; max?: number }) {
  return (
    <span className="cx-caras">
      {usan.slice(0, max).map((u) => {
        const n = nodo(u.nodo);
        return n ? <span key={u.nodo} title={`${n.nombre} · ${n.cargo}`}><Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={26} /></span> : null;
      })}
      {usan.length > max ? <span className="cx-caras__mas">+{usan.length - max}</span> : null}
      {usan.length === 0 ? <span className="cx-caras__nadie">Sin personas</span> : null}
    </span>
  );
}

// Estado real del conector, con el MISMO dato del monitor del agente que la franja del Resumen.
function EstadoVivo({ v }: { v: Vivo | null }) {
  if (!v) return <span className="cx-vivo is-ejemplo" title="De ejemplo: no está conectado de verdad"><i aria-hidden />Ejemplo</span>;
  return <span className={`cx-vivo is-${v.estado}`} title={v.motivo}><i aria-hidden />{v.texto}</span>;
}

export function ConsolaConectores({ puedeCambiar }: { puedeCambiar: boolean }) {
  const salud = useSalud();
  const [enUso, setEnUso] = useState<EnUso[]>(EN_USO);
  const [grupo, setGrupo] = useState('Todos');
  const [q, setQ] = useState('');
  const [todos, setTodos] = useState(false);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [globo, setGlobo] = useState<string | null>(null);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);

  const avisar = (t: string) => {
    setGlobo(t);
    if (reloj.current) clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setGlobo(null), 2600);
  };

  useEffect(() => {
    if (!abierto) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(null); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [abierto]);

  const usados = new Set(enUso.map((u) => u.id));
  const lista = useMemo(() => {
    const k = norm(q.trim());
    return CATALOGO.filter((c) => (grupo === 'Todos' || c.g === grupo) && (!k || norm(`${c.n} ${c.e} ${c.g}`).includes(k)));
  }, [grupo, q]);

  const conectar = (id: string) => {
    if (!puedeCambiar) return;
    setEnUso((xs) => (xs.some((x) => x.id === id) ? xs : [...xs, { id, caps: ['leer'], bloqueo: {}, usan: [{ nodo: 'AO', caps: ['leer'] }] }]));
    avisar(`${item(id)?.n} conectado (ejemplo)`);
  };
  const desconectar = (id: string) => {
    if (!puedeCambiar) return;
    setEnUso((xs) => xs.filter((x) => x.id !== id));
    avisar(`${item(id)?.n} desconectado (ejemplo)`);
  };
  const alternar = (id: string, n: string, cap: Capacidad) => {
    if (!puedeCambiar) return;
    setEnUso((xs) => xs.map((x) => (x.id !== id ? x : {
      ...x,
      usan: x.usan.map((u) => (u.nodo !== n ? u : { ...u, caps: u.caps.includes(cap) ? u.caps.filter((c) => c !== cap) : [...u.caps, cap] })),
    })));
  };

  const sel = abierto ? item(abierto) : undefined;
  const uso = abierto ? enUso.find((x) => x.id === abierto) : undefined;
  const bloqueo = !puedeCambiar ? 'Solo la administración cambia conectores' : undefined;

  return (
    <div className="cx">
      <section className="cx-sec" aria-labelledby="cx-uso">
        <h2 id="cx-uso" className="cx-h">En uso <span>{enUso.length}</span></h2>
        <ul className="cx-uso">
          {[...enUso].sort((a, b) => Number(b.id in PIEZA_DE_CONECTOR) - Number(a.id in PIEZA_DE_CONECTOR)).map((u) => {
            const c = item(u.id);
            if (!c) return null;
            return (
              <li key={u.id}>
                <button type="button" className="cx-uso__t" onClick={() => setAbierto(u.id)}>
                  <Logo c={c} tam={46} />
                  <span className="cx-uso__txt">
                    <b>{c.n}</b>
                    <span className="cx-uso__fila"><Caras usan={u.usan} /><EstadoVivo v={estadoConector(salud, u.id)} /></span>
                  </span>

                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="cx-sec" aria-labelledby="cx-todos">
        <div className="cx-barra">
          <h2 id="cx-todos" className="cx-h">Todos los conectores <span>{lista.length}</span></h2>
          <label className="cx-buscar">
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" /><path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <input type="search" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar conector" />
          </label>
        </div>
        <div className="cx-chips" role="group" aria-label="Categoría">
          {GRUPOS.map((g) => (
            <button key={g} type="button" className="g-chip" aria-pressed={grupo === g} onClick={() => setGrupo(g)}>{g}</button>
          ))}
        </div>
        <ul className="cx-grid">
          {(todos || q || grupo !== 'Todos' ? lista : lista.slice(0, 12)).map((c) => {
            const on = usados.has(c.id);
            return (
              <li key={c.id} className={`cx-tile${c.off ? ' is-off' : ''}`}>
                <button type="button" className="cx-tile__abrir" onClick={() => setAbierto(c.id)}>
                  <Logo c={c} tam={40} />
                  <b>{c.n}</b>
                </button>
                {on ? (
                  <span className="cx-tile__on">En uso</span>
                ) : (
                  <button type="button" className="cx-tile__con" disabled={!puedeCambiar} title={bloqueo} onClick={() => conectar(c.id)}>Conectar</button>
                )}
              </li>
            );
          })}
        </ul>
        {lista.length === 0 ? <p className="cx-vacio">Sin resultados</p> : null}
        {!todos && !q && grupo === 'Todos' && lista.length > 12 ? (
          <button type="button" className="g-btn cx-mas" onClick={() => setTodos(true)}>Ver los {lista.length} conectores</button>
        ) : null}
      </section>

      {sel ? (
        <>
          <div className="g-veil" onClick={() => setAbierto(null)} />
          <aside className="g-drawer cx-hoja" role="dialog" aria-modal="true" aria-labelledby="cx-hoja-t">
            <div className="cx-hoja__cab">
              <Logo c={sel} tam={72} />
              <div>
                <h2 id="cx-hoja-t">{sel.n}</h2>
                <div className="cx-hoja__est">
                  {/* Con medición (WhatsApp, llamada, Gmail, planos, radio) manda el estado REAL; nunca un «Conectado» de adorno. */}
                  {uso && estadoConector(salud, sel.id) ? <EstadoVivo v={estadoConector(salud, sel.id)} />
                    : uso ? <span className="g-est">En uso · ejemplo</span> : <span className="g-est">Disponible</span>}
                  <span className="g-est">{ACCESO[sel.st] ?? sel.st}</span>
                </div>
              </div>
              <button type="button" className="g-x" aria-label="Cerrar" onClick={() => setAbierto(null)}>
                <svg viewBox="0 0 24 24" aria-hidden><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
            </div>

            <div className="cx-hoja__cuerpo">
              {uso ? (
                <>
                  <div className="cx-perm__cab" style={{ gridTemplateColumns: `minmax(0, 1fr) repeat(${uso.caps.length}, var(--cx-col))` }}>
                    <span>Quién y qué</span>
                    {CAPACIDADES.filter((k) => uso.caps.includes(k.id)).map((k) => (
                      <span key={k.id} className="cx-perm__ic" title={k.nombre}>
                        <IconoCap cap={k.id} /><small>{k.nombre}</small>
                      </span>
                    ))}
                  </div>
                  <ul className="cx-perm">
                    {uso.usan.map((u) => {
                      const n = nodo(u.nodo);
                      if (!n) return null;
                      return (
                        <li key={u.nodo} style={{ gridTemplateColumns: `minmax(0, 1fr) repeat(${uso.caps.length}, var(--cx-col))` }}>
                          <span className="cx-perm__p">
                            <Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={34} />
                            <span><b>{n.cargo}</b><small>{n.nombre}</small></span>
                          </span>
                          {CAPACIDADES.filter((k) => uso.caps.includes(k.id)).map((k) => {
                            const fijo = uso.bloqueo[k.id];
                            const on = !fijo && u.caps.includes(k.id);
                            return (
                              <button key={k.id} type="button" role="switch" aria-checked={on}
                                aria-label={`${k.nombre} · ${n.cargo}`} title={fijo ?? bloqueo ?? k.nombre}
                                className={`cx-sw${on ? ' is-on' : ''}${fijo ? ' is-fijo' : ''}`}
                                disabled={Boolean(fijo) || !puedeCambiar} onClick={() => alternar(uso.id, u.nodo, k.id)}>
                                <IconoCap cap={k.id} />
                              </button>
                            );
                          })}
                        </li>
                      );
                    })}
                  </ul>
                  {Object.values(uso.bloqueo).map((t) => <p key={t} className="cx-nota"><svg viewBox="0 0 24 24" aria-hidden><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>{t}</p>)}
                </>
              ) : (
                <div className="cx-hoja__vacio">
                  <Logo c={sel} tam={56} />
                  <p>{sel.e || sel.g}</p>
                </div>
              )}
            </div>

            <div className="cx-hoja__pie">
              {uso ? (
                <>
                  <button type="button" className="g-btn" onClick={() => { const v = estadoConector(salud, sel.id); avisar(v ? `${sel.n}: ${v.texto.toLowerCase()} · ${v.motivo}` : `${sel.n}: de ejemplo, no está conectado de verdad`); }}>Probar conexión</button>
                  <button type="button" className="g-btn g-btn--neg" disabled={!puedeCambiar} title={bloqueo} onClick={() => desconectar(sel.id)}>Desconectar</button>
                </>
              ) : (
                <button type="button" className="g-btn g-btn--pri g-btn--lg" disabled={!puedeCambiar} title={bloqueo} onClick={() => conectar(sel.id)}>Conectar</button>
              )}
            </div>
          </aside>
        </>
      ) : null}

      <div className="cx-globo" role="status" aria-live="polite" data-on={globo ? '' : undefined}>{globo}</div>
    </div>
  );
}
