import { conexionModulo, fallasDe, haceCuanto, nombreMaquina, semaforoLatencia } from '@/lib/modulo';
import { hora, type EstadoModulo } from '@/lib/tipos';

// La pizarra: cómo está cada módulo AHORA. Dice solo lo que el módulo reportó:
// una pieza sin falla dice «sin fallas reportadas», no «funciona», porque el módulo no reporta su salud, solo sus errores.
export function EstadoModulos({ estados, ahora }: { estados: EstadoModulo[]; ahora: number }) {
  return (
    <section className="panel">
      <h2>Módulos</h2>
      {estados.length === 0 ? <p className="vacio">Ningún módulo ha reportado todavía.</p> : null}
      <div className="modulos">
        {estados.map((e) => {
          const c = conexionModulo(e.visto_en, ahora);
          const lat = semaforoLatencia(e.latencia_tarjeta_ms);
          const fallas = fallasDe(e);
          const sinSenal = c.estado === 'sin_senal';
          return (
            <article key={`${e.obra_id}-${e.dispositivo_id}`} className={`modulo${sinSenal ? ' modulo-sin-senal' : ''}`}>
              <header className="modulo-cabeza">
                <strong>{e.dispositivo_id}</strong>
                <span className={`pill pill-${c.estado}`}>{sinSenal ? 'Sin señal' : 'En línea'}</span>
                <span className="meta">{haceCuanto(c.haceMs)}</span>
              </header>
              <p className="modulo-maquina">{sinSenal ? 'Sin señal' : nombreMaquina(e.maquina)}</p>
              {sinSenal ? <p className="meta">Último estado reportado: {nombreMaquina(e.maquina)}</p> : null}
              <dl className="datos">
                <dt>Tarjeta → cargo</dt>
                <dd className={`lat lat-${lat.nivel}`}>{lat.texto}{lat.nivel === 'ok' ? ' · dentro de la meta (< 1 s)' : lat.nivel === 'sin_medir' ? '' : ' · sobre la meta (< 1 s)'}</dd>
                <dt>Consultas captadas</dt>
                <dd>{e.capturas ?? 'sin medir'}</dd>
                <dt>Wifi</dt>
                <dd>{e.wifi_rssi ? `${e.wifi_rssi} dBm` : 'sin dato'}</dd>
                <dt>Batería</dt>
                <dd>{e.bateria_mv ? `${e.bateria_mv} mV` : 'sin medir'}</dd>
                <dt>Versión</dt>
                <dd>{e.version ?? '—'}</dd>
              </dl>
              {fallas.length === 0 ? (
                <p className="meta">Sin fallas reportadas desde el último arranque.</p>
              ) : (
                <ul className="fallas">
                  {fallas.map((f) => (
                    <li key={f.pieza}><strong>{f.nombre}</strong>{f.detalle ? `: ${f.detalle}` : ''}{f.en ? <span className="meta"> · {hora(f.en)}</span> : null}</li>
                  ))}
                </ul>
              )}
              <details className="tecnico">
                <summary>Datos técnicos</summary>
                <dl className="datos">
                  <dt>Memoria libre</dt><dd>{e.heap ?? '—'}</dd>
                  <dt>Encendido hace</dt><dd>{e.uptime_s !== null ? `${e.uptime_s} s` : '—'}</dd>
                  <dt>Última señal</dt><dd>{hora(e.visto_en)}</dd>
                </dl>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
