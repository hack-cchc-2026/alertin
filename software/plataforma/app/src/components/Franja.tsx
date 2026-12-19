'use client';

import Link from 'next/link';
import { conexionModulo, haceCuanto, nombreMaquina, semaforoLatencia } from '@/lib/modulo';
import { useModulo } from '@/lib/useModulo';
import { CARGOS, NIVEL_CARGO, hora, type EstadoModulo, type EventoModulo, type Persona } from '@/lib/tipos';

type Props = {
  modo: 'ejemplo' | 'real';
  obraId: string;
  obraNombre: string;
  eventos: EventoModulo[];
  estados: EstadoModulo[];
  ultimaTarjeta: EventoModulo | null;
  personas: Persona[];
  ahora: number;
};

// La vista para proyectar: cargo grande, qué hace el módulo y si hay señal. Lo demás está en el monitor (/).
export function Franja(props: Props) {
  const { estados, tarjeta, personas, conexion, nuevo, ahora, simularTarjeta } = useModulo(props);
  const persona = tarjeta?.membresia_id ? personas[tarjeta.membresia_id] : undefined;
  const cargo = tarjeta?.cargo ?? persona?.cargo ?? null;
  // El módulo de la última tarjeta; si todavía no hay tarjeta, el primero que haya reportado.
  const estado = estados.find((e) => e.dispositivo_id === tarjeta?.dispositivo_id) ?? estados[0] ?? null;
  const c = conexionModulo(estado?.visto_en, ahora);
  const lat = semaforoLatencia(estado?.latencia_tarjeta_ms);
  const sinSenal = !estado || c.estado === 'sin_senal';

  return (
    <main className={`vista-franja${tarjeta && nuevo === tarjeta.id ? ' destello' : ''}`}>
      <p className="etiqueta">{props.obraNombre}</p>

      <section aria-live="polite" className="franja-cargo">
        {tarjeta ? (
          tarjeta.permitido === false ? (
            <p className="franja-titulo cargo-negado">Tarjeta no válida</p>
          ) : (
            <>
              <p className="franja-titulo">{cargo ? CARGOS[cargo] ?? cargo : 'Cargo sin resolver'}</p>
              <p className="franja-sub">
                {persona?.nombre ?? '—'}
                {cargo && NIVEL_CARGO[cargo] ? <span className="nivel">{NIVEL_CARGO[cargo]}</span> : null}
              </p>
            </>
          )
        ) : (
          <p className="franja-titulo cargo-vacio">Esperando tarjeta…</p>
        )}
      </section>

      <section className="franja-estado">
        <p className={`franja-maquina${sinSenal ? ' franja-sin-senal' : ''}`}>
          {!estado ? 'Sin módulo' : sinSenal ? 'Módulo sin señal' : nombreMaquina(estado.maquina)}
        </p>
        <p className="franja-datos">
          {estado ? <span className={`pill pill-${c.estado}`}>{estado.dispositivo_id} · {sinSenal ? `sin señal ${haceCuanto(c.haceMs)}` : 'en línea'}</span> : null}
          {estado && !sinSenal ? <span className={`pill pill-lat-${lat.nivel}`}>Tarjeta → cargo: {lat.texto}</span> : null}
          {tarjeta ? <span className="meta">Última tarjeta {hora(tarjeta.ocurrido_en)}</span> : null}
          <span className={`conexion conexion-${conexion}`}>
            {conexion === 'en_vivo' ? '● En vivo' : conexion === 'conectando' ? '○ Conectando…' : conexion === 'sin_conexion' ? '○ Sin conexión en vivo' : '◌ Ejemplo'}
          </span>
        </p>
      </section>

      <p className="franja-pie">
        {props.modo === 'ejemplo' ? <button className="boton" type="button" onClick={simularTarjeta}>Simular tarjeta (ejemplo)</button> : null}
        <Link href="/">Ver el monitor completo</Link>
      </p>
    </main>
  );
}
