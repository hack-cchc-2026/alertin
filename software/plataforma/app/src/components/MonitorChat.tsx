'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { Radio3D } from './Radio3D';
import { ORGANIGRAMA, type Area } from '@/lib/demo/obra';
import { RADIOS, chatEjemplo, horaCorta, juntarChat, resumenHoy, type MensajeChat, type RadioId, type TipoAccion } from '@/lib/chat';
import { ultimaSenalTexto, wifiTexto, type ModuloCintura } from '@/lib/modulos-cintura';
import type { LecturaRadioOficial } from '@/lib/agente-servidor';

const REFRESCO_MS = 4000;

// Íconos de línea propios (24 px), sin librería.
const ICONO: Record<string, string> = {
  radio: 'M8 7h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 7V3M9 12h6M9 15h6',
  whatsapp: 'M4 20l1.4-4A8 8 0 1 1 8 18.6zM9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1.2 2 .8',
  llamada: 'M5 4h3l1.5 4-2 1.2a10 10 0 0 0 5.3 5.3L14 12.5l4 1.5v3a2 2 0 0 1-2 2A13 13 0 0 1 3 6a2 2 0 0 1 2-2z',
  correo: 'M3 6h18v12H3zM3 7l9 6 9-6',
  plano: 'M4 5l5-2 6 2 5-2v16l-5 2-6-2-5 2zM9 3v16M15 5v16',
  canal: 'M12 3v4M5 8a10 10 0 0 0 0 8M19 8a10 10 0 0 1 0 8M8.5 10a5 5 0 0 0 0 4M15.5 10a5 5 0 0 1 0 4M12 12h.01',
  tarjeta: 'M3 6h18v12H3zM7 14h4M15 10a2 2 0 1 0 0 .01',
  boton: 'M12 3a5 5 0 0 1 5 5v1H7V8a5 5 0 0 1 5-5zM5 9h14v4H5zM9 13v6h6v-6',
  voz: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  personas: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M21 20a6 6 0 0 0-4-5.6',
};
export function Ico({ id, className }: { id: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONO[id] ?? ICONO.radio} />
    </svg>
  );
}

const ACCION: Record<TipoAccion, string> = { whatsapp: 'Envió WhatsApp', llamada: 'Llamó', correo: 'Dejó borrador de correo', plano: 'Envió plano' };

// Persona del organigrama demo por nombre (foto si es del equipo, área para el retrato ilustrado).
const PERSONAS = new Map(ORGANIGRAMA.map((n) => [n.nombre.toLowerCase(), n]));
function cara(nombre: string, foto?: string): { foto?: string; area: Area } {
  const n = PERSONAS.get(nombre.toLowerCase());
  return { foto: foto ?? n?.foto, area: n?.area ?? 'terreno' };
}

function Burbuja({ m, radio }: { m: MensajeChat; radio: string | null }) {
  if (m.lado === 'alertin') {
    return (
      <li className="mc-fila mc-fila-alertin">
        <div className="mc-burbuja mc-burbuja-alertin">
          <p>{m.texto}</p>
          <span className="mc-pie">
            {m.accion ? (
              <span className={`mc-accion mc-accion-${m.accion.tipo}`} title={ACCION[m.accion.tipo]} aria-label={ACCION[m.accion.tipo]}>
                <Ico id={m.accion.tipo} />
              </span>
            ) : null}
            <time dateTime={m.t}>{horaCorta(m.t)}</time>
          </span>
        </div>
        <span className="mc-av-alertin" aria-hidden><span className="marca-punto" /></span>
      </li>
    );
  }
  const c = cara(m.quien.nombre, m.quien.foto);
  return (
    <li className="mc-fila">
      <Avatar nombre={m.quien.nombre} area={c.area} foto={c.foto} tam={38} />
      <div className="mc-burbuja">
        <span className="mc-quien"><b>{m.quien.nombre}</b>{m.quien.cargo ? <span>{m.quien.cargo}</span> : null}</span>
        <p>{m.texto}</p>
        <span className="mc-pie">
          <span className="mc-canal" title={m.canal === 'canal' ? 'Canal de radio' : m.canal}><Ico id={m.canal === 'canal' ? 'canal' : m.canal} /></span>
          {radio ? <span className="mc-radio-tag">{radio}</span> : null}
          <time dateTime={m.t}>{horaCorta(m.t)}</time>
        </span>
      </div>
    </li>
  );
}

function estadoRadio(l: LecturaRadioOficial): { clase: 'en_linea' | 'sin_senal' | 'esperando'; texto: string } {
  if (l.estado === 'sin_configurar') return { clase: 'esperando', texto: 'Sin conectar' };
  if (l.estado === 'sin_respuesta') return { clase: 'sin_senal', texto: 'Agente sin respuesta' };
  if (!l.radio) return { clase: 'esperando', texto: 'Esperando módulo' };
  return l.radio.enLinea ? { clase: 'en_linea', texto: 'En línea' } : { clase: 'sin_senal', texto: 'Sin señal' };
}

function Estado({ lectura, radio }: { lectura: LecturaRadioOficial; radio: ModuloCintura | null }) {
  const e = estadoRadio(lectura);
  const wifi = radio ? wifiTexto(radio.wifiRssi) : null;
  return (
    <ul className="mc-estado">
      <li className={`mc-estado-${e.clase}`}><span className="mc-punto" aria-hidden /><b>{e.texto}</b><span>{lectura.modulo ?? 'Radio 1'}</span></li>
      <li><Ico id="radio" /><b>{radio ? ultimaSenalTexto(radio, lectura.ahora) : '—'}</b><span>Última señal</span></li>
      <li><Ico id="wifi" /><b>{wifi ? wifi.texto.split(' · ')[0] : '—'}</b><span>Wi-Fi</span></li>
      <li><Ico id="chip" /><b>{radio?.versionFirmware ?? '—'}</b><span>Firmware</span></li>
    </ul>
  );
}

export function MonitorChat({ inicial }: { inicial: LecturaRadioOficial }) {
  const [lectura, setLectura] = useState(inicial);
  const [reales, setReales] = useState<MensajeChat[]>(inicial.mensajes);
  const [activas, setActivas] = useState<Set<RadioId>>(() => new Set([1]));
  const [ahora, setAhora] = useState(inicial.ahora);
  const lista = useRef<HTMLDivElement>(null);
  const ultimo = useRef<string | null>(inicial.mensajes.at(-1)?.t ?? null);
  const moduloRef = useRef(inicial.modulo);

  // Radio 1: lectura por la ruta del servidor (el token nunca llega aquí). Se pausa con la pestaña oculta.
  useEffect(() => {
    let vivo = true;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const q = ultimo.current ? `?desde=${encodeURIComponent(ultimo.current)}` : '';
        const r = await fetch(`/api/conversaciones${q}`, { cache: 'no-store' });
        if (!r.ok || !vivo) return;
        const l = (await r.json()) as LecturaRadioOficial;
        if (!vivo) return;
        setLectura(l);
        setAhora(l.ahora);
        // Si cambió el módulo oficial, se empieza de cero.
        if (l.modulo !== moduloRef.current) { moduloRef.current = l.modulo; ultimo.current = null; setReales(l.mensajes); }
        else if (l.mensajes.length) setReales((xs) => juntarChat(xs, l.mensajes));
        if (l.mensajes.length) ultimo.current = l.mensajes.at(-1)!.t;
      } catch { /* sin red: se reintenta en el próximo tick */ }
    };
    const id = setInterval(tick, REFRESCO_MS);
    return () => { vivo = false; clearInterval(id); };
  }, []);

  const etiquetaRadio = (m: MensajeChat): RadioId => (m.id.startsWith('ej-') ? (Number(m.id[3]) as RadioId) : 1);
  const visibles = useMemo(() => {
    const ej = ([2, 3, 4] as const).filter((r) => activas.has(r)).flatMap((r) => chatEjemplo(r, inicial.ahora));
    return [...(activas.has(1) ? reales : []), ...ej].sort((a, b) => a.t.localeCompare(b.t));
  }, [activas, reales, inicial.ahora]);
  const varias = activas.size > 1;

  // Baja al último mensaje cuando llega uno nuevo (si el usuario ya estaba abajo).
  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight;
  }, [visibles.length]);

  const alternar = (r: RadioId) => setActivas((s) => {
    const n = new Set(s);
    if (n.has(r)) n.delete(r); else n.add(r);
    return n.size ? n : new Set([1]);
  });
  const todas = activas.size === RADIOS.length;
  const e = estadoRadio(lectura);
  const hoy = resumenHoy(visibles);
  const caras = Array.from(new Map(visibles.filter((m) => m.lado === 'persona').map((m) => [m.quien.nombre, m.quien])).values()).slice(0, 8);
  const vacio = visibles.length === 0;
  const lecturaAhora = { ...lectura, ahora };

  return (
    <main className="mc">
      <div className="mc-filtros" role="group" aria-label="Radios">
        <button type="button" className={`mc-chip${todas ? ' is-on' : ''}`} aria-pressed={todas}
          onClick={() => setActivas(todas ? new Set([1]) : new Set(RADIOS))}>Todas</button>
        {RADIOS.map((r) => (
          <button key={r} type="button" className={`mc-chip${activas.has(r) ? ' is-on' : ''}`} aria-pressed={activas.has(r)} onClick={() => alternar(r)}>
            {r === 1 ? <span className={`mc-punto mc-punto-${e.clase}`} aria-hidden /> : null}
            Radio {r}
            {r === 1 ? null : <span className="mc-ej">ejemplo</span>}
          </button>
        ))}
      </div>

      {vacio ? (
        <section className="mc-espera" aria-live="polite">
          <Radio3D className="mc-espera-3d" estado={e.clase} />
          <div className="mc-espera-info">
            <h1>Esperando señal de la Radio 1</h1>
            <Estado lectura={lecturaAhora} radio={lectura.radio} />
            <ol className="mc-pasos" aria-label="Cómo se usa">
              <li><span><Ico id="tarjeta" /></span><b>Pasa la tarjeta</b></li>
              <li><span><Ico id="boton" /></span><b>Aprieta</b></li>
              <li><span><Ico id="voz" /></span><b>Pregunta</b></li>
            </ol>
          </div>
        </section>
      ) : (
        <div className="mc-cuerpo">
          <section className="mc-chat" aria-label="Conversaciones de la obra">
            <div className="mc-lista" ref={lista}>
              <p className="mc-dia"><span>Hoy</span></p>
              <ol aria-live="polite">
                {visibles.map((m) => <Burbuja key={m.id} m={m} radio={varias ? `Radio ${etiquetaRadio(m)}` : null} />)}
              </ol>
            </div>
          </section>

          <aside className="mc-lado">
            <div className="mc-tarjeta mc-tarjeta-radio">
              <Radio3D className="mc-lado-3d" estado={e.clase} />
              <Estado lectura={lecturaAhora} radio={lectura.radio} />
            </div>
            <div className="mc-tarjeta">
              <h2>Hablado hoy</h2>
              <div className="mc-cifras">
                <div><b>{hoy.consultas}</b><span><Ico id="voz" /> consultas</span></div>
                <div><b>{hoy.personas}</b><span><Ico id="personas" /> personas</span></div>
              </div>
              <ul className="mc-acciones">
                {(Object.keys(hoy.acciones) as TipoAccion[]).map((t) => (
                  <li key={t} className={`mc-accion-${t}`} title={ACCION[t]}><Ico id={t} /><b>{hoy.acciones[t]}</b></li>
                ))}
              </ul>
              {caras.length ? (
                <div className="mc-caras" aria-label="Quiénes hablaron hoy">
                  {caras.map((q) => { const c = cara(q.nombre, q.foto); return <Avatar key={q.nombre} nombre={q.nombre} area={c.area} foto={c.foto} tam={34} />; })}
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
