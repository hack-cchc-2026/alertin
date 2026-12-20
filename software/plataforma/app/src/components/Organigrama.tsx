'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from './Avatar';
import { LogoConector } from './LogoConector';
import { ORGANIGRAMA, type NodoObra } from '@/lib/demo/obra';
import { ACCIONES, conectoresDe, permisosDe, type Accion, type ConectorId, type PermisosPersona } from '@/lib/demo/conectores';
import type { RolDemo } from '@/lib/demo/roles';
import type { AvisoIdioma, LecturaActivos } from '@/lib/activos';

// Árbol de la obra: foto en círculo, nombre y cargo. Nada más en el nodo; el resto está en el perfil.
// Columna (puede ser fraccionaria) y fila de cada persona. 6 columnas x 4 filas.
// El ITO interno no está en la línea de mando: va al costado del tramo administrador → jefes, con línea punteada.
const POS: Record<string, [number, number]> = {
  AO: [2.5, 0],
  CAL: [1, 1], JT: [2.5, 1], OT: [4, 1], PRA: [5, 1],
  PR: [1, 2], JO: [2.5, 2], BOD: [4, 2], CAPH: [5, 2],
  MAE: [0, 3], CAP1: [1, 3], CAP2: [2, 3], CAP3: [3, 3], GRU: [4, 3], RIG: [5, 3],
};
// Pensado para proyectar (1920x1080): letra grande, filas juntas y todo el árbol en una pantalla.
const COL = 200, W = 188, TEXTO = 58;
const FOTO = [128, 100, 92, 88];              // diámetro de la foto en cada fila
const GAP = 40;                               // aire entre el texto de una fila y la foto de la siguiente (pasa la línea)
const ITO = { foto: 80, dx: 190, banda: 120 }; // ITO al costado: foto, distancia a la línea de mando y alto del tramo
const TOP = FOTO.reduce<number[]>((ys, f, i) => (i ? [...ys, ys[i - 1] + FOTO[i - 1] + TEXTO + (i === 1 ? ITO.banda : GAP)] : [0]), []);
const DESTACADO: Record<string, number> = { JT: 108 };
const ANCHO = 6 * COL, ALTO = TOP[3] + FOTO[3] + TEXTO + 8;

const tam = (id: string) => DESTACADO[id] ?? FOTO[POS[id][1]];
const cx = (id: string) => POS[id][0] * COL + COL / 2;
const arriba = (id: string) => TOP[POS[id][1]];
const centroY = (id: string) => arriba(id) + tam(id) / 2;
const abajo = (id: string) => arriba(id) + tam(id) + TEXTO;
// ITO: centro de su foto, a media altura del tramo entre el administrador y la barra de los jefes.
const BUS_AO = TOP[1] - GAP / 2;
const ITO_X = cx('AO') + ITO.dx, ITO_Y = (abajo('AO') + BUS_AO) / 2 - 6;

// Línea de mando: del pie del padre a una barra, y de la barra a la foto de cada hijo.
function arbol(padre: string, hijos: string[], desde = abajo(padre), bus = (desde + Math.min(...hijos.map(arriba))) / 2): string {
  const xs = [cx(padre), ...hijos.map(cx)];
  let d = `M${cx(padre)},${desde} V${bus} M${Math.min(...xs)},${bus} H${Math.max(...xs)}`;
  for (const h of hijos) d += ` M${cx(h)},${bus} V${arriba(h)}`;
  return d;
}
const lado = (a: string, b: string) => `M${cx(a) + tam(a) / 2 + 6},${centroY(a)} H${cx(b) - tam(b) / 2 - 6}`;

const CLAVE = 'alertin.permisos-demo.v1';
type Cambios = Record<string, PermisosPersona>;

// Quién está activo (tarjeta pasada o aviso recibido): se consulta cada 1 s mientras la pestaña está visible
// (meta: el nodo se pone verde en menos de 2 s después de pasar la tarjeta).
type Activo = { tipo: 'tarjeta' | 'aviso'; modulo: string | null };
function useActivos() {
  const [activos, setActivos] = useState<Record<string, Activo>>({});
  const [aviso, setAviso] = useState<AvisoIdioma>(null);
  useEffect(() => {
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout> | null = null;
    const leer = async () => {
      try {
        const r = await fetch('/api/activos', { cache: 'no-store' });
        if (!r.ok || !vivo) return;
        const j = (await r.json()) as LecturaActivos & { conectado?: boolean };
        if (j.conectado === false) return;   // sin respuesta del agente ≠ nadie activo: queda lo último
        setActivos(Object.fromEntries(j.activos.map((a) => [a.nodo, { tipo: a.tipo, modulo: a.modulo }])));
        setAviso(j.aviso);
      } catch { /* sin red: queda lo último */ }
    };
    // Una lectura a la vez; la siguiente 1 s después de que termina la anterior.
    const ciclo = async () => {
      if (!document.hidden) await leer();
      if (vivo) reloj = setTimeout(ciclo, 1000);
    };
    void ciclo();
    return () => { vivo = false; if (reloj) clearTimeout(reloj); };
  }, []);
  return { activos, aviso };
}

const claseEstado = (n: NodoObra, a: Activo | undefined) =>
  a ? (a.tipo === 'tarjeta' ? ' org-activo' : ' org-avisado') : n.radio?.estado === 'sin_senal' ? ' org-sin-senal' : !n.radio ? ' org-sin-radio' : '';

function Leyenda({ activos }: { activos: number }) {
  return (
    <ul className="org-leyenda" aria-label="Colores">
      <li className="is-activo"><i aria-hidden />Activo y validado{activos ? <b>{activos}</b> : null}</li>
      <li className="is-linea"><i aria-hidden />Radio en línea</li>
      <li className="is-aviso"><i aria-hidden />Recibió aviso</li>
      <li className="is-off"><i aria-hidden />Sin señal</li>
    </ul>
  );
}

export function Organigrama({ rol, yo }: { rol: RolDemo; yo: string }) {
  const [sel, setSel] = useState<NodoObra | null>(null);
  const { activos, aviso } = useActivos();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSel(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  // El árbol se escala para caber en el ancho y en el alto de la pantalla (hasta 70 %); si aun así no cabe, scroll con aviso.
  const envoltura = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(1);
  const [corte, setCorte] = useState({ izq: false, der: false });
  useEffect(() => {
    const el = envoltura.current;
    if (!el) return;
    const medir = () => {
      const alto = window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - 28;
      setEscala(Math.max(0.7, Math.min(1, el.clientWidth / ANCHO, alto / ALTO)));
      const max = el.scrollWidth - el.clientWidth;
      setCorte({ izq: el.scrollLeft > 2, der: max - el.scrollLeft > 2 });
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    window.addEventListener('resize', medir);
    el.addEventListener('scroll', medir, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener('scroll', medir); window.removeEventListener('resize', medir); };
  }, []);

  const hijosDe = (id: string) => ORGANIGRAMA.filter((n) => n.depende === id && !n.lateral).map((n) => n.id);
  const lineas = [
    arbol('AO', hijosDe('AO'), abajo('AO'), BUS_AO),
    arbol('JT', hijosDe('JT')),
    arbol('JO', hijosDe('JO')),
  ];

  return (
    <>
      <Leyenda activos={Object.values(activos).filter((a) => a.tipo === 'tarjeta').length} />
      <div className="org-marco" data-izq={corte.izq} data-der={corte.der}>
        <div className="org-lienzo-envoltura" ref={envoltura}>
          <div className="org-lienzo" style={{ width: ANCHO, height: ALTO, zoom: escala }}>
            <svg className="org-lineas" width={ANCHO} height={ALTO} aria-hidden>
              {lineas.map((d, i) => <path key={i} d={d} />)}
              <path className="org-lateral" d={lado('MAE', 'CAP1')} />
              <path className="org-lateral" d={lado('OT', 'PRA')} />
              <path className="org-lateral" d={`M${cx('AO')},${ITO_Y} H${ITO_X - ITO.foto / 2 - 6}`} />
            </svg>
            {aviso ? (
              <div className="org-aviso-idioma" role="status" style={{ left: ANCHO - 360, top: 0, width: 360 }}>
                <small>Alertín → {ORGANIGRAMA.find((x) => x.id === aviso.nodo)?.nombre ?? 'destinatario'} · {aviso.idioma === 'ko' ? 'en coreano' : aviso.idioma === 'ht' ? 'en creole haitiano' : aviso.idioma.toUpperCase()}</small>
                <span lang="es">ES · {aviso.texto_es}</span>
                <span lang={aviso.idioma}>{aviso.idioma.toUpperCase()} · {aviso.texto}</span>
              </div>
            ) : null}
            {ORGANIGRAMA.map((n) => n.id === 'ITOI' ? (
              <button
                key={n.id}
                type="button"
                className={`org-persona org-asesor${n.id === yo ? ' org-yo' : ''}${sel?.id === n.id ? ' org-sel' : ''}${claseEstado(n, activos[n.id])}`}
                style={{ left: ITO_X - ITO.foto / 2, top: ITO_Y - ITO.foto / 2 - 4 }}
                onClick={() => setSel(n)}
                aria-label={`${n.nombre}, ${n.cargo}. Ver perfil`}
              >
                <span className="org-foto">
                  <Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={ITO.foto} />
                  {n.id === yo ? <em className="org-tu-chip">Tú</em> : null}
                </span>
                <span className="org-quien"><span className="org-nombre">{n.nombre}</span><span className="org-cargo">{n.cargo}</span></span>
              </button>
            ) : (
              <button
                key={n.id}
                type="button"
                className={`org-persona${n.id === yo ? ' org-yo' : ''}${sel?.id === n.id ? ' org-sel' : ''}${claseEstado(n, activos[n.id])}`}
                style={{ left: cx(n.id) - W / 2, top: arriba(n.id), width: W }}
                onClick={() => setSel(n)}
                aria-label={`${n.nombre}, ${n.cargo}. Ver perfil`}
              >
                <span className="org-foto">
                  <Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={tam(n.id)} />
                  {n.id === yo ? <em className="org-tu-chip">Tú</em> : null}
                </span>
                <span className="org-nombre">{n.nombre}</span>
                <span className="org-cargo">{n.cargo}</span>
              </button>
            ))}
          </div>
        </div>
        {corte.der ? <span className="org-aviso" aria-hidden>Desliza para ver más →</span> : null}
      </div>

      {/* Celular: lista jerárquica */}
      <ul className="org-lista">
        <NodoLista id="AO" yo={yo} onSel={setSel} activos={activos} />
      </ul>

      {/* Portal: el vidrio del panel (backdrop-filter) atraparía un position: fixed dentro de la tarjeta */}
      {sel ? createPortal(<Perfil key={sel.id} n={sel} rol={rol} yo={yo} activo={activos[sel.id]} onCerrar={() => setSel(null)} />, document.body) : null}
    </>
  );
}

function NodoLista({ id, yo, onSel, activos }: { id: string; yo: string; onSel: (n: NodoObra) => void; activos: Record<string, Activo> }) {
  const n = ORGANIGRAMA.find((x) => x.id === id)!;
  const hijos = ORGANIGRAMA.filter((h) => h.depende === id);
  return (
    <li>
      <button type="button" className={`org-fila${n.id === yo ? ' org-yo' : ''}${claseEstado(n, activos[n.id])}`} onClick={() => onSel(n)}>
        <Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={44} />
        <span className="org-quien">
          <span className="org-nombre">{n.nombre}</span>
          <span className="org-cargo">{n.cargo}{n.id === yo ? <em className="org-tu"> · tú</em> : null}</span>
        </span>
      </button>
      {hijos.length ? <ul>{hijos.map((h) => <NodoLista key={h.id} id={h.id} yo={yo} onSel={onSel} activos={activos} />)}</ul> : null}
    </li>
  );
}

function leerCambios(): Cambios {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Cambios; } catch { return {}; }
}

function Perfil({ n, rol, yo, activo, onCerrar }: { n: NodoObra; rol: RolDemo; yo: string; activo?: Activo; onCerrar: () => void }) {
  const base = permisosDe(n.id);
  const conectores = conectoresDe(n.id);
  const [cambios, setCambios] = useState<PermisosPersona>({});
  useEffect(() => { setCambios(leerCambios()[n.id] ?? {}); }, [n.id]);

  const edita = rol === 'AO';
  const veInteracciones = rol === 'AO' || rol === 'JT' || rol === 'PR' || n.id === yo;
  const valor = (c: ConectorId, a: Accion) => cambios[c]?.[a] ?? base[c]![a];
  const hayCambios = Object.keys(cambios).length > 0;

  const guardar = (sig: PermisosPersona) => {
    setCambios(sig);
    const todo = leerCambios();
    if (Object.keys(sig).length) todo[n.id] = sig; else delete todo[n.id];
    try { localStorage.setItem(CLAVE, JSON.stringify(todo)); } catch { /* sin almacenamiento: queda en memoria */ }
  };
  const alternar = (c: ConectorId, a: Accion) => {
    const nuevo = { ...base[c]!, ...cambios[c], [a]: !valor(c, a) };
    // Coherencia: sin «ver» no hay crear ni aprobar; crear o aprobar implican ver.
    if (a === 'ver' && !nuevo.ver) { nuevo.crear = false; nuevo.aprobar = false; }
    if (a !== 'ver' && nuevo[a]) nuevo.ver = true;
    const sig = { ...cambios };
    if (nuevo.ver === base[c]!.ver && nuevo.crear === base[c]!.crear && nuevo.aprobar === base[c]!.aprobar) delete sig[c];
    else sig[c] = nuevo;
    guardar(sig);
  };

  return (
    <div className="panel-lateral-fondo" onClick={onCerrar}>
      <aside className="panel-lateral perfil" role="dialog" aria-modal="true" aria-label={`Perfil de ${n.nombre}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="panel-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>

        <header className="perfil-cabeza">
          <span className="perfil-foto"><Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={148} /></span>
          <h3>{n.nombre}</h3>
          <p className="perfil-cargo">{n.cargo}</p>
          {activo?.tipo === 'tarjeta' ? (
            <p className="perfil-activo" role="status"><i aria-hidden />Activo y validado{activo.modulo ? ` · tarjeta en ${activo.modulo}` : ''}</p>
          ) : null}
          <p className="perfil-radio">
            {n.radio ? <><span className={`punto punto-${n.radio.estado}`} aria-hidden /> Módulo <b>{activo?.modulo ?? n.radio.id}</b> · {activo?.tipo === 'tarjeta' || n.radio.estado === 'en_linea' ? 'en línea' : 'sin señal'} · tarjeta {n.radio.tarjeta}</> : 'Sin módulo asignado'}
          </p>
          <p className="perfil-rotulo">{n.equipo ? 'Equipo Alertín · datos de obra de ejemplo' : 'Persona ficticia · retrato ilustrado'}</p>
          {conectores.length ? (
            <div className="perfil-logos" aria-label="Conectores que usa">
              {conectores.map((c) => <LogoConector key={c.id} id={c.id} tam={34} />)}
            </div>
          ) : null}
        </header>

        <section>
          <div className="perfil-titulo">
            <h4>Permisos de su cargo</h4>
            {edita && hayCambios ? <button type="button" className="boton-texto" onClick={() => guardar({})}>Restablecer</button> : null}
          </div>
          {conectores.length ? (
            <div className="permisos-tabla" role="table" aria-label={`Permisos de ${n.cargo} por conector`}>
              <div className="permisos-fila permisos-encabezado" role="row">
                <span role="columnheader">Conector</span>
                {ACCIONES.map((a) => <span key={a.id} role="columnheader" title={a.ayuda}>{a.nombre}</span>)}
              </div>
              {conectores.map((c) => (
                <div key={c.id} className="permisos-fila" role="row">
                  <span className="permisos-conector" role="cell"><LogoConector id={c.id} tam={30} /><span>{c.nombre}</span></span>
                  {ACCIONES.map((a) => {
                    const on = valor(c.id, a.id);
                    return (
                      <span key={a.id} role="cell">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={on}
                          aria-label={`${a.nombre} en ${c.nombre}`}
                          className={`interruptor${on ? ' interruptor-si' : ''}`}
                          onClick={edita ? () => alternar(c.id, a.id) : undefined}
                          aria-disabled={!edita}
                          title={edita ? a.ayuda : 'Solo el administrador de obra edita permisos'}
                        ><span /></button>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : <p className="meta">No usa conectores.</p>}
          <p className="meta perfil-nota">
            {edita
              ? 'Demo: los cambios quedan en este navegador. En la obra los guarda la base y nada se escribe en el software sin el «sí» de quien aprueba.'
              : 'Solo el administrador de obra edita permisos. Crear deja un borrador o propuesta; aprobar es dar el «sí».'}
          </p>
        </section>

        <section>
          <h4>Hoy en la obra</h4>
          {veInteracciones ? (
            <ul className="perfil-hoy">
              {n.interacciones.map((i, k) => <li key={k}><span className="hora">{i.hora}</span><span>{i.texto}</span></li>)}
            </ul>
          ) : <p className="meta">No visible para tu cargo en esta vista de demo.</p>}
        </section>
      </aside>
    </div>
  );
}
