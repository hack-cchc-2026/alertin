# 5 · Consulta por voz en producción (ElevenLabs y límites de Vercel)

**Para qué:** la consulta por voz del módulo (pasa la tarjeta, aprieta CONSULTA, pregunta, escucha) manda un WAV a `POST /modulo/audio`, que usa ElevenLabs para pasar a texto
y para responder con voz. El código del servidor **ya existe** (`src/firmware/audio.mjs`). El firmware todavía **no manda audio**: eso viene después, y esta tarea deja lista la nube para recibirlo.

**Depende de:** la [tarea 2](02-servidor-del-modulo-en-la-nube.md) (servidor en la nube con Blob).

## Qué necesito de ti

### A. Variables en Vercel

| Variable | Valor | Nota |
|---|---|---|
| `ELEVENLABS_API_KEY` | llave de ElevenLabs | **Vicente la tiene y te la pasa por privado.** Nunca al repo, ni a un PR. |
| `ELEVENLABS_VOICE_ID` | id de la voz | Ya existe en `.env.example`. |
| `ELEVENLABS_STT_MODEL` | `scribe_v2` | Valor por defecto. |
| `MODULO_TTS_MODELO` | vacío o `eleven_flash_v2_5` | Para bajar la latencia de la respuesta. Probar y medir. |
| `ELEVENLABS_TOPE_DIA` | p. ej. `400` | Tope global diario de llamadas. Protege el gasto. |

Sin la llave todo corre **simulado** (el panel lo avisa y la voz es un tono): no se rompe nada.

### B. Que Vercel aguante el audio

- **Tamaño.** Un WAV de 15 s a 16 kHz, 16 bits, mono son ≈ 480 KB (el servidor acepta hasta ≈ 484 KB: `MAX_BYTES_AUDIO`). Vercel limita el cuerpo de una función a unos 4,5 MB, así que **cabe**; por favor confirma que tu plan no lo reduce.
- **Tiempo.** `software/agente/vercel.json` ya tiene `maxDuration: 120`. La meta del producto es acuse en menos de 1 s y respuesta de voz en pocos segundos: confirma que la **latencia con ElevenLabs desde `gru1` (São Paulo)** es razonable. Si se pasa de 4–5 s, el servidor responde «Lo busco y te llega al WhatsApp».
- **Memoria.** Los audios de respuesta se sirven con `GET /modulo/audio/<id>.wav` de un solo uso. En Vercel cada función puede correr en otra instancia: confirma que se guardan en Blob y no solo en memoria. (No conozco este detalle del código de la nube; si ya está resuelto, perfecto.)

### C. Una prueba de punta a punta sin la placa

Con el servidor en la nube y un WAV de prueba:
```bash
curl -sS -X POST "$URL/modulo/audio" -H "Authorization: Bearer $TOKEN_MODULO" -H "Content-Type: audio/wav" --data-binary @prueba.wav
```
Tiene que dar `200`, con texto reconocido y una `audio_url` que se pueda descargar **una sola vez**. Antes hay que pasar una tarjeta (`POST /modulo/evento`); sin turno, el servidor no transcribe (regla de no gastar sin identidad).

## Qué hago yo

- Cuando la nube esté lista, termino el lado de la placa: captar con el botón, mandar el WAV en trozos y reproducir la respuesta. **No lo hago antes**: 15 s son ≈ 480 KB y la placa no tiene PSRAM, así que pasa por la tarjeta MicroSD.
- Mido la latencia total (botón suelto a primera palabra, meta ≤ 6 s en 18 de 20 intentos).

## Seguridad

- La llave de ElevenLabs va **solo** en las variables de Vercel y en `.env.local` de quien la use. Si alguna vez aparece en un commit, se **revoca** en ElevenLabs y se crea otra: borrar el commit no basta (el repo es público).
- Nada de audio del canal de radio: el módulo solo capta mientras se aprieta el botón (regla 8).
