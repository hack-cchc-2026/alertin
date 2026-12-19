# CONTEXTO · firmware de Alertín (19-dic-2026)

Verdad corta para programar el ESP32. Manda sobre `PROTOCOLO.md` v0 y el pinout de `hardware/MATERIALES-Y-PINES.md`.
Cada hecho lleva `[alias:línea «ancla»]` (`ALIAS` en `ctx.py`), que `ctx.py verificar` comprueba. `[I]` = inferencia. Más: `ctx.py buscar "…"`.

## Alcance
- Solo `firmware/` y contexto; `software/` y `hardware/` son de otros, salvo autorización [contrib:14 «Trabaja solo dentro de tu carpeta»].
- Manda el plano sobre el pinout del 15-dic [dec:7 «Manda el plano de conexiones»].

## Pines (ESP32 clásica, nombres D del plano)
- SPI compartido SD y RC522: SCK 18 [plano:14 «ESP32 D18»], MISO 19 [plano:17 «ESP32 D19»], MOSI 23 [plano:20 «ESP32 D23»].
- CS SD 5 [plano:40 «ESP32 D5,MicroSD CS»]; RC522 SDA 4 [plano:41 «ESP32 D4,RFID-RC522 SDA»] y RST 22 [plano:42 «ESP32 D22,RFID-RC522 RST»].
- I2S compartido por mic y DAC: BCLK 26 [plano:32 «ESP32 D26»], WS 25 [plano:35 «ESP32 D25»].
- Mic INMP441 datos 33 [plano:38 «ESP32 D33,INMP441 SD»], L/R a GND [plano:11 «INMP441 L/R»]. DAC UDA1334A DIN 14 [plano:39 «ESP32 D14,UDA1334A DIN»].
- Botón único 27 a GND: `INPUT_PULLUP`, activo en bajo [plano:27 «ESP32 D27»]. LED único 21 con 220 Ω [plano:29 «ESP32 D21»].
- No existen CONSULTA 32, REPORTE 4, LED 16/17 ni PCM5102 del documento anterior [hw:42 «Botones»]. GPIO 5 (CS de la SD) es pin de arranque [I].

## Energía y audio
- Módulo 18650 da 5,0 V a ESP32 VIN, UDA1334A y amplificador [plano:23 «OUT+ (5.0 V)»] [plano:25 «ESP32 5V (o VIN)»]. Hoy ese 5 V está desconectado: solo USB [dec:14 «5 V del módulo»]. Nunca dos fuentes [I].
- Sin divisor de batería: `bateria_mv` no se mide; el servidor lo tolera [mod:59 «bateria_mv || '?'»].
- Salida: UDA1334A canal L a PAM8403 y parlante 8 Ω 5 W, no audífono [plano:45 «Canal izquierdo»] [plano:48 «Parlante ZX 8Ω 5W»].
- Capta solo con el botón apretado [claude:27 «solo capta mientras se aprieta»]. Nunca transmite por radio [claude:31 «El módulo no transmite por radio»].

## Protocolo (v1) y servidor
- Trama binaria con CRC16, igual por USB serie (921.600 baudios) y por WebSocket [proto:3 «921.600 baudios»] [proto:20 «CRC-16/CCITT-FALSE»].
- Audio PCM s16, 16 kHz, mono, hasta 960 bytes (30 ms) por trama, en los dos sentidos [proto:36 «PCM s16 little-endian, 16 kHz, mono»] [proto:51 «2 a 960 bytes»].
- Servidor: `POST /modulo/evento`, puerto 8790 [cfg:44 «8790»]; sin token solo desde loopback o con `DEMO_TOKEN` [srv:77 «export function esLocal»]. Por USB, el puente del PC une ESP32 y servidor.
- Eventos: `hola`, `estado`, `error`, `tarjeta`, `boton`, `audio_fin`, `consulta` [mod:54 «case 'hola'»]. Responde `mensajes[]` (`rol`, `led`, `acuse`) y `voz`.
- `audio_fin` devuelve «Todavía no transcribo audio» [mod:24 «return null»]: el puente transcribe (ElevenLabs) y manda `consulta` con `texto`.
- UID: el servidor ignora mayúsculas y separadores [pas:5 «normalizarUid»]. Por USB, alias de tarjetas reales en el puente, fuera de git.
- Sin turno responde «Pasa tu tarjeta primero.» [mod:90 «Pasa tu tarjeta primero.»]. El turno vence a los 30 min [mod:10 «TURNO_MS»].
- Un solo LED: azul fijo = habilitado, naranjo = parpadeo rápido, parpadeo lento = sin conexión [I].

## Modo wifi (entorno `modulo_wifi`, sin PC ni puente)
- Directo al servidor con `Authorization: Bearer <token del módulo>` [fsrv:33 «Authorization: Bearer»]; fuera del laboratorio solo https con certificado raíz [fsrv:11 «HTTPS fuera del laboratorio»].
- Un módulo rechaza tarjetas no asignadas a él [fsrv:38 «MODULOS_TARJETAS»]. No hay OTA todavía [fsrv:210 «No hay OTA»].
- `lib/enlace_wifi` traduce tramas v1 a JSON; ESTADO va como telemetría. El UID real viaja al servidor, que lo cambia por el ficticio con `MODULOS_TARJETAS=REAL>FICTICIO` [fsrv:40 «UID real y alias»].
- Vigilante: sin respuesta del servidor y en reposo, reinicia a los 60 s (o `plazo_reinicio_s`); tras 5 seguidos, 5 min [I].
- La web cambia volumen y plazo y manda ping, led, sonido o reiniciar en la respuesta a la telemetría [fsrv:110 «Control remoto»].

## Tiempos
- Acuse en menos de 1 s [claude:35 «Acuse en menos de 1 s»]. Botón suelto a primera palabra ≤ 6 s en 18 de 20 [arq:128 «≤ 6 s»].
- El servidor corta a los 5 s con «Lo busco y te llega al WhatsApp.»; CLAUDE.md dice 4 s [mod:94 «5000»].
- Paso que no llega en 8 s: se dispara a mano desde el panel [demo:15 «8 s»]. Voz de 15 palabras o menos [claude:61 «15 palabras o menos»].

## Sin red (MicroSD)
- Frases pregrabadas en la SD: acuse, «Pasa tu tarjeta primero.» y «Lo busco y te llega al WhatsApp.» [dec:10 «frases pregrabadas»].
- Cola: máx. 5 consultas y 10 min, AES; se borra al confirmar entrega, al cambiar de tarjeta y al reiniciar [dec:10 «≤ 5 consultas»].

## Abierto
- Oyente de canal (prueba 3): después del módulo [demo:34 «canal de prevención»]. Entrada de audio sin definir.
- La plataforma web será el único contacto del módulo: configuración, comandos y OTA por ahí, aún sin construir [I].
