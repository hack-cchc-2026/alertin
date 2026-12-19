export const metadata = { title: 'Términos y condiciones (borrador) · Alertín' };

// Borrador: no es un documento vigente. Se redacta y revisa antes de operar con personas reales.
export default function Pagina() {
  return (
    <main className="entrar">
      <div className="tarjeta-entrar">
        <p className="sobretitulo">Borrador · Hack 2026</p>
        <h1>Términos y condiciones</h1>
        <p>Este documento está en preparación. Alertín es hoy una demostración con datos ficticios: no opera con personas reales.</p>
        <p className="meta">Antes de usarse en una obra se publicará la versión revisada, diseñada con base en la Ley 21.719 de protección de datos personales.</p>
        <p><a href="/onboarding">Volver</a></p>
      </div>
    </main>
  );
}
