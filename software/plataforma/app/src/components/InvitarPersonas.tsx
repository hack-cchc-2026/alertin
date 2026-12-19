'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { QR, svgQR } from './QR';
import { RecorridoPersona } from './OnboardingPersona';
import {
  CARGOS_OBRA, PLANTILLA_CSV, areaDe, crearCodigo, leerCsv, textoWhatsApp, type CargoObra, type FilaCsv,
} from '@/lib/invitacion';

// Invitar a una persona (enlace + QR) o a muchas (CSV). Todo es local: no crea usuarios ni escribe en ninguna base.

const azar = () => Math.random().toString(36).slice(2, 10);
const archivo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Celda segura para Excel: comillas dobladas y sin fórmulas («=», «+», «-», «@» al inicio).
const celdaCsv = (x: unknown) => { const v = String(x ?? ''); return `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`; };

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Ic({ d, tam = 16 }: { d: string; tam?: number }) {
  return <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}
const D = {
  copiar: 'M9 9h10v11H9zM5 15V4h10',
  bajar: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  nuevo: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5',
  subir: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  ok: 'M5 12.5l4.5 4.5L19 7.5',
  error: 'M12 8v5M12 16.5v.5M10.3 3.9 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  tabla: 'M4 5h16v14H4zM4 10h16M10 5v14',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2',
  flecha: 'M5 12h14M13 6l6 6-6 6',
};

function LogoWhatsApp() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logos/conectores/whatsapp.svg" alt="" width={16} height={16} />;
}

function useOrigen() {
  const [o, setO] = useState('');
  useEffect(() => { setO(window.location.origin); }, []);
  return o;
}

function useAviso() {
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 2400);
    return () => clearTimeout(t);
  }, [aviso]);
  return [aviso, setAviso] as const;
}

async function copiar(texto: string) {
  try { await navigator.clipboard.writeText(texto); return true; } catch { return false; }
}

// ───────── Invitar a una persona ─────────
export function InvitarUna() {
  const origen = useOrigen();
  const [cargo, setCargo] = useState<CargoObra>('Capataz');
  const [nombre, setNombre] = useState('');
  const [semilla, setSemilla] = useState('demo0001');
  const [aviso, setAviso] = useAviso();
  useEffect(() => { setSemilla(azar()); }, []);

  const codigo = useMemo(() => crearCodigo(cargo, nombre, semilla), [cargo, nombre, semilla]);
  const enlace = `${origen}/onboarding/${codigo}`;
  const quien = nombre.trim() || 'Nueva persona';

  return (
    <div className="inv-una">
      <section className="inv-elegir g-glass">
        <h2 className="inv-h">Cargo</h2>
        <div className="inv-cargos" role="radiogroup" aria-label="Cargo">
          {CARGOS_OBRA.filter((c) => c !== 'Practicante').map((c) => (
            <button key={c} type="button" role="radio" aria-checked={c === cargo} className="inv-cargo" onClick={() => setCargo(c)}>
              <Avatar nombre={c} area={areaDe(c)} tam={40} />
              <span>{c}</span>
            </button>
          ))}
        </div>
        <label className="inv-campo">
          <span>Nombre <em>(opcional)</em></span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Ej.: Pedro Soto" autoComplete="off" />
        </label>
      </section>

      <section className="inv-tarjeta g-glass" aria-live="polite">
        <div className="inv-tarjeta-persona">
          <Avatar nombre={quien} area={areaDe(cargo)} tam={52} />
          <div><b>{quien}</b><span>{cargo} · Obra Sede CChC</span></div>
        </div>
        <div className="inv-qr-marco"><QR texto={enlace} tam={232} /></div>
        <p className="inv-enlace" title={enlace}>{enlace.replace(/^https?:\/\//, '')}</p>
        <div className="inv-acciones">
          <button type="button" className="g-btn g-btn--pri g-btn--lg" onClick={async () => setAviso(await copiar(enlace) ? 'Enlace copiado' : 'No se pudo copiar')}>
            <Ic d={D.copiar} />Copiar enlace
          </button>
          <button type="button" className="g-btn g-btn--lg" onClick={() => descargar(`invitacion-${archivo(nombre || cargo)}.svg`, svgQR(enlace), 'image/svg+xml')}>
            <Ic d={D.bajar} />Descargar QR
          </button>
          <a className="g-btn g-btn--lg inv-wa" href={`https://wa.me/?text=${encodeURIComponent(textoWhatsApp(nombre, enlace))}`} target="_blank" rel="noopener noreferrer">
            <LogoWhatsApp />WhatsApp
          </a>
          <button type="button" className="g-btn g-btn--ghost g-btn--lg" onClick={() => setSemilla(azar())} aria-label="Nuevo enlace"><Ic d={D.nuevo} /></button>
        </div>
        <p className="inv-nota">Código de demo: no da acceso real.</p>
      </section>
      <div className="inv-una-pie"><RecorridoPersona cargo={cargo} enlace={origen ? enlace : undefined} /></div>
      {aviso ? <div className="g-toast" role="status"><Ic d={D.ok} />{aviso}</div> : null}
    </div>
  );
}

// ───────── Carga masiva ─────────
export function CargaMasiva() {
  const origen = useOrigen();
  const [filas, setFilas] = useState<FilaCsv[] | null>(null);
  const [archivoNombre, setArchivoNombre] = useState('');
  const [generadas, setGeneradas] = useState<{ fila: FilaCsv; enlace: string }[] | null>(null);
  const [sobre, setSobre] = useState(false);
  const [aviso, setAviso] = useAviso();
  const input = useRef<HTMLInputElement>(null);

  const validas = (filas ?? []).filter((f) => f.errores.length === 0);

  function cargar(texto: string, nombre: string) {
    setFilas(leerCsv(texto));
    setArchivoNombre(nombre);
    setGeneradas(null);
  }
  async function leerArchivo(f: File | undefined) {
    if (!f) return;
    if (f.size > 200_000) { setAviso('El archivo pasa de 200 KB'); return; }
    cargar(await f.text(), f.name);
  }
  function generar() {
    setGeneradas(validas.map((fila) => ({ fila, enlace: `${origen}/onboarding/${crearCodigo(fila.cargo!, fila.nombre, azar())}` })));
  }

  return (
    <div className="inv-masiva">
      {!filas ? (
        <div className="inv-masiva-inicio">
          <label
            className={`inv-soltar g-glass${sobre ? ' is-sobre' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setSobre(true); }}
            onDragLeave={() => setSobre(false)}
            onDrop={(e) => { e.preventDefault(); setSobre(false); leerArchivo(e.dataTransfer.files?.[0]); }}
          >
            <span className="inv-flujo" aria-hidden>
              <span className="inv-flujo-i"><Ic d={D.tabla} tam={30} /></span>
              <Ic d={D.flecha} tam={22} />
              <span className="inv-flujo-i"><Ic d={D.qr} tam={30} /></span>
              <Ic d={D.flecha} tam={22} />
              <span className="inv-flujo-i inv-flujo-wa"><LogoWhatsApp /></span>
            </span>
            <b>Sube tu CSV</b>
            <span className="inv-sub">nombre · cargo · teléfono (opcional)</span>
            <span className="g-btn g-btn--pri g-btn--lg"><Ic d={D.subir} />Elegir archivo</span>
            <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => leerArchivo(e.target.files?.[0])} />
          </label>
          <div className="inv-masiva-lado">
            <button type="button" className="g-btn g-btn--lg" onClick={() => descargar('plantilla-alertin.csv', PLANTILLA_CSV, 'text/csv')}><Ic d={D.bajar} />Plantilla CSV</button>
            <button type="button" className="g-btn g-btn--lg" onClick={() => cargar(PLANTILLA_CSV + 'Sin cargo (ficticio),,\nMarta Ríos (ficticio),Maestro,12345\n', 'ejemplo.csv')}>
              <Ic d={D.tabla} />Probar con ejemplo
            </button>
          </div>
        </div>
      ) : (
        <section className="g-glass inv-revision">
          <div className="inv-revision-cab">
            <b>{archivoNombre}</b>
            <span className="inv-cuenta is-ok"><Ic d={D.ok} tam={14} />{validas.length}</span>
            {filas.length - validas.length ? <span className="inv-cuenta is-mal"><Ic d={D.error} tam={14} />{filas.length - validas.length}</span> : null}
            <span className="g-sp" />
            <button type="button" className="g-btn" onClick={() => { setFilas(null); setGeneradas(null); if (input.current) input.current.value = ''; }}>Cambiar archivo</button>
            <button type="button" className="g-btn g-btn--pri" disabled={!validas.length} onClick={generar}><Ic d={D.qr} />Generar invitaciones ({validas.length})</button>
          </div>
          {!generadas ? (
            <div className="g-scroll-x">
              <table className="g-table inv-tabla">
                <thead><tr><th>Persona</th><th>Cargo</th><th>Teléfono</th><th>Estado</th></tr></thead>
                <tbody>
                  {filas.map((f) => (
                    <tr key={f.linea} className={f.errores.length ? 'is-mal' : undefined}>
                      <td><span className="inv-persona"><Avatar nombre={f.nombre || '—'} area={areaDe(f.cargo ?? '')} tam={26} />{f.nombre || '—'}</span></td>
                      <td>{f.cargo ?? f.cargoTexto ?? '—'}</td>
                      <td className="g-num">{f.telefono ? `+56 ${f.telefono}` : '—'}</td>
                      <td>{f.errores.length ? <span className="inv-error"><Ic d={D.error} tam={14} />{f.errores.join(' · ')}</span> : <span className="inv-ok"><Ic d={D.ok} tam={14} />Lista</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <ul className="inv-generadas">
                {generadas.map(({ fila, enlace }) => (
                  <li key={fila.linea} className="inv-gen">
                    <QR texto={enlace} tam={104} etiqueta={`QR de ${fila.nombre}`} />
                    <div className="inv-gen-txt">
                      <b>{fila.nombre}</b>
                      <span>{fila.cargo}</span>
                      <span className="inv-gen-acc">
                        <button type="button" className="g-btn g-btn--sm" onClick={async () => setAviso(await copiar(enlace) ? 'Enlace copiado' : 'No se pudo copiar')}><Ic d={D.copiar} tam={14} />Copiar</button>
                        <a className="g-btn g-btn--sm" href={`https://wa.me/${fila.telefono ? `56${fila.telefono}` : ''}?text=${encodeURIComponent(textoWhatsApp(fila.nombre, enlace))}`} target="_blank" rel="noopener noreferrer"><LogoWhatsApp /></a>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="inv-revision-pie">
                <button type="button" className="g-btn" onClick={() => descargar('invitaciones-alertin.csv',
                  'nombre,cargo,telefono,enlace\n' + generadas.map(({ fila, enlace }) => [fila.nombre, fila.cargo, fila.telefono, enlace].map(celdaCsv).join(',')).join('\n') + '\n',
                  'text/csv')}><Ic d={D.bajar} />Descargar enlaces (CSV)</button>
                <span className="inv-nota">Códigos de demo: no dan acceso real. Nada se envía solo.</span>
              </div>
            </>
          )}
        </section>
      )}
      <RecorridoPersona cargo={validas[0]?.cargo ?? 'Capataz'} />
      {aviso ? <div className="g-toast" role="status"><Ic d={D.ok} />{aviso}</div> : null}
    </div>
  );
}
