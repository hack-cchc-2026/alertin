'use client';

import '@/app/resumen.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { ORGANIGRAMA } from '@/lib/demo/obra';
import { clasificar, haceCuanto, juntarEventos, tarjetasNuevas, type Evento } from '@/lib/eventos';
import { franja, type Salud } from '@/lib/salud';
import { useSalud } from '@/lib/useSalud';
import type { LecturaActivos } from '@/lib/activos';

// Resumen de la obra: lo que más se muestra en la demo. Poco texto, vivo y ordenado.
// Se actualiza solo: /api/resumen cada 1 s (eventos del agente + tarjetas) y /api/salud cada 30 s. Sin recargar.

type Respuesta = { eventos: Evento[]; fuente: string; ahora: string; activos: LecturaActivos; activosOk: boolean; conectado: boolean };
export type AlertaObra = { id: string; titulo: string; detalle: string; piso: string; prioridad: string };

const CADA_MS = 1000;
const NUEVO_MS = 6000;
const GMAIL_BORRADORES = 'https://mail.google.com/mail/u/0/#drafts';
const PERSONAS = ORGANIGRAMA.map((n) => ({ id: n.id, nombre: n.nombre, cargo: n.cargo }));

const I: Record<string, string> = {
  tarjeta: 'M3 6h18v12H3zM3 10h18M7 15h4',
  consulta: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  alerta: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  whatsapp: 'M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9.5c0 3 2.5 5.5 5.5 5.5',
  llamada: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z',
  anotacion: 'M4 20h4L19 9l-4-4L4 16z',
  aviso_idioma: 'M3 5h12M9 3v2M5 5c1 4 4 7 8 8M13 5c-1 4-4 7-8 8M14 21l4-9 4 9M15.5 18h5',
  borrador: 'M4 6h16v12H4zM4 7l8 6 8-6',
  propuesta: 'M5 12.5l4.5 4.5L19 7.5',
};
const CANAL: Record<string, string> = {
  radio: 'Radio', whatsapp: 'WhatsApp', llamada_entrante: 'Llamada entrante', llamada_saliente: 'Llamada saliente', panel: 'Panel', terminal: 'Terminal',
};

function Ic({ d, tam = 18 }: { d: string; tam?: number }) {
  return <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}

const persona = (nombre: string | undefined) => ORGANIGRAMA.find((n) => n.nombre === nombre || n.nombre.split(' ')[0] === nombre);

function useResumen() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [activos, setActivos] = useState<LecturaActivos>({ activos: [], aviso: null });
  const [estado, setEstado] = useState<{ conectado: boolean; fuente: string; leido: boolean }>({ conectado: false, fuente: 'cargando', leido: false });
  const [nuevos, setNuevos] = useState<Record<string, number>>({});
  const desde = useRef<string | null>(null);
  const antes = useRef<Set<string> | null>(null);
  const vistos = useRef<Set<string>>(new Set());

  useEffect(() => {
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout> | null = null;
    // Una lectura a la vez: la siguiente se agenda cuando termina la anterior (sin respuestas fuera de orden).
    const ciclo = async () => {
      if (!document.hidden) await leer();
      if (vivo) reloj = setTimeout(ciclo, CADA_MS);
    };
    const leer = async () => {
      try {
        const q = desde.current ?? new Date(Date.now() - 3 * 3600_000).toISOString();
        const r = await fetch(`/api/resumen?desde=${encodeURIComponent(q)}`, { cache: 'no-store' });
        if (!r.ok || !vivo) return;
        const j = (await r.json()) as Respuesta;
        const ahora = Date.now();
        // La primera lectura fija la base: quien ya estaba activo no cuenta como «tarjeta nueva».
        // Una lectura fallida de activos no toca la base (si no, todos «pasarían su tarjeta» al volver la señal).
        let derivados: Evento[] = [];
        if (j.activosOk) {
          derivados = antes.current ? tarjetasNuevas(antes.current, j.activos.activos, PERSONAS, ahora) : [];
          antes.current = new Set(j.activos.activos.filter((a) => a.tipo === 'tarjeta').map((a) => a.nodo));
          setActivos(j.activos);
        }
        const llegan = [...j.eventos, ...derivados].filter((e) => !vistos.current.has(e.id));
        const primera = vistos.current.size === 0 && !desde.current;
        llegan.forEach((e) => vistos.current.add(e.id));
        if (!primera && llegan.length) setNuevos((m) => ({ ...m, ...Object.fromEntries(llegan.map((e) => [e.id, ahora])) }));
        if (llegan.length) setEventos((xs) => juntarEventos(xs, llegan));
        setEstado({ conectado: j.conectado, fuente: j.fuente, leido: true });
        // El cursor avanza solo si /eventos respondió, y con 15 s de traslape (eventos guardados tarde no se pierden;
        // los repetidos los descarta `vistos`).
        if (j.fuente === 'ok') desde.current = new Date(Date.parse(j.ahora) - 15_000).toISOString();
      } catch { /* sin red: queda lo último */ }
    };
    void ciclo();
    return () => { vivo = false; if (reloj) clearTimeout(reloj); };
  }, []);
  return { eventos, activos, estado, nuevos };
}

// Reloj de 1 s para los «hace 12 s» y para apagar el brillo de lo nuevo.
function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 1000); return () => clearInterval(t); }, []);
  return ahora;
}

function Franja({ salud }: { salud: Salud }) {
  return (
    <ul className="rs-salud" aria-label="Salud de los servicios">
      {franja(salud).map((p) => (
        <li key={p.id} className={`rs-salud__i is-${p.color}`} title={`${p.nombre}: ${p.motivo}`}>
          <i aria-hidden /> {p.nombre}
        </li>
      ))}
    </ul>
  );
}

function Contador({ n, txt, d }: { n: number; txt: string; d: string }) {
  return (
    <div className="rs-kpi">
      <span className="rs-kpi__ic"><Ic d={d} tam={17} /></span>
      <b key={n} className="rs-kpi__n">{n}</b>
      <span className="rs-kpi__t">{txt}</span>
    </div>
  );
}

function FilaEvento({ e, ahora, nuevo }: { e: Evento; ahora: number; nuevo: boolean }) {
  const p = persona(e.quien?.nombre);
  const tono = e.tipo === 'alerta' ? (e.severidad === 'critica' ? 'neg' : 'warn') : e.estado === 'error' ? 'neg' : e.tipo === 'tarjeta' ? 'pos' : 'neutro';
  return (
    <li className={`rs-ev is-${tono}${nuevo ? ' is-nuevo' : ''}`}>
      <span className="rs-ev__ic"><Ic d={I[e.tipo] ?? I.consulta} /></span>
      <div className="rs-ev__txt">
        <b>{e.titulo}</b>
        <small>
          {[e.quien ? `${e.quien.nombre.split(' ')[0]}${e.quien.modulo ? ` · ${e.quien.modulo}` : ''}` : null, e.canal ? CANAL[e.canal] : null, e.fuente].filter(Boolean).join(' · ')}
        </small>
      </div>
      {p ? <span className="rs-ev__av"><Avatar nombre={p.nombre} area={p.area} foto={p.foto} tam={30} /></span> : null}
      <time className="rs-ev__t" dateTime={e.t}>{haceCuanto(e.t, ahora)}</time>
    </li>
  );
}

function TarjetaBorrador({ e, ejemplo }: { e: Evento; ejemplo?: boolean }) {
  const b = e.borrador!;
  const [rota, setRota] = useState(false);   // URL firmada vencida: vuelve al ícono del plano
  const mini = rota ? null : e.adjunto?.miniatura ?? e.adjunto?.url ?? null;
  return (
    <article className="rs-borr">
      <header className="rs-borr__cab">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logos/conectores/gmail.svg" alt="" width={18} height={18} />
        <span>Borrador listo para enviar</span>
        {ejemplo ? <em className="rs-ej">Ejemplo</em> : null}
      </header>
      <dl className="rs-borr__campos">
        <div><dt>Para</dt><dd>{b.para}</dd></div>
        <div><dt>Asunto</dt><dd>{b.asunto}</dd></div>
      </dl>
      {e.adjunto ? (
        <div className="rs-borr__adj">
          {mini ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mini} alt={`Plano adjunto · ${e.fuente ?? ''}`} loading="lazy" onError={() => setRota(true)} />
          ) : (
            <span className="rs-borr__plano" aria-hidden><Ic d="M4 4h16v16H4zM4 10h16M10 4v16M14 14l3 3" tam={26} /></span>
          )}
          <span><b>{e.fuente ?? 'Plano'}</b><small>{e.adjunto.tipo === 'plano' ? 'Plano adjunto' : 'Adjunto'}</small></span>
        </div>
      ) : null}
      <footer className="rs-borr__pie">
        <a className="g-btn g-btn--pri" href={b.gmail_url ?? GMAIL_BORRADORES} target="_blank" rel="noopener noreferrer">Abrir en Gmail</a>
        <span className="rs-borr__regla">Lo envía una persona</span>
      </footer>
    </article>
  );
}

function TarjetaPropuesta({ e }: { e: Evento }) {
  const p = e.propuesta!;
  return (
    <article className="rs-prop">
      <span className="rs-prop__ic"><Ic d={I.propuesta} /></span>
      <div>
        <b>{p.texto}</b>
        <small>{p.espera ?? 'Espera un «sí»'}{p.codigo ? ` · ${p.codigo}` : ''}</small>
      </div>
    </article>
  );
}

// Un borrador de muestra para que el bloque no quede vacío antes de la demo. Rotulado «Ejemplo».
const BORRADOR_EJEMPLO: Evento = {
  id: 'ejemplo-borrador', t: new Date(0).toISOString(), tipo: 'borrador', canal: 'whatsapp', quien: null,
  titulo: 'Plano S01 con pilares marcados', detalle: null, fuente: 'S01 rev. R03', estado: 'ok', severidad: null,
  adjunto: { tipo: 'plano', url: null, miniatura: null },
  borrador: { para: 'Oficina técnica', asunto: 'Pilares eje C del S01 · revisar antes del hormigonado', gmail_url: null }, propuesta: null,
};

export function Resumen({ alertasObra, obra }: { alertasObra: AlertaObra[]; obra: string }) {
  const { eventos, activos, estado, nuevos } = useResumen();
  const salud = useSalud();
  const ahora = useAhora();
  const c = useMemo(() => clasificar(eventos, ahora), [eventos, ahora]);
  const enObra = activos.activos.filter((a) => a.tipo === 'tarjeta');
  const esNuevo = (id: string) => (nuevos[id] ? ahora - nuevos[id] < NUEVO_MS : false);
  const vivo = estado.conectado;

  return (
    <main className="pagina rs">
      <div className="rs-cab">
        <div className="rs-cab__t">
          <h1>{obra}</h1>
          <span className={`rs-vivo${vivo ? '' : ' is-off'}`} role="status">
            <i aria-hidden />{!estado.leido ? 'Conectando…' : vivo ? 'En vivo' : 'Sin señal del agente'}
          </span>
        </div>
        <Franja salud={salud} />
      </div>

      <section className="rs-kpis" aria-label="Hoy">
        <Contador n={c.contadores.consultas} txt="consultas" d={I.consulta} />
        <Contador n={c.contadores.tarjetas} txt="tarjetas validadas" d={I.tarjeta} />
        <Contador n={c.contadores.whatsapp} txt="WhatsApp" d={I.whatsapp} />
        <Contador n={c.contadores.llamadas} txt="llamadas" d={I.llamada} />
        <div className="rs-kpi rs-kpi--caras" title="Con tarjeta pasada ahora">
          <span className="rs-caras">
            {enObra.slice(0, 5).map((a) => {
              const n = ORGANIGRAMA.find((x) => x.id === a.nodo);
              return n ? <span key={a.nodo} className="rs-cara"><Avatar nombre={n.nombre} area={n.area} foto={n.foto} tam={30} /></span> : null;
            })}
            {enObra.length === 0 ? <span className="rs-caras__nadie" aria-hidden><Ic d={I.tarjeta} tam={17} /></span> : null}
          </span>
          <b className="rs-kpi__n">{enObra.length}</b>
          <span className="rs-kpi__t">en turno</span>
        </div>
      </section>

      <section className="rs-alertas" aria-labelledby="rs-al">
        <h2 id="rs-al" className="rs-h">Alertas</h2>
        <ul>
          {c.alertas.map((e) => (
            <li key={e.id} className={`rs-al is-${e.severidad === 'critica' ? 'neg' : 'warn'}${esNuevo(e.id) ? ' is-nuevo' : ''}`}>
              <span className="rs-al__ic"><Ic d={I.alerta} tam={22} /></span>
              <div><b>{e.titulo}</b><small>{[e.detalle, haceCuanto(e.t, ahora)].filter(Boolean).join(' · ')}</small></div>
            </li>
          ))}
          {/* Lo que falta para llenar la fila: incidencias abiertas de la obra (obra demo, ficticia). */}
          {alertasObra.slice(0, Math.max(0, 3 - c.alertas.length)).map((a) => (
            <li key={a.id} className={`rs-al is-${a.prioridad === 'alta' ? 'warn' : 'neutro'}`}>
              <span className="rs-al__ic"><Ic d={I.alerta} tam={22} /></span>
              <div><b>{a.titulo}</b><small>{a.piso} · {a.id} · obra demo</small></div>
            </li>
          ))}
        </ul>
      </section>

      <div className="rs-cols">
        <section className="rs-bloque" aria-labelledby="rs-ahora">
          <h2 id="rs-ahora" className="rs-h">Ahora</h2>
          {c.actividad.length ? (
            <ul className="rs-feed">{c.actividad.map((e) => <FilaEvento key={e.id} e={e} ahora={ahora} nuevo={esNuevo(e.id)} />)}</ul>
          ) : (
            <div className="rs-vacio">
              <span className="rs-vacio__pulso" aria-hidden><Ic d={I.consulta} tam={26} /></span>
              <b>Esperando señal</b>
              <small>Pasa una tarjeta por el módulo, escribe al WhatsApp de la obra o llama.</small>
            </div>
          )}
        </section>

        <section className="rs-bloque" aria-labelledby="rs-prep">
          <h2 id="rs-prep" className="rs-h">Alertín te preparó</h2>
          <div className="rs-prep">
            {(c.borradores.length ? c.borradores : [BORRADOR_EJEMPLO]).map((e) => (
              <div key={e.id} className={esNuevo(e.id) ? 'is-nuevo' : undefined}><TarjetaBorrador e={e} ejemplo={e.id === BORRADOR_EJEMPLO.id} /></div>
            ))}
            {c.propuestas.map((e) => <TarjetaPropuesta key={e.id} e={e} />)}
          </div>
        </section>
      </div>
    </main>
  );
}
