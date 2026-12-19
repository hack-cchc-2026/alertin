export function SinAcceso({ correo }: { correo: string | null }) {
  return (
    <main className="entrar">
      <div className="tarjeta-entrar">
        <p className="sobretitulo">Alertín</p>
        <h1>Pedir acceso</h1>
        <p>
          {correo ? <>Entraste como <strong>{correo}</strong>, pero </> : null}
          todavía no tienes una invitación activa en ninguna obra. Pídele al administrador de tu obra que te invite con este
          correo.
        </p>
        <form action="/salir" method="post">
          <button className="boton" type="submit">Entrar con otra cuenta</button>
        </form>
      </div>
    </main>
  );
}
