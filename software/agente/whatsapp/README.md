# Alertín · número de WhatsApp (Twilio)

11-dic-2026 · Kit para dejar la cañería de WhatsApp probada **antes** del Hack CChC (18-20 dic). El repo del hack
reusa `twilio.mjs` (firma, envío, plantillas) y reemplaza el `responder()` de `servidor.mjs` por la pasarela + el LLM.

## Decisión

| Qué | Cómo | Por qué |
|---|---|---|
| Proveedor | **Twilio** (la cuenta que Rodrigo ya tiene y paga) | Ya probada en producción con WhatsApp; sin trámite nuevo de proveedor |
| Dónde | **Subcuenta «Alertín»** dentro de esa cuenta | Twilio admite **un solo WABA por cuenta o subcuenta** (error 63102). La cuenta principal ya tiene el suyo |
| Meta | **Portafolio de Meta Business nuevo «Alertín»** + WABA nuevo, creado en el Self Sign-up de la subcuenta | `DECISIONES-CONSEJO` §h: cuenta Meta propia de Alertín, no de la empresa de ningún integrante |
| Número | **Chip prepago nuevo** (~7 mil pesos), que nunca haya tenido WhatsApp | Recibe por SMS el código de Meta al instante. Un número chileno de Twilio pide un paquete regulatorio que tarda días |
| Nombre visible | «Alertín» | Meta revisa el nombre; por eso se registra **a más tardar el 13-dic** |
| Plan B | **Sandbox de WhatsApp de Twilio** en la misma subcuenta | Funciona hoy, sin Meta; cada teléfono se une con `join <palabras>` |

## Hoy: prueba con el sandbox (≈20 min)

1. **Console de Twilio → Admin → Subaccounts → Create** «Alertín». Entrar a la subcuenta y copiar su *Account SID* y *Auth Token*.
2. `cp .env.example .env` y pegar ahí el SID y el token (`.env` no se sube al repo).
3. Subcuenta → **Messaging → Try it out → Send a WhatsApp message**: desde tu teléfono, enviar `join <palabras>` al +1 415 523 8886.
4. Levantar el webhook y un túnel:
   ```bash
   node servidor.mjs                                   # terminal 1
   brew install cloudflared && cloudflared tunnel --url http://localhost:8787   # terminal 2 → https://xxxx.trycloudflare.com
   ```
5. Poner `PUBLIC_URL=https://xxxx.trycloudflare.com/whatsapp` en `.env` y reiniciar el servidor.
6. Sandbox settings → **When a message comes in** = esa URL, método POST. **Status callback URL** = `https://xxxx.trycloudflare.com/estado`.
7. Probar:
   ```bash
   node verificar.mjs                                  # subcuenta activa, saldo, senders, plantillas
   curl -s localhost:8787/invitar -d '{"telefono":"+569XXXXXXXX","nombre":"Rodrigo","obra":"Obra ficticia A","rol":"Administrador"}'
   # → abrir el "link" en el teléfono, enviar el mensaje ya escrito → llega el saludo de Alertín
   node enviar.mjs +569XXXXXXXX "Prueba de salida"     # saliente dentro de la ventana de 24 h
   ```
8. Sin Twilio: `node prueba-local.mjs` prueba firma, invitación, código atado, un solo uso, PAUSA y SEGUIR (10 checks).

## Antes del 13-dic: número propio de Alertín

Campos exactos, foto de perfil y respuestas sobre Facebook: **`FORMULARIO-META.md`**.

1. Comprar el chip, ponerlo en un teléfono **sin** instalar WhatsApp y confirmar que recibe SMS.
2. Subcuenta Alertín → **Messaging → Senders → WhatsApp senders → Create new sender** (Self Sign-up).
3. En la ventana de Meta: **crear un portafolio nuevo «Alertín»** (no elegir uno existente) → **crear un WABA nuevo** →
   nombre visible «Alertín», categoría «Servicios profesionales», descripción y sitio `https://alertin.cl`.
4. Número = el del chip, verificar con el código de Meta por SMS.
5. Webhook del sender = la URL pública del servidor (el túnel hoy; el deploy del repo del hack después).
6. `TWILIO_WHATSAPP_FROM=whatsapp:+569...` en `.env` → `node verificar.mjs` debe mostrar el sender **ONLINE**.
7. `node crear-plantillas.mjs --crear` → las 2 plantillas UTILITY a aprobación (suelen aprobarse en minutos u horas).
8. Foto de perfil cuadrada de Alertín en el sender.

Límites sin verificar el negocio en Meta: 250 conversaciones iniciadas por Alertín cada 24 h y 2 números. Para la
demo sobra; la verificación del negocio no es necesaria.

## Costos de referencia

| Uso | Costo |
|---|---|
| Responder dentro de las 24 h de que la persona escribió | ~USD 0,005 por mensaje de Twilio; Meta no cobra |
| Iniciar conversación fuera de 24 h (plantilla UTILITY) | ~USD 0,02 + 0,005 |
| Las 36 h del hack | Del orden de USD 5. Ver el saldo con `node verificar.mjs` el 17-dic |

## Día del hack (checklist)

- [ ] 17-dic: `node verificar.mjs` sin advertencias (sender ONLINE, 2 plantillas `approved`, saldo).
- [ ] Al llegar: deploy del repo nuevo → cambiar el webhook del sender a la URL del deploy (`/whatsapp` y `/estado`).
- [ ] `TWILIO_ENFORCE_SIGNATURE=true` y `PUBLIC_URL` **idéntica** a la configurada en Twilio (si no, todo da 403).
- [ ] Ningún texto de variable de plantilla con salto de línea, tab o 5 espacios: Twilio lo rechaza (21656). `enviar.mjs` lo bloquea antes.
- [ ] Probar con 2 teléfonos: acreditación, pregunta, PAUSA, código desde otro número (rechazado).
- [ ] Plan B listo: el sandbox unido en los teléfonos de la demo.
- [ ] Rotar el Auth Token de la subcuenta al terminar el hack.

## Archivos

| Archivo | Qué hace |
|---|---|
| `twilio.mjs` | Firma `X-Twilio-Signature`, envío (texto, media, plantilla), validación de variables |
| `servidor.mjs` | Webhook: acreditación `ALERTIN <código>` (10 min, número invitado, un solo uso, 5 intentos), PAUSA/SEGUIR/OBRA, notas de voz, StatusCallback |
| `enviar.mjs` | Enviar un mensaje o una plantilla desde la terminal |
| `verificar.mjs` | Estado de la subcuenta: tipo, saldo, números, senders, plantillas |
| `crear-plantillas.mjs` | Las 2 plantillas UTILITY de §h (entrega de documento, aprobación con botones) |
| `prueba-local.mjs` | Prueba completa del webhook sin Twilio |

Datos en memoria y ficticios. Nada aquí guarda conversaciones.
