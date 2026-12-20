# Contrato de eventos · agente ↔ app ↔ monitor (v0, 20-dic-2026 01:50)

Dueño: T0 (integrador). Lo implementa T1 en `software/agente/`; lo consume T3 en `software/plataforma/`.
Si cambias un endpoint, un evento o un campo de este documento, **lo anotas aquí antes de mezclar**.

## 1. Por qué existe

El agente corre en Vercel con varias instancias. Hoy el bus de eventos (`bitacora.mjs` → `bus`, EventEmitter) vive **en la
memoria de una instancia**: el SSE `/demo/eventos` solo ve lo que pasó en la misma instancia, y la bitácora en la nube se
escribe por **tandas** (`guardarJsonl` → almacén), así que llega tarde. Resultado: lo que pasa por WhatsApp, voz o radio no
aparece en vivo en la app. Este contrato fija **una sola fuente**: cada evento se escribe en el almacén (Vercel Blob privado)
**en el momento**, y la app y el monitor lo leen de ahí.

## 2. Lo que ya existe y NO se cambia

| Endpoint | Quién lo usa | Qué devuelve |
|---|---|---|
| `GET /firmware/api/activos` | app (organigrama en verde) | `{ activos, aviso, ahora }`: turnos abiertos por tarjeta y último aviso (90 s) |
| `GET /firmware/api/modulos` | app (radios) | módulos con telemetría |
| `/firmware/api/*`, `/modulo/*` | **módulo de Vicente** | contrato congelado (ver `firmware/PROTOCOLO.md`, `FIRMWARE-SERVIDOR.md`) |
| `GET /monitor.json` | monitor, vigía, app | semáforo por pieza: `{ generado, global, veredicto, piezas[] }` |

Autenticación desde la app: cabecera `x-alertin-token` con `ALERTIN_MONITOR_TOKEN` (solo lectura), desde el servidor de la
app (route handler), nunca desde el navegador.

## 3. Nuevo: `GET /eventos?desde=<ISO>&limite=<n>` (lo hace T1)

- Lee del almacén los eventos posteriores a `desde` (por defecto, los últimos 10 min), ordenados por `t`, máx. `limite` (100).
- Respuesta: `{ eventos: Evento[], ahora: ISO }`. La app vuelve a pedir con `desde = ahora` cada 2 s.
- Escritura: un objeto por evento en `eventos/<AAAA-MM-DD>/<t ISO>-<id>.json` (sin tandas), vencimiento `RETENCION_DIAS`.
- Misma sesión de solo lectura que `/firmware/api/activos`.

### Evento

```json
{
  "id": "ev_…",                 // único
  "t": "2026-12-20T12:03:04.512Z",
  "tipo": "tarjeta | consulta | alerta | propuesta | borrador | whatsapp | llamada | anotacion | aviso_idioma",
  "canal": "radio | whatsapp | llamada_entrante | llamada_saliente | panel | terminal",
  "obra": "CCHC",
  "quien": { "persona_id": "P01", "nombre": "Rodrigo", "cargo": "administrador_obra", "modulo": "RAD-2" },
  "titulo": "texto corto para la tarjeta del Resumen (≤ 80 caracteres)",
  "detalle": "opcional, ≤ 280 caracteres, sin montos ni datos personales",
  "fuente": "S01 rev. R03",     // regla 12; null si no aplica
  "estado": "ok | pendiente | error",
  "severidad": "info | aviso | critica",   // solo alertas
  "adjunto": { "tipo": "plano", "url_firmada": "…", "miniatura": "…" },  // opcional, URL firmada de vida corta
  "borrador": { "para": "…", "asunto": "…", "gmail_url": "…" },          // solo tipo=borrador
  "propuesta": { "codigo": "…", "texto": "…", "espera": "sí de un cargo con permiso" }  // solo tipo=propuesta
}
```

Reglas: sin audio (regla 8), sin montos ni datos personales (reglas 5 y 15), `quien` solo si la identidad la fijó el
servidor (tarjeta o número acreditado). Una alerta de canal de radio va **sin** `quien` (no identifica a nadie).

## 4. Qué lee cada pantalla de la app (T3)

| Pantalla | Fuente | Frecuencia |
|---|---|---|
| Resumen · alertas y actividad | `GET /eventos` | cada 2 s |
| Resumen · borradores y propuestas | `GET /eventos` (tipos `borrador`, `propuesta`) | cada 2 s |
| Resumen · franja de salud | `GET /monitor.json` (+ `saldos` del vigía, §5) | cada 30 s |
| Organigrama · verde al pasar tarjeta | `GET /firmware/api/activos` | cada 2 s |
| Organigrama · radio de cada persona | `GET /firmware/api/modulos` | al abrir |
| Conectores · vivos de verdad | `GET /monitor.json` | cada 30 s |

## 5. Vigía de proveedores (T0)

`software/vigia/` mide saldos y límites (Twilio, ElevenLabs, OpenRouter, Vercel, Supabase, Blob, Gmail) desde el PC de la demo.
Si T1 lo importa en `/monitor.json`, cada pieza gana un campo opcional `saldo: { valor, unidad, umbral, color }`.
La app lo muestra si viene y lo ignora si no.

## 6. Cambios

| Fecha | Quién | Cambio |
|---|---|---|
| 20-dic 01:50 | T0 | v0 |
| 20-dic 02:15 | T1 | Implementado en el servidor (PR #89): `GET /eventos` con `x-alertin-token` (token del monitor), un evento por objeto en `eventos/<AAAA-MM-DD>/`, retención 7 días. Nuevo: evento `tarjeta` al validar una tarjeta en el módulo. `GET /monitor.json` también con `x-alertin-token` (sin sondas en vivo). Tipos con C4/C5 (asistencia, costos) van sin contenido: `detalle` = «[dato reservado: solo por WhatsApp]»; un texto con montos se reemplaza entero |
