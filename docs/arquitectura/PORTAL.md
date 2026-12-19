# Portal de Alertín

19-dic-2026 · Código en `software/agente/servidor/src/portal/`. Vive en el **mismo servidor y el mismo despliegue** que el
agente (misma función de Vercel, mismo almacén Blob privado). No hay base de datos nueva.

## Para qué sirve

Cada persona entra con su cuenta de Google y conecta **sus** cuentas. Desde ese momento, cuando le escribe a Alertín
desde su WhatsApp vinculado:

- «Prepara un correo a Fabián…» deja el **borrador en su propio Gmail** (nunca se envía) y Alertín responde
  «Borrador listo en tu Gmail: <asunto>. Lo envías tú.» con el enlace a Borradores.
- «¿Qué dice el acta…?» busca en **su** carpeta de Drive (solo lectura; el código solo mira esa carpeta).
- Un número nuevo queda acreditado en la obra sin tocar variables: un administrador le asigna el cargo en el portal.

La pasarela sigue decidiendo los permisos por cargo (regla 1): el portal solo dice **quién** habla y **con qué cuenta**.

## Pantallas

`/portal`

1. **Entrar con Google** (OpenID: `openid email profile`). Solo los correos de `PORTAL_PERMITIDOS` (exactos o
   `@dominio`) o de `PORTAL_ADMINS`. El resto ve «sin acceso».
2. **Mis conexiones**
   | Tarjeta | Qué hace | Permiso de Google |
   |---|---|---|
   | Gmail | Conectar, Probar (borrador de prueba en su Gmail), Desconectar | `gmail.compose` (Google no tiene uno más acotado: permitiría enviar; el código solo crea borradores) |
   | Drive | Conectar, elegir carpeta (link o ID, validado con `files.get`), Probar (5 archivos), Desconectar | `drive.readonly` (permitiría leer todo el Drive; el código solo lee la carpeta elegida) |
   | WhatsApp | Vincular su número con un código de 6 dígitos enviado por WhatsApp | — |
   | Llamadas | Estado y número de Alertín (informativo) | — |
   | Plataforma de planos | Estado del conector de la obra (informativo; la credencial nunca se muestra) | — |
   | Todos los demás | Los 14 conectores por conectar del registro, con «Solicitar conexión» | — |
3. **Administración** (solo `PORTAL_ADMINS`): usuarios, qué conectó cada uno (sin tokens), teléfono enmascarado,
   cargo en la obra demo (se elige de las personas con membresía activa) y solicitudes de conectores. Desvincular.
4. **Borrar mi cuenta** (Ley 21.719): revoca el permiso en Google y borra todo lo que el portal guarda de la persona.

Desconectar Gmail o Drive revoca **todo** el permiso de la app en Google (Gmail y Drive a la vez): Google no permite
revocar un solo scope. La pantalla lo avisa.

## Flujo de Google

- `GET /portal/google/entrar?para=login|gmail|drive` genera `state`, verificador PKCE (S256) y `nonce`, los guarda en una
  cookie firmada de 10 min (`alertin_oauth`, solo en `/portal/google`) y redirige a Google con el redirect URI exacto
  `${URL_PUBLICA}/portal/google/callback`.
- Gmail y Drive piden el permiso **incremental** (`include_granted_scopes=true`, `access_type=offline`,
  `prompt=consent`, `login_hint` = el correo de la sesión).
- El callback compara `state`, canjea el código con el verificador, y valida del `id_token` `iss`, `aud`, `exp`,
  `nonce` y `email_verified` (llega directo de Google por TLS). Para Gmail y Drive exige **la misma cuenta** de la sesión
  y que el permiso pedido venga en el `scope` concedido.
- El **refresh token** se guarda cifrado con AES-256-GCM (`PORTAL_CIFRADO`, el usuario como AAD) y se descifra solo al
  usarlo. Nunca se loguea ni llega al navegador.

## Vincular el WhatsApp

1. La persona escribe su número; Alertín le manda «Tu código de Alertín es NNNNNN» con `enviarWhatsApp`.
   Si WhatsApp no lo entrega (fuera de la ventana de 24 h de un número que nunca escribió), el portal dice
   «Escríbele primero a Alertín por WhatsApp y vuelve a pedirlo».
2. El código vale 10 min, un solo uso, 5 intentos; se guarda como HMAC. Máximo 3 envíos por hora por número.
3. Queda `teléfono → cuenta` en el almacén. Cargo: el que fije un admin; por defecto, el del número si ya estaba en
   `WHATSAPP_ACREDITADOS`; si no, **ninguno** (denegación por defecto) y Alertín responde «falta que un administrador
   te asigne el cargo».

Si el admin elige «Sin cargo», queda guardado explícito y el número queda denegado aunque esté en
`WHATSAPP_ACREDITADOS`. Si sacan el correo de la persona de la lista de acceso (o borra su cuenta), su vínculo deja de
valer en el mismo momento: el WhatsApp vuelve a lo que diga `WHATSAPP_ACREDITADOS` y no se usan sus cuentas de Google.

El webhook de WhatsApp (`whatsapp-entrante.mjs`) llama a `resolverConPortal(From)`: mira primero el vínculo del portal y
después `WHATSAPP_ACREDITADOS`. El contexto lleva `usuario_portal`; `correo.borrador` / `correo.contacto` y
`drive.buscar` usan la cuenta de esa persona si la conectó, y si no caen al Gmail/Drive global de la obra y después al
respaldo simulado. Si el almacén no responde, todo sigue como antes (nunca silencio).

## Qué se guarda (almacén del agente, Blob privado)

| Clave | Contenido |
|---|---|
| `portal/usuarios/<sha256(correo)>/perfil.json` | correo, nombre, primer y último ingreso |
| `portal/usuarios/<u>/google.json` | refresh token cifrado, Gmail/Drive sí/no, carpeta (id y nombre) |
| `portal/usuarios/<u>/telefono.json` | clave HMAC del teléfono y el número enmascarado |
| `portal/telefonos/<hmac(tel)>.json` | cuenta y persona de la obra (cargo) |
| `portal/codigos/<u>.json` | código de vinculación (HMAC), vence en 10 min |
| `portal/limites/<hmac(tel)>.json` | envíos de código de la última hora |
| `portal/solicitudes/<u>-<conector>.json` | solicitudes de conectores |

Nunca un teléfono ni un correo en una clave, ni el teléfono completo en ningún archivo.

## Seguridad

- Sesión: cookie firmada HMAC-SHA256 (`PORTAL_SECRETO`), `HttpOnly; Secure; SameSite=Lax`, 12 h. En cada petición se
  vuelve a mirar la lista de acceso (sacar a alguien de `PORTAL_PERMITIDOS` lo saca al tiro).
- Cupos atómicos (sin transacciones): los intentos del código y los envíos por hora reclaman cada uno una clave nueva
  con «solo si no existe», así N peticiones en paralelo no se pasan del tope. Además, 5 códigos por hora por cuenta.
- El vínculo del teléfono se busca con un tope de 800 ms: si el almacén está lento, el mensaje se atiende sin portal.
- CSRF: todo POST exige la cabecera `x-csrf` (HMAC del id de sesión) y, si el navegador manda `Origin`, que sea el nuestro.
- Cabeceras: CSP sin `unsafe-inline` (`script-src 'self'`), `X-Frame-Options: DENY`, `no-store`, HSTS.
- Fail-closed: sin `PORTAL_SECRETO`, `PORTAL_CIFRADO`, cliente de Google, `PORTAL_PERMITIDOS` o `URL_PUBLICA`, el portal
  muestra qué variable falta (el nombre, nunca el valor) y no deja entrar.
- La bitácora registra «ingreso», «Gmail conectado», «código enviado», sin correos, teléfonos ni tokens.

## Variables

| Variable | Qué es |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Cliente OAuth **web** con el redirect exacto. Si el refresh token global salió de otro cliente («Escritorio»), usar `PORTAL_GOOGLE_CLIENT_ID` / `PORTAL_GOOGLE_CLIENT_SECRET` para el portal y no romper el Gmail global |
| `PORTAL_SECRETO` | ≥ 32 caracteres aleatorios (`openssl rand -base64 48`) |
| `PORTAL_CIFRADO` | 32 bytes en base64 (`openssl rand -base64 32`). Cambiarla invalida los tokens guardados (hay que reconectar) |
| `PORTAL_PERMITIDOS` | correos o `@dominio` que pueden entrar |
| `PORTAL_ADMINS` | administradores. Acepta `@dominio`, pero entonces **todo el dominio** puede asignar cargos (incluso uno que ve montos): para la demo conviene correos exactos |
| `URL_PUBLICA` | base pública exacta (la misma del webhook) |

En Google Cloud: pantalla de consentimiento en modo prueba con los usuarios de prueba, y en «Clientes» el redirect
`${URL_PUBLICA}/portal/google/callback` (uno por cada URL: producción y, si se prueba, el preview).

## Pruebas

`npm test` (sin red, Google falso): `test/portal.test.mjs` cubre login con state/PKCE/nonce, lista de acceso, cifrado
ida y vuelta, CSRF, conexión de Gmail con otra cuenta o sin el permiso, vinculación con código (un uso, límite por hora,
error de la ventana de 24 h), el agente creando el borrador en el Gmail de quien habla, admin asignando cargo a un número
nuevo, y borrado de cuenta con revocación.
