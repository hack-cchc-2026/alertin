'use client';

import { useState } from 'react';
import { TIPO_REGISTRO, nodo, type Comunicacion, type Registro, type TipoRegistro } from '@/lib/demo/obra';

const quien = (id: string) => (id === 'Alertín' ? 'Alertín' : nodo(id) ? `${nodo(id)!.nombre} (${nodo(id)!.cargo.startsWith('ITO') ? nodo(id)!.cargo : nodo(id)!.cargo.charAt(0).toLowerCase() + nodo(id)!.cargo.slice(1)})` : id);

export function ListaComunicaciones({ items }: { items: Comunicacion[] }) {
  const canales = Array.from(new Set(items.map((i) => i.canal)));
  const [canal, setCanal] = useState<string | null>(null);
  const vis = items.filter((i) => !canal || i.canal === canal);
  return (
    <section className="panel">
      <h2>Lo hablado hoy</h2>
      <div className="filtros" role="group" aria-label="Filtrar por canal">
        <button type="button" className={`filtro${canal === null ? ' filtro-activo' : ''}`} onClick={() => setCanal(null)}>Todo ({items.length})</button>
        {canales.map((c) => (
          <button key={c} type="button" className={`filtro${canal === c ? ' filtro-activo' : ''}`} onClick={() => setCanal(c)}>
            {c} ({items.filter((i) => i.canal === c).length})
          </button>
        ))}
      </div>
      <ul className="lista lista-larga">
        {vis.map((i) => (
          <li key={i.id} className="com">
            <span className="hora">{i.hora}</span>
            <span className={`chip chip-${i.tipo}`}>{i.tipo === 'radio' ? 'radio transcrita' : i.tipo}</span>
            <span className="com-canal">{i.canal}</span>
            <span className="com-texto"><strong>{quien(i.de)}{i.para ? ` → ${quien(i.para)}` : ''}:</strong> {i.texto}</span>
          </li>
        ))}
      </ul>
      <p className="meta">De la radio se guarda solo el tramo transcrito, nunca el audio.</p>
    </section>
  );
}

export function RegistroAcciones({ items }: { items: Registro[] }) {
  const tipos = Object.keys(TIPO_REGISTRO) as TipoRegistro[];
  const [tipo, setTipo] = useState<TipoRegistro | null>(null);
  const vis = items.filter((i) => !tipo || i.tipo === tipo);
  return (
    <section className="panel">
      <h2>Registro de acciones de Alertín</h2>
      <div className="filtros" role="group" aria-label="Filtrar por tipo">
        <button type="button" className={`filtro${tipo === null ? ' filtro-activo' : ''}`} onClick={() => setTipo(null)}>Todas</button>
        {tipos.map((t) => (
          <button key={t} type="button" className={`filtro${tipo === t ? ' filtro-activo' : ''}`} onClick={() => setTipo(t)}>
            {TIPO_REGISTRO[t]} ({items.filter((i) => i.tipo === t).length})
          </button>
        ))}
      </div>
      <div className="tabla-envoltura">
        <table className="tabla">
          <thead><tr><th>Hora</th><th>Acción</th><th>Detalle</th><th>Para</th><th>Fuente</th><th>Estado</th></tr></thead>
          <tbody>
            {vis.map((r) => (
              <tr key={r.id}>
                <td className="hora">{r.hora}</td>
                <td><span className={`chip chip-${r.tipo}`}>{TIPO_REGISTRO[r.tipo]}</span></td>
                <td>{r.detalle}</td>
                <td>{r.destino}</td>
                <td className="meta">{r.fuente}</td>
                <td>{r.estado}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="meta">Solo se agrega, nunca se edita. Sin totales por persona.</p>
    </section>
  );
}
