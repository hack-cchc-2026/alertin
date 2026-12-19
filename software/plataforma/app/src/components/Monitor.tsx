'use client';

import { useEffect, useState } from 'react';
import { supabaseNavegador } from '@/lib/supabase/cliente';
import { describirEvento } from '@/lib/modulo';
import { useModulo } from '@/lib/useModulo';
import { EstadoModulos } from '@/components/EstadoModulos';
import {
  CARGOS, DECISION, NIVEL_CARGO, hora,
  type AlertaCanal, type Consulta, type EstadoModulo, type EventoModulo, type Persona,
} from '@/lib/tipos';

type Props = {
  modo: 'ejemplo' | 'real';
  obraId: string;
  eventos: EventoModulo[];
  estados: EstadoModulo[];
  ultimaTarjeta: EventoModulo | null;
  consultas: Consulta[];
  alertas: AlertaCanal[];
  personas: Persona[];
  ahora: number;
};

const MAX = 40;

export function Monitor(props: Props) {
  const { eventos, estados, tarjeta, personas, conexion, nuevo, ahora, simularTarjeta } = useModulo(props);
  const [consultas, setConsultas] = useState(props.consultas);
  const [alertas, setAlertas] = useState(props.alertas);

  // Consultas y alertas del oyente de canal: otra suscripción, solo con Supabase real. RLS decide qué llega.
  useEffect(() => {
    if (props.modo !== 'real') return;
    const sb = supabaseNavegador();
    const filtro = `obra_id=eq.${props.obraId}`;
    const canal = sb
      .channel(`consultas-${props.obraId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'consultas', filter: filtro }, (m) => {
        setConsultas((xs) => [m.new as Consulta, ...xs].slice(0, MAX));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'alertas_canal', filter: filtro }, (m) => {
        const a = m.new as AlertaCanal;
        if (!a?.id) return;
        setAlertas((xs) => [a, ...xs.filter((x) => x.id !== a.id)].slice(0, MAX));
      })
      .subscribe();
    return () => { void sb.removeChannel(canal); };
  }, [props.modo, props.obraId]);

  const persona = tarjeta?.membresia_id ? personas[tarjeta.membresia_id] : undefined;
  const cargo = tarjeta?.cargo ?? persona?.cargo ?? null;
  const alertasAbiertas = alertas.filter((a) => a.estado === 'abierta');

  return (
    <main className="monitor">
      <section className={`tarjeta-actual${tarjeta && nuevo === tarjeta.id ? ' destello' : ''}`} aria-live="polite">
        <div className="tarjeta-actual-izq">
          <p className="etiqueta">Última tarjeta</p>
          {tarjeta ? (
            tarjeta.permitido === false ? (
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
          {tarjeta ? (
            <>
              <span className={`led ${tarjeta.permitido === false ? 'led-naranjo' : 'led-azul'}`} aria-hidden />
              <p className="meta">{tarjeta.dispositivo_id ?? 'módulo'} · {hora(tarjeta.ocurrido_en)}</p>
              <p className="meta">Tarjeta {tarjeta.uid}</p>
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

      <EstadoModulos estados={estados} ahora={ahora} />

      <div className="columnas">
        <section className="panel">
          <h2>Bitácora del módulo</h2>
          <ol className="lista">
            {eventos.length === 0 ? <li className="vacio">Sin eventos todavía.</li> : null}
            {eventos.map((e) => (
              <li key={e.id} className={nuevo === e.id ? 'fila-nueva' : undefined}>
                <span className="hora">{hora(e.ocurrido_en)}</span>
                <span className={`chip chip-${e.tipo}`}>{e.tipo}</span>
                <span>{describirEvento(e)}</span>
                {e.dispositivo_id ? <span className="cargo-chico">{e.dispositivo_id}</span> : null}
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
