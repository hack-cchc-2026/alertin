'use client';

import { useState, useTransition } from 'react';
import { decidir } from '@/app/propuestas/acciones';
import { CARGOS, TIPO_PROPUESTA, hora, type Persona, type Propuesta } from '@/lib/tipos';

type Props = { modo: 'ejemplo' | 'real'; propuestas: Propuesta[]; personas: Persona[]; miCargo: string | null };

export function ListaPropuestas({ modo, propuestas: iniciales, personas, miCargo }: Props) {
  const [propuestas, setPropuestas] = useState(iniciales);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const nombre = (id: string | null) => personas.find((p) => p.membresia_id === id)?.nombre ?? '—';
  const yoDecido = (p: Propuesta) => miCargo === p.aprueba_cargo || miCargo === 'AO';

  function accion(p: Propuesta, aprobar: boolean) {
    setError(null);
    if (modo === 'ejemplo') {
      setPropuestas((xs) => xs.map((x) => x.id === p.id
        ? { ...x, estado: aprobar ? 'aprobada' : 'rechazada', aprobada_por: 'M-A01', decidido_en: new Date().toISOString() }
        : x));
      return;
    }
    iniciar(async () => {
      const r = await decidir(p.id, aprobar);
      if (!r.ok) { setError(r.mensaje ?? 'No se pudo guardar.'); return; }
      setPropuestas((xs) => xs.map((x) => x.id === p.id
        ? { ...x, estado: aprobar ? 'aprobada' : 'rechazada', decidido_en: new Date().toISOString() }
        : x));
    });
  }

  const abiertas = propuestas.filter((p) => p.estado === 'propuesta');
  const cerradas = propuestas.filter((p) => p.estado !== 'propuesta');

  return (
    <>
      {error ? <p className="error" role="alert">{error}</p> : null}
      {modo === 'ejemplo' ? <p className="aviso-ejemplo">Ejemplo: aprobar o rechazar aquí no se guarda en ninguna base.</p> : null}
      <section className="panel">
        <h2>Pendientes ({abiertas.length})</h2>
        {abiertas.length === 0 ? <p className="vacio">No hay reportes pendientes.</p> : null}
        <ul className="propuestas">
          {abiertas.map((p) => (
            <li key={p.id} className="propuesta">
              <div>
                <p className="propuesta-tipo">{TIPO_PROPUESTA[p.tipo]} · {hora(p.creado_en)}</p>
                <p className="propuesta-texto">{p.texto}</p>
                <p className="meta">Reportó {nombre(p.creada_por)} · Fuente: {p.fuente ?? 'sin fuente'} · Decide: {CARGOS[p.aprueba_cargo] ?? p.aprueba_cargo}</p>
              </div>
              {yoDecido(p) ? (
                <div className="propuesta-botones">
                  <button className="boton boton-primario" disabled={pendiente} onClick={() => accion(p, true)}>Aprobar</button>
                  <button className="boton" disabled={pendiente} onClick={() => accion(p, false)}>Rechazar</button>
                </div>
              ) : (
                <p className="meta">Esperando a {CARGOS[p.aprueba_cargo] ?? p.aprueba_cargo}</p>
              )}
            </li>
          ))}
        </ul>
      </section>
      {cerradas.length ? (
        <section className="panel">
          <h2>Decididas</h2>
          <ul className="propuestas">
            {cerradas.map((p) => (
              <li key={p.id} className={`propuesta propuesta-${p.estado}`}>
                <div>
                  <p className="propuesta-tipo">{TIPO_PROPUESTA[p.tipo]} · {p.estado}</p>
                  <p className="propuesta-texto">{p.texto}</p>
                  <p className="meta">
                    Decidió {nombre(p.aprobada_por)}{p.decidido_en ? ` · ${hora(p.decidido_en)}` : ''} · Fuente: {p.fuente ?? 'sin fuente'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
