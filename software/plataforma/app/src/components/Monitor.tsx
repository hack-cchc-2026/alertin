'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { supabaseNavegador } from '@/lib/supabase/cliente';
import { tarjetasEjemplo } from '@/lib/ejemplo';
import {
  CARGOS, DECISION, NIVEL_CARGO, hora,
  type AlertaCanal, type Consulta, type EventoModulo, type Persona,
} from '@/lib/tipos';

type Props = {
  modo: 'ejemplo' | 'real';
  obraId: string;
  eventos: EventoModulo[];
  consultas: Consulta[];
  alertas: AlertaCanal[];
  personas: Persona[];
};

type Conexion = 'conectando' | 'en_vivo' | 'sin_conexion' | 'ejemplo';

const MAX = 40;

function describirEvento(e: EventoModulo): string {
  const p = e.payload ?? {};
  switch (e.tipo) {
    case 'hola': return `Módulo encendido${p.version ? ` · v${String(p.version)}` : ''}${p.bateria_mv ? ` · ${String(p.bateria_mv)} mV` : ''}`;
    case 'tarjeta': return e.permitido === false ? `Tarjeta ${e.uid ?? ''} · no válida` : `Tarjeta ${e.uid ?? ''}`;
    case 'boton': return `${String(p.boton ?? '').toUpperCase()} ${p.estado === 'suelto' ? 'suelto' : 'apretado'}`;
    case 'audio_fin': return 'Fin del audio · acuse enviado';
    case 'estado': return `Estado${p.bateria_mv ? ` · ${String(p.bateria_mv)} mV` : ''}${p.wifi_rssi ? ` · wifi ${String(p.wifi_rssi)} dBm` : ''}`;
    case 'error': return `Error en ${String(p.pieza ?? 'módulo')}${p.detalle ? `: ${String(p.detalle)}` : ''}`;
  }
}

export function Monitor(props: Props) {
  const [eventos, setEventos] = useState(props.eventos);
  const [consultas, setConsultas] = useState(props.consultas);
  const [alertas, setAlertas] = useState(props.alertas);
  const [personas, setPersonas] = useState<Record<string, Persona>>(
    () => Object.fromEntries(props.personas.map((p) => [p.membresia_id, p])),
  );
  const [conexion, setConexion] = useState<Conexion>(props.modo === 'ejemplo' ? 'ejemplo' : 'conectando');
  const [nuevo, setNuevo] = useState<string | null>(null);
  const simulada = useRef(0);
  const personasRef = useRef(personas);
  useEffect(() => { personasRef.current = personas; }, [personas]);

  // Realtime: solo llegan las filas que RLS deja ver a esta sesión.
  useEffect(() => {
    if (props.modo !== 'real') return;
    const sb = supabaseNavegador();
    const filtro = `obra_id=eq.${props.obraId}`;
    const canal = sb
      .channel(`monitor-${props.obraId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'eventos_modulo', filter: filtro }, (m) => {
        const e = m.new as EventoModulo;
        setEventos((xs) => [e, ...xs].slice(0, MAX));
        setNuevo(e.id);
        if (e.membresia_id) void asegurarPersona(e.membresia_id);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'consultas', filter: filtro }, (m) => {
        setConsultas((xs) => [m.new as Consulta, ...xs].slice(0, MAX));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alertas_canal', filter: filtro }, (m) => {
        const a = m.new as AlertaCanal;
        if (!a?.id) return;
        setAlertas((xs) => [a, ...xs.filter((x) => x.id !== a.id)].slice(0, MAX));
      })
      .subscribe((estado) => {
        setConexion(estado === 'SUBSCRIBED' ? 'en_vivo' : estado === 'CLOSED' || estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT' ? 'sin_conexion' : 'conectando');
      });

    async function asegurarPersona(membresiaId: string) {
      if (personasRef.current[membresiaId]) return;
      const { data } = await sb.from('membresias').select('id, cargo, personas(nombre)').eq('id', membresiaId).maybeSingle();
      if (!data) return;
      const p = data.personas as unknown as { nombre: string } | null;
      setPersonas((xs) => ({ ...xs, [membresiaId]: { membresia_id: membresiaId, cargo: data.cargo as string, nombre: p?.nombre ?? '—' } }));
    }

    return () => { void sb.removeChannel(canal); };
  }, [props.modo, props.obraId]);

  useEffect(() => {
    if (!nuevo) return;
    const t = setTimeout(() => setNuevo(null), 2500);
    return () => clearTimeout(t);
  }, [nuevo]);

  const ultimaTarjeta = useMemo(() => eventos.find((e) => e.tipo === 'tarjeta'), [eventos]);
  const persona = ultimaTarjeta?.membresia_id ? personas[ultimaTarjeta.membresia_id] : undefined;
  const cargo = ultimaTarjeta?.cargo ?? persona?.cargo ?? null;
  const alertasAbiertas = alertas.filter((a) => a.estado === 'abierta');

  function simularTarjeta() {
    const t = tarjetasEjemplo[simulada.current % tarjetasEjemplo.length];
    simulada.current += 1;
    const p = t.membresia_id ? personas[t.membresia_id] : undefined;
    const e: EventoModulo = {
      id: `sim-${Date.now()}`, obra_id: props.obraId, dispositivo_id: 'RAD-4', tipo: 'tarjeta', payload: { uid: t.uid },
      uid: t.uid, membresia_id: t.membresia_id, cargo: p?.cargo ?? null, permitido: t.permitido, creado_en: new Date().toISOString(),
    };
    setEventos((xs) => [e, ...xs].slice(0, MAX));
    setNuevo(e.id);
  }

  return (
    <main className="monitor">
      <section className={`tarjeta-actual${ultimaTarjeta && nuevo === ultimaTarjeta.id ? ' destello' : ''}`} aria-live="polite">
        <div className="tarjeta-actual-izq">
          <p className="etiqueta">Última tarjeta</p>
          {ultimaTarjeta ? (
            ultimaTarjeta.permitido === false ? (
              <>
                <p className="cargo-grande cargo-negado">Tarjeta no válida</p>
                <p className="detalle-grande">Habla con tu administrador de obra.</p>
              </>
            ) : (
              <>
                <p className="cargo-grande">{cargo ? CARGOS[cargo] ?? cargo : 'Cargo sin resolver'}</p>
                <p className="detalle-grande">
                  {persona?.nombre ?? '—'}
                  {cargo && NIVEL_CARGO[cargo] ? <span className="nivel">{NIVEL_CARGO[cargo]}</span> : null}
                </p>
              </>
            )
          ) : (
            <p className="cargo-grande cargo-vacio">Esperando tarjeta…</p>
          )}
        </div>
        <div className="tarjeta-actual-der">
          {ultimaTarjeta ? (
            <>
              <span className={`led ${ultimaTarjeta.permitido === false ? 'led-naranjo' : 'led-azul'}`} aria-hidden />
              <p className="meta">{ultimaTarjeta.dispositivo_id ?? 'módulo'} · {hora(ultimaTarjeta.creado_en)}</p>
              <p className="meta">UID {ultimaTarjeta.uid}</p>
            </>
          ) : null}
          <p className={`conexion conexion-${conexion}`}>
            {conexion === 'en_vivo' ? '● En vivo' : conexion === 'conectando' ? '○ Conectando…' : conexion === 'sin_conexion' ? '○ Sin conexión en vivo' : '◌ Ejemplo'}
          </p>
          {props.modo === 'ejemplo' ? (
            <button className="boton" type="button" onClick={simularTarjeta}>Simular tarjeta (ejemplo)</button>
          ) : null}
        </div>
      </section>

      {alertasAbiertas.length ? (
        <section className="alertas" aria-live="assertive">
          {alertasAbiertas.slice(0, 3).map((a) => (
            <article key={a.id} className={`alerta alerta-${a.gravedad}`}>
              <p className="alerta-titulo">Alerta {a.gravedad} · {a.canal}{a.lugar ? ` · ${a.lugar}` : ''}</p>
              <p className="alerta-texto">«{a.transcripcion}»</p>
              <p className="meta">{hora(a.creado_en)} · {a.fuente} · solo se guarda el tramo transcrito</p>
            </article>
          ))}
        </section>
      ) : null}

      <div className="columnas">
        <section className="panel">
          <h2>Módulo</h2>
          <ol className="lista">
            {eventos.length === 0 ? <li className="vacio">Sin eventos todavía.</li> : null}
            {eventos.map((e) => (
              <li key={e.id} className={nuevo === e.id ? 'fila-nueva' : undefined}>
                <span className="hora">{hora(e.creado_en)}</span>
                <span className={`chip chip-${e.tipo}`}>{e.tipo}</span>
                <span>{describirEvento(e)}</span>
                {e.cargo ? <span className="cargo-chico">{CARGOS[e.cargo] ?? e.cargo}</span> : null}
              </li>
            ))}
          </ol>
        </section>

        <section className="panel">
          <h2>Consultas</h2>
          <ol className="lista">
            {consultas.length === 0 ? <li className="vacio">Sin consultas todavía.</li> : null}
            {consultas.map((c) => (
              <li key={c.id} className="consulta">
                <div className="consulta-cabeza">
                  <span className="hora">{hora(c.creado_en)}</span>
                  {c.cargo ? <span className="cargo-chico">{CARGOS[c.cargo] ?? c.cargo}</span> : null}
                  <span className={`decision decision-${c.decision}`}>{DECISION[c.decision]}</span>
                  {c.clase ? <span className="clase">{c.clase}</span> : null}
                </div>
                <p className="pregunta">«{c.texto}»</p>
                {c.respuesta ? <p className="respuesta">{c.respuesta}</p> : null}
                <p className="fuente">Fuente: {c.fuente ?? 'sin fuente'}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
