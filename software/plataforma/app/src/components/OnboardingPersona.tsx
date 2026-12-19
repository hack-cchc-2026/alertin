'use client';

import '@/app/invitaciones.css';
import { useState } from 'react';
import { BotonTema } from './Cromo';
import { Avatar } from './Avatar';
import { Radio3D } from './Radio3D';
import { areaDe, type Invitacion } from '@/lib/invitacion';

// Onboarding de UNA persona, desde su enlace o QR. Pasos visuales, una línea por paso.
// Demo: el botón de Google avanza sin iniciar sesión, la tarjeta es simulada y no se crea ninguna cuenta.

const PASOS = ['Google', 'Cargo', 'Escucha', 'Tarjeta', 'Listo'];

function LogoGoogle({ tam = 22 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Ic({ d, tam = 34 }: { d: string; tam?: number }) {
  return <svg viewBox="0 0 24 24" width={tam} height={tam} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}
const D = {
  boton: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 9v4M10 17h4',
  texto: 'M4 6h16M4 10h16M4 14h10M4 18h7',
  alerta: 'M12 9v4M12 16.5v.5M10.3 3.9 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  ok: 'M5 12.5l4.5 4.5L19 7.5',
  nfc: 'M6 8.5a6 6 0 0 1 0 7M9.5 6a10 10 0 0 1 0 12M13 4a13 13 0 0 1 0 16',
};

export function OnboardingPersona({ inv, numeroAlertin }: { inv: Invitacion; numeroAlertin: string | null }) {
  const [paso, setPaso] = useState(0);
  const [terminos, setTerminos] = useState(false);
  const [whatsapp, setWhatsapp] = useState(true);
  const [tarjeta, setTarjeta] = useState<string | null>(null);
  const nombre = inv.nombre || 'Hola';
  const primer = inv.nombre ? inv.nombre.split(' ')[0] : '';
  const area = areaDe(inv.cargo);
  const siguiente = () => setPaso((p) => Math.min(p + 1, PASOS.length - 1));

  return (
    <main className="inv-persona-pag">
      <div className="inv-caja g-glass">
        <header className="inv-caja-cab">
          <span className="marca"><span className="marca-punto" aria-hidden /><span className="marca-nombre">Alertín</span></span>
          <ol className="inv-progreso" aria-label={`Paso ${paso + 1} de ${PASOS.length}`}>
            {PASOS.map((p, i) => <li key={p} className={i < paso ? 'is-hecho' : i === paso ? 'is-actual' : undefined} title={p}><span className="sr-only">{p}</span></li>)}
          </ol>
          <BotonTema />
        </header>

        {paso === 0 ? (
          <section className="inv-paso">
            <div className="inv-arte"><Avatar nombre={inv.nombre || inv.cargo} area={area} tam={132} /></div>
            <h1>{primer ? `${primer}, te invitaron a Alertín` : 'Te invitaron a Alertín'}</h1>
            <p className="inv-linea">El agente de la Obra Sede CChC, en tu radio y tu WhatsApp.</p>
            <button type="button" className="inv-google" onClick={siguiente}><LogoGoogle />Continuar con Google</button>
          </section>
        ) : null}

        {paso === 1 ? (
          <section className="inv-paso">
            <div className="inv-arte inv-arte-perfil">
              <Avatar nombre={inv.nombre || inv.cargo} area={area} tam={112} />
              <b>{inv.nombre || 'Tu nombre'}</b>
              <span className="inv-pildora">{inv.cargo}</span>
              <span className="inv-pildora is-obra">Obra Sede CChC (demo)</span>
            </div>
            <h1>¿Eres tú?</h1>
            <p className="inv-linea">Tus permisos dependen de tu cargo.</p>
            <div className="inv-botones">
              <button type="button" className="g-btn g-btn--lg" onClick={() => setPaso(0)}>Atrás</button>
              <button type="button" className="g-btn g-btn--pri g-btn--lg" onClick={siguiente}>Sí, soy yo</button>
            </div>
          </section>
        ) : null}

        {paso === 2 ? (
          <section className="inv-paso">
            <h1>Así escucha Alertín</h1>
            <ul className="inv-reglas">
              <li><span className="inv-regla-i"><Ic d={D.boton} /></span><b>Solo mientras aprietas el botón</b></li>
              <li><span className="inv-regla-i"><Ic d={D.texto} /></span><b>Guarda el texto, nunca el audio</b></li>
              <li><span className="inv-regla-i"><Ic d={D.alerta} /></span><b>En la radio de la obra solo da alertas</b></li>
            </ul>
            <label className="inv-casilla">
              <input type="checkbox" checked={terminos} onChange={(e) => setTerminos(e.target.checked)} />
              <span>Acepto los <a href="/legal/terminos" target="_blank" rel="noopener">términos</a> y la <a href="/legal/privacidad" target="_blank" rel="noopener">privacidad</a></span>
            </label>
            <label className="inv-casilla">
              <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} />
              <span>Que Alertín me escriba por WhatsApp</span>
            </label>
            <div className="inv-botones">
              <button type="button" className="g-btn g-btn--lg" onClick={() => setPaso(1)}>Atrás</button>
              <button type="button" className="g-btn g-btn--pri g-btn--lg" disabled={!terminos} onClick={siguiente}>Aceptar</button>
            </div>
          </section>
        ) : null}

        {paso === 3 ? (
          <section className="inv-paso">
            <div className="inv-arte-radio">
              <Radio3D className="inv-radio3d" estado={tarjeta ? 'en_linea' : 'esperando'} etiqueta="Módulo de cintura Alertín" />
              <span className={`inv-nfc${tarjeta ? ' is-ok' : ''}`} aria-hidden>
                {tarjeta ? <Ic d={D.ok} tam={26} /> : <Ic d={D.nfc} tam={26} />}
              </span>
            </div>
            <h1>{tarjeta ? `Tarjeta ${tarjeta} lista` : 'Acerca tu tarjeta al módulo'}</h1>
            <p className="inv-linea">{tarjeta ? 'Ya puedes preguntar por radio.' : 'Tu tarjeta te identifica. Sin huella ni cara.'}</p>
            <div className="inv-botones">
              <button type="button" className="g-btn g-btn--lg" onClick={() => setPaso(2)}>Atrás</button>
              {tarjeta
                ? <button type="button" className="g-btn g-btn--pri g-btn--lg" onClick={siguiente}>Seguir</button>
                : <button type="button" className="g-btn g-btn--pri g-btn--lg" onClick={() => setTarjeta(`****${Math.floor(Math.random() * 256).toString(16).toUpperCase().padStart(2, '0')}`)}>Simular tarjeta</button>}
            </div>
          </section>
        ) : null}

        {paso === 4 ? (
          <section className="inv-paso">
            <div className="inv-listo"><Ic d={D.ok} tam={54} /></div>
            <h1>{primer ? `Listo, ${primer}` : 'Listo'}</h1>
            {whatsapp ? (
              <div className="inv-chat">
                <span className="inv-chat-cab">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/logos/conectores/whatsapp.svg" alt="" width={18} height={18} />Alertín
                </span>
                <p className="inv-burbuja">Hola {primer || nombre}, soy Alertín. Pregúntame por radio o por aquí: planos, programa y alertas, con su fuente.</p>
              </div>
            ) : (
              <p className="inv-linea">Te quedas con Alertín por radio.</p>
            )}
            <div className="inv-botones">
              {whatsapp && numeroAlertin ? (
                <a className="g-btn g-btn--pri g-btn--lg" href={`https://wa.me/${numeroAlertin}?text=${encodeURIComponent('Hola Alertín')}`} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
              ) : null}
              <a className="g-btn g-btn--lg" href="/">Ir a la plataforma</a>
            </div>
          </section>
        ) : null}

        <p className="inv-nota inv-nota-pie">Invitación de demo: no da acceso real ni crea cuentas.</p>
      </div>
    </main>
  );
}

export function InvitacionNoValida() {
  return (
    <main className="inv-persona-pag">
      <div className="inv-caja g-glass">
        <section className="inv-paso">
          <div className="inv-listo is-mal"><Ic d={D.alerta} tam={48} /></div>
          <h1>Invitación no válida</h1>
          <p className="inv-linea">Pide un enlace nuevo a la administración de la obra.</p>
          <a className="g-btn g-btn--lg" href="/onboarding">Volver</a>
        </section>
      </div>
    </main>
  );
}

// Lo que verá la persona invitada, en 5 imágenes. Va debajo de Invitar y de Carga masiva.
export function RecorridoPersona({ cargo, enlace }: { cargo: string; enlace?: string }) {
  return (
    <section className="inv-recorrido g-glass" aria-label="Lo que verá la persona">
      <div className="inv-recorrido-cab">
        <h2 className="inv-h">Lo que verá la persona</h2>
        {enlace ? <a className="g-btn g-btn--sm" href={enlace} target="_blank" rel="noopener noreferrer">Probar su enlace</a> : null}
      </div>
      <ol>
        <li><span className="inv-rec-i is-blanco"><LogoGoogle tam={30} /></span>Entra con Google</li>
        <li><span className="inv-rec-i is-blanco"><Avatar nombre={cargo} area={areaDe(cargo)} tam={56} /></span>Confirma su cargo</li>
        <li><span className="inv-rec-i"><Ic d={D.boton} tam={30} /></span>Cómo escucha</li>
        <li><span className="inv-rec-i"><Ic d={D.nfc} tam={30} /></span>Su tarjeta</li>
        <li><span className="inv-rec-i is-ok"><Ic d={D.ok} tam={30} /></span>Listo</li>
      </ol>
    </section>
  );
}
