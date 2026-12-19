import Link from 'next/link';
import { ultimaSenalTexto, wifiTexto } from '@/lib/modulos-cintura';
import { nombreMaquina } from '@/lib/modulo';
import type { LecturaModulos } from '@/lib/agente-servidor';

// Los módulos de cintura REALES que reportan al servidor del agente. Hoy uno (RAD-2); la grilla está pensada para N.
const PASOS = ['Tarjeta', 'Botón', 'Voz', 'Alertín', 'WhatsApp · llamada'];

export function ModulosCintura({ lectura, conObra }: { lectura: LecturaModulos; conObra: (ruta: string) => string }) {
  const { modulos, ahora } = lectura;
  const enLinea = modulos.filter((m) => m.enLinea).length;
  return (
    <section className="panel mc">
      <header className="mc-cabeza">
        <div>
          <h2>Módulos de cintura</h2>
          <p className="mc-resumen">
            {modulos.length === 0 ? 'Ninguno conectado' : `${enLinea} de ${modulos.length} en línea`}
            <span className="mc-vivo">en vivo · reporta cada 1 s</span>
          </p>
        </div>
        <ol className="mc-flujo" aria-label="Cómo funciona">
          {PASOS.map((p) => <li key={p}>{p}</li>)}
        </ol>
      </header>

      {modulos.length === 0 ? (
        <div className="mc-vacio">
          <span className="mc-punto mc-punto-off" aria-hidden />
          <div>
            <strong>Ningún módulo conectado todavía</strong>
            <p className="meta">El módulo aparece solo cuando manda telemetría.</p>
          </div>
        </div>
      ) : (
        <div className="mc-grilla">
          {modulos.map((m) => {
            const w = wifiTexto(m.wifiRssi);
            return (
              <article key={m.modulo} className={`mc-tarjeta${m.enLinea ? '' : ' mc-off'}`}>
                <div className="mc-fila-id">
                  <strong className="mc-id">{m.modulo}</strong>
                  <span className={`mc-estado ${m.enLinea ? 'is-on' : 'is-off'}`}>
                    <span className={`mc-punto ${m.enLinea ? 'mc-punto-on' : 'mc-punto-off'}`} aria-hidden />
                    {m.enLinea ? 'En línea' : 'Sin señal'}
                  </span>
                </div>
                <p className="mc-maquina">{m.enLinea ? nombreMaquina(m.maquina) : `Última señal ${ultimaSenalTexto(m, ahora)}`}</p>
                <dl className="mc-datos">
                  <dt>Firmware</dt>
                  <dd>
                    {m.versionFirmware ? `v${m.versionFirmware.replace(/^v/i, '')}` : 'sin dato'}
                    {m.estadoVersion === 'al_dia' ? <span className="mc-tag mc-tag-ok">al día</span> : null}
                    {m.estadoVersion === 'desactualizada' ? <span className="mc-tag mc-tag-warn">actualizar</span> : null}
                  </dd>
                  <dt>Wifi</dt>
                  <dd className={`mc-wifi-${w.nivel}`}>{w.texto}</dd>
                  <dt>Señal</dt>
                  <dd>{ultimaSenalTexto(m, ahora)}</dd>
                </dl>
                <Link className="boton boton-primario mc-abrir" href={conObra(`/dispositivos/${m.modulo}`)}>Abrir monitor</Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
