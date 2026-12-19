'use client';

import { useEffect, useState } from 'react';
import { BotonTema } from './Cromo';
import { Avatar } from './Avatar';
import type { Area } from '@/lib/demo/obra';

type Props = { numeroAlertin: string | null; ejemplo: boolean };

// Cargos de oficina: el retrato ilustrado va sin casco.
const OFICINA = ['Administrador de obra', 'Oficina técnica', 'Calidad', 'ITO'];

const CARGOS = ['Administrador de obra', 'Jefe de terreno', 'Oficina técnica', 'Calidad', 'Prevención de riesgos', 'Jefe de obra', 'Bodega', 'Capataz', 'Operador de grúa', 'Rigger', 'ITO'];

// Consentimiento separado de los términos. Texto breve; el detalle completo va en la política de privacidad.
const CONSENTIMIENTO: { titulo: string; texto: string }[] = [
  {
    titulo: 'Quién trata tus datos y para qué',
    texto: 'La empresa constructora de tu obra es la responsable de tus datos y Alertín los trata por encargo suyo. Los usamos solo para responder tus consultas de obra, avisarte de seguridad y llevar la bitácora de la obra. No los vendemos ni los usamos para publicidad.',
  },
  {
    titulo: 'WhatsApp, mensajes y llamadas de Alertín',
    texto: 'Si aceptas, Alertín te escribirá por WhatsApp para enviarte planos, respuestas y resúmenes, y te llamará solo por alertas de seguridad. Antes de operar con personas reales habrá una forma simple de dejar de recibirlos cuando quieras.',
  },
  {
    titulo: 'Grabación y transcripción de la radio',
    texto: 'De la radio se guarda solo el tramo transcrito de una consulta o de una alerta, nunca el audio. Antes de escuchar un canal con personas reales, todas las personas de ese canal recibirán un aviso previo.',
  },
  {
    titulo: 'Asistencia, ubicación y dispositivo',
    texto: 'Se registra la hora de entrada con tu tarjeta y qué radio tienes asignada. No usamos biometría ni seguimos tu ubicación. Cualquier decisión sobre una persona la revisa un humano: Alertín no sanciona ni hace rankings.',
  },
  {
    titulo: 'Foto y perfil en el organigrama',
    texto: 'En el organigrama aparecen tu nombre, tu cargo y un retrato ilustrado. Tu foto solo se muestra si la autorizas aparte, y puedes quitarla cuando quieras.',
  },
  {
    titulo: 'Conectores y proveedores',
    texto: 'Para funcionar usamos proveedores de mensajería, telefonía, correo, almacenamiento e inteligencia artificial. Algunos guardan o procesan datos fuera de Chile, solo para prestar el servicio. La política de privacidad (hoy en borrador) dirá cuáles son y dónde están.',
  },
  {
    titulo: 'Tus derechos y cómo ejercerlos',
    texto: 'Tienes derecho a pedir acceso, rectificación, supresión, oposición y portabilidad de tus datos. Antes de operar con personas reales habrá un canal para ejercerlos, que quedará indicado en la política de privacidad.',
  },
];

export function Onboarding({ numeroAlertin, ejemplo }: Props) {
  const [paso, setPaso] = useState(0);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [cargo, setCargo] = useState('');
  const [terminos, setTerminos] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoOk, setFotoOk] = useState(false);
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto); }, [foto]);

  const digitos = telefono.replace(/\D/g, '');
  const telefonoOk = /^9\d{8}$/.test(digitos);
  const datosOk = nombre.trim().length >= 3 && telefonoOk && cargo !== '';
  const pasos = ['Cuenta', 'Tus datos', 'Consentimiento', 'Listo'];
  const primerNombre = nombre.trim().split(' ')[0] || 'hola';
  const area: Area = OFICINA.includes(cargo) ? 'mando' : 'terreno';
  const perfil = (
    <div className="onb-perfil" aria-live="polite">
      <span className="org-foto"><Avatar nombre={nombre.trim() || 'Tu nombre'} area={area} foto={foto && fotoOk ? foto : undefined} tam={88} /></span>
      <span className="org-nombre">{nombre.trim() || 'Tu nombre'}</span>
      <span className="org-cargo">{cargo || 'Tu cargo'}</span>
    </div>
  );

  return (
    <main className="onb">
      <div className="onb-caja">
        <header className="onb-cabeza">
          <div className="marca"><span className="marca-punto" aria-hidden /><span className="marca-nombre">Alertín</span></div>
          <span className="onb-cabeza-der">
            <span className="onb-ejemplo">Demo: no se crea ninguna cuenta ni se envía nada</span>
            <BotonTema />
          </span>
        </header>
        <ol className="onb-pasos" aria-label="Pasos">
          {pasos.map((p, i) => <li key={p} className={i === paso ? 'onb-paso-actual' : i < paso ? 'onb-paso-hecho' : undefined}><span>{i + 1}</span>{p}</li>)}
        </ol>

        {paso === 0 ? (
          <section className="onb-cuerpo">
            <p className="sobretitulo">Tu obra, por WhatsApp</p>
            <h1>Crea tu cuenta en Alertín</h1>
            <p>Alertín es el agente de tu obra: le preguntas por radio o por WhatsApp y te responde con la fuente. Entra con tu cuenta de Google y en dos minutos queda listo.</p>
            <button type="button" className="boton boton-grande onb-google" onClick={() => setPaso(1)}>
              <span className="onb-google-icono" aria-hidden>
                <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M6 10h8M10 6v8" stroke="currentColor" strokeWidth="2" /></svg>
              </span>
              Continuar con Google
            </button>
            <p className="meta">{ejemplo ? 'En esta demo el botón avanza sin iniciar sesión.' : 'En esta demo el botón avanza sin iniciar sesión. Pediremos tu nombre, correo, WhatsApp y cargo.'} ¿Ya tienes cuenta? <a href="/entrar">Entrar</a></p>
          </section>
        ) : null}

        {paso === 1 ? (
          <section className="onb-cuerpo">
            <h1>Tus datos de obra</h1>
            {perfil}
            <label className="campo">Nombre y apellido
              <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" placeholder="Como te conocen en la obra" />
            </label>
            <label className="campo">Tu WhatsApp
              <span className="campo-tel"><span>+56</span>
                <input value={telefono} onChange={(e) => setTelefono(e.target.value)} inputMode="tel" autoComplete="tel-national" placeholder="9 XXXX XXXX" />
              </span>
              {telefono && !telefonoOk ? <span className="error">Escribe un celular chileno de 9 dígitos que empiece con 9.</span> : null}
            </label>
            <label className="campo">Cargo
              <select value={cargo} onChange={(e) => setCargo(e.target.value)}>
                <option value="">Elige tu cargo</option>
                {CARGOS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <div className="campo">Tu foto (opcional)
              <label className="boton onb-foto-boton">
                {foto ? 'Cambiar foto' : 'Elegir foto'}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setFoto(URL.createObjectURL(f));
                }} />
              </label>
              {foto ? (
                <label className="casilla">
                  <input type="checkbox" checked={fotoOk} onChange={(e) => setFotoOk(e.target.checked)} />
                  <span>Autorizo que mi foto aparezca en el organigrama de la obra. Puedo quitarla cuando quiera.</span>
                </label>
              ) : null}
              <span className="meta">Sin foto apareces con un retrato ilustrado. En esta demo la foto no sale de tu navegador.</span>
            </div>
            <label className="campo">Obra
              <select defaultValue="CCHC"><option value="CCHC">Obra Sede CChC (demo)</option></select>
              <span className="meta">Tu cargo y tus permisos los confirma la administración de la obra.</span>
            </label>
            <div className="onb-botones">
              <button type="button" className="boton" onClick={() => setPaso(0)}>Atrás</button>
              <button type="button" className="boton boton-primario" disabled={!datosOk} onClick={() => setPaso(2)}>Seguir</button>
            </div>
          </section>
        ) : null}

        {paso === 2 ? (
          <section className="onb-cuerpo">
            <h1>Tus datos, claros</h1>
            <p className="meta">Diseñado con base en la Ley 21.719 de protección de datos personales. Abre cada punto para leerlo.</p>
            <div className="consentimiento">
              {CONSENTIMIENTO.map((c, i) => (
                <details key={c.titulo}>
                  <summary><span className="cons-num">{i + 1}</span>{c.titulo}</summary>
                  <p>{c.texto}</p>
                </details>
              ))}
            </div>
            <label className="casilla">
              <input type="checkbox" checked={terminos} onChange={(e) => setTerminos(e.target.checked)} />
              <span>Acepto los términos y condiciones de uso de Alertín.</span>
            </label>
            <label className="casilla">
              <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} />
              <span>Acepto que Alertín me escriba y me llame por WhatsApp (podré dejar de recibirlos cuando quiera).</span>
            </label>
            <p className="meta onb-legal">
              <a href="/legal/terminos" target="_blank" rel="noopener">Términos (borrador)</a> · <a href="/legal/privacidad" target="_blank" rel="noopener">Política de privacidad (borrador)</a>
            </p>
            <div className="onb-botones">
              <button type="button" className="boton" onClick={() => setPaso(1)}>Atrás</button>
              <button type="button" className="boton boton-primario" disabled={!terminos} onClick={() => setPaso(3)}>Ver cómo sigue</button>
            </div>
          </section>
        ) : null}

        {paso === 3 ? (
          <section className="onb-cuerpo">
            {whatsapp ? (
              <>
                <p className="sobretitulo">Demo</p>
                <h1>Así te escribiría Alertín</h1>
                <div className="chat chat-wa">
                  <p className="chat-cabeza">Alertín</p>
                  <p className="burbuja">
                    Hola {primerNombre}, soy Alertín, el agente de la Obra Sede CChC. Ya puedes preguntarme por radio o por aquí: planos vigentes, programa del día y alertas de seguridad. Cada respuesta va con su fuente. Escríbeme tu pregunta cuando quieras.
                  </p>
                  <p className="chat-hora">ahora</p>
                </div>
                <p className="meta">Es una muestra: no se envió ningún mensaje ni se creó una cuenta.</p>
                {numeroAlertin ? (
                  <a className="boton boton-primario boton-grande" href={`https://wa.me/${numeroAlertin}?text=${encodeURIComponent('Hola Alertín')}`} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
                ) : null}
              </>
            ) : (
              <>
                <p className="sobretitulo">Demo</p>
                <h1>Sin WhatsApp por ahora</h1>
                <p>Así quedarías: con Alertín por radio y en la plataforma, sin mensajes por WhatsApp. Es una muestra: no se creó ninguna cuenta.</p>
              </>
            )}
            <p className="sobretitulo">Así apareces en el organigrama</p>
            {perfil}
            <a className="boton" href="/">Ir a la plataforma</a>
          </section>
        ) : null}
      </div>
    </main>
  );
}
