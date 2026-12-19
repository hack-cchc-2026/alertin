# Alertín · qué se escribe en el registro de WhatsApp (Twilio Self Sign-up + Meta)

12-dic-2026. Todo listo para copiar y pegar. Lo único que falta es el chip.

## Desde dónde se activa

**No hay que crear una página de Facebook ni un Facebook nuevo.** Se hace así:

1. **Consola de Twilio**, entrando a la **subcuenta «Alertín»** → Messaging → Senders → WhatsApp senders →
   **Create new sender**. Es el *Self Sign-up*.
2. Twilio abre una ventana de Meta. Se entra con el **Facebook personal de Rodrigo**: Meta exige que un administrador sea
   una persona real, y un perfil inventado viola sus condiciones y puede tumbar todo el portafolio.
3. En esa ventana se **crea un portafolio de negocio nuevo «Alertín»**. El portafolio es de Alertín, no de la persona
   que entra: Rodrigo solo queda como administrador, igual que en cualquier empresa.
4. Después se agregan **Martín y Vicente como administradores** del portafolio, en business.facebook.com →
   Configuración → Personas. Así el número no depende de una sola persona y la cuenta es de los tres.

No se elige ningún portafolio que ya exista (de ninguna empresa), porque ya tienen su propia cuenta de
WhatsApp.

## Campos

| Campo | Valor |
|---|---|
| Nombre del portafolio (Business portfolio) | `Alertín` |
| Nombre y apellido | Los de Rodrigo |
| Correo del negocio | Un correo del equipo que **no** sea de la empresa de ningún integrante (ver «Correo» abajo) |
| Sitio web | `https://alertin.cl` |
| País | Chile |
| Cuenta de WhatsApp Business (WABA) | **Crear nueva** · nombre: `Alertín` |
| Nombre visible (display name) | `Alertín` (alertin.cl muestra el mismo nombre, que es lo que revisa Meta) |
| Categoría | Servicios profesionales (*Professional Services*) |
| Zona horaria | America/Santiago |
| Número | El del chip, en formato +56 9 ... · verificación por **SMS** |
| «Instruct Meta to automatically identify order and lead events» | Dejar como venga; no se usa |

### Perfil (se puede completar después, en el sender de Twilio)

| Campo | Valor | Límite |
|---|---|---|
| Foto | `perfil/alertin-perfil-640.png` (640 × 640, logo centrado; WhatsApp la recorta en círculo) | — |
| Acerca de (*About*) | `La radio de tu obra ahora responde.` | 139 caracteres |
| Descripción | `Alertín es un agente para la obra: responde por radio y por WhatsApp lo que hoy obliga a ir a la oficina técnica. Alertín propone, una persona decide. Prototipo del Hack 2026 CChC.` | 512 caracteres |
| Sitio web | `https://alertin.cl` | hasta 2 |
| Correo | El mismo del portafolio | — |
| Dirección | Vacía | — |

## Correo

alertin.cl no recibe correo hoy (no tiene registros MX). Hay dos opciones:

- **Rápida:** una cuenta de Gmail del equipo (por ejemplo, una que los tres puedan ver). Meta la acepta tal cual.
- **Con dominio:** `hola@alertin.cl` reenviado al correo del equipo. El DNS de alertin.cl está en Vercel, así que solo
  falta elegir un servicio de reenvío y agregar sus 2 registros MX. Se puede hacer después; Meta no lo exige.

## El chip

- Prepago de cualquier compañía. Que **nunca** haya tenido WhatsApp. Si alguien lo instala por error, hay que borrar
  esa cuenta desde la app antes de registrar el número.
- Debe recibir SMS el día del registro. Recibir un SMS no gasta saldo.
- Después del registro el chip solo tiene que seguir vivo: recarga mínima cada pocos meses para que la compañía no lo
  dé de baja.
- Para que llegue el código, ponerlo en un teléfono cualquiera **sin** instalar WhatsApp.

## Qué pasa después del registro

| Cuándo | Qué |
|---|---|
| Al minuto | El sender aparece **ONLINE** en Twilio y ya puede recibir y responder mensajes |
| Horas, hasta ~2 días | Meta revisa el nombre visible «Alertín». Mientras tanto se ve el número en vez del nombre. Por eso conviene registrar **a más tardar el 13-dic** |
| Minutos u horas | `node crear-plantillas.mjs --crear` → las 2 plantillas UTILITY aprobadas |
| Sin verificar el negocio | 250 conversaciones iniciadas por Alertín cada 24 h. La demo no necesita más |
