# Firmware ↔ servidor: contrato del módulo directo por wifi

Versión 19-dic-2026. Para Vicente (firmware). Código: `software/agente/servidor/src/firmware/`. Pruebas:
`software/agente/servidor/test/firmware.test.mjs`. Interfaz: `/firmware` en el mismo servidor que `/demo`.

Hoy el módulo habla con el PC por USB con el protocolo binario de [`firmware/PROTOCOLO.md`](../../firmware/PROTOCOLO.md)
v1 y el puente (`firmware/puente/`) lo traduce a `POST /modulo/evento`. **Eso sigue igual.** Este documento agrega el
camino directo: la ESP habla con el servidor por wifi y HTTP, con su propio token. Los dos caminos terminan en el mismo
registro: lo que manda el puente (HOLA, ESTADO, ERROR) también aparece en `/firmware`.

## Transporte: HTTPS fuera del laboratorio

**Fuera del laboratorio el módulo habla solo por HTTPS con el servidor en la nube** (el token viaja en una cabecera y sin
TLS cualquiera en la red lo lee). Los ejemplos con `http://<ip-del-pc>:8790` son **solo para la red local de pruebas**,
con un token de prueba que se cambia antes de salir del laboratorio. En la ESP32, `WiFiClientSecure` con el certificado
raíz del dominio (no `setInsecure()`).

## Por qué una ruta nueva y no solo `estado` de `/modulo/evento`

- `ESTADO` (0x04) del protocolo trae 4 campos fijos (máquina, heap, uptime, RSSI) cada 5 s. Para probar versiones hacen
  falta más: versión, latencias que mide la ESP, contadores de reconexión y errores, ida y vuelta. Meterlos en la trama
  binaria cambia el protocolo v1; por wifi es JSON y se puede crecer sin romper el puente.
- `/modulo/evento` era solo para el PC de la demo (loopback o `DEMO_TOKEN`, que es la llave del panel). La ESP no debe
  llevar la llave del panel: lleva una propia, que solo sirve para hablar como **ese** módulo.
- Por eso: `POST /modulo/telemetria` (nuevo) y `/modulo/evento` acepta además el token del módulo, con el mismo cuerpo
  que manda el puente.

## Autenticación

| Qué | Cómo |
|---|---|
| Token | Uno por módulo, ≥ 24 caracteres (`openssl rand -hex 24`). |
| Dónde va | Cabecera `Authorization: Bearer <token>`. **Nunca en la URL** (`?token=` se rechaza con 401). |
| Lista de módulos permitidos | Variable `MODULOS_TOKENS=RAD-2=<token>,RAD-4=<token>` en el servidor (`.env.local` o Vercel). Un módulo que no está, no entra. |
| Quién habla | El módulo del token. Si el cuerpo dice otro `modulo`, se ignora (regla 3: lo fija el servidor). |
| Qué NO abre | El panel ni `/firmware` (piden `DEMO_TOKEN` o estar en el PC). |
| Errores | Sin token o token malo → `401`. Comparación en tiempo constante. |
| Tarjetas | Cada módulo con token solo acepta las tarjetas asignadas a él: `MODULOS_TARJETAS=RAD-2=04D49C\|04B211,...` (configuración del servidor, no el repo). Sin lista, ninguna. Una tarjeta no asignada se rechaza como una revocada. |

### Tarjetas físicas: UID real y alias

Las personas de la demo tienen UID ficticios de 3 bytes (`04D49C`); una tarjeta MIFARE real manda 4, 7 o 10. Por USB lo resolvía el archivo
de alias del puente. Por wifi directo lo resuelve el servidor con la misma variable: `MODULOS_TARJETAS=RAD-2=<uid real>><uid ficticio>|…`
(inventado: `RAD-2=A1B2C3D4>04D49C|0A0B0C0D>04B211`). El UID real se cambia por el ficticio **antes** de resolver la persona, así no queda
en la bitácora ni en el almacén. Al presentar la tarjeta solo vale el real: el ficticio es público y no abre turno. La consulta de voz
revisa el turno con el UID ya resuelto. Los UID reales viven solo en `.env.local` o en Vercel, nunca en el repo.

### La tarjeta prueba posesión, no persona

El UID lo declara el módulo y una tarjeta MIFARE común se copia. Mitigación de hoy: tarjetas asignadas por módulo,
máximo 3 tarjetas distintas por minuto por módulo, y el respaldo por WhatsApp **nunca** escribe a un teléfono cuya
tarjeta no esté asignada a ese módulo. **Roadmap para obra real:** tarjetas con autenticación criptográfica (por
ejemplo NTAG 424 DNA con mensaje SUN, o DESFire EV3) cuyo código lo verifica el servidor, no el módulo; y el token del
módulo guardado en la flash cifrada de la ESP32.

En la ESP el token va en un archivo de secretos fuera de git (por ejemplo `include/secretos.h` en `.gitignore`), nunca en
`main.cpp` ni en el repo.

## Endpoints del módulo

Base: la URL del servidor (`http://<ip-del-pc>:8790` en la red de la demo, o la URL del despliegue).

### `POST /modulo/telemetria`

Cada `intervalo_s` segundos (5 por defecto; el panel puede pedir 1 o 2 desde «Frecuencia» y la ESP lo lee de la respuesta). Máximo 1 por segundo (si no, `429` con `Retry-After`). Cuerpo JSON ≤ 4 KB (si no, `413`).
Todos los campos son opcionales; lo que no está en esta tabla se descarta. Los ejemplos `http://` de este documento son solo para la red local de pruebas.

| Campo | Tipo | Nota |
|---|---|---|
| `version_firmware` | `"MAYOR.MENOR.PARCHE"` | **Se registra sola** la primera vez que un módulo la reporta y se compara con la más nueva vista. |
| `uptime_s` | entero | Si baja, se registra un reinicio. |
| `heap` | entero (bytes) | |
| `wifi_rssi` | entero (dBm, −127…0) | |
| `maquina` | 0…6 o texto | Mismos valores que `ESTADO` (0 arranque, 1 reposo, 2 con tarjeta, 3 captando, 4 esperando respuesta, 5 hablando, 6 error). |
| `bateria_mv` | entero | |
| `seq` | entero | El servidor lo devuelve en `eco_seq`. |
| `rtt_ms` | entero | Ida y vuelta medida por la ESP con la telemetría anterior (ver abajo). |
| `latencias` | objeto ≤ 8 claves `[a-z0-9_]`, valores en ms | Ej.: `tarjeta_cargo_ms`, `boton_acuse_ms`, `wifi_conexion_ms`. `tarjeta_cargo_ms` se muestra contra la meta < 1 s. |
| `contadores` | objeto ≤ 8 claves, enteros | Ej.: `reconexiones_wifi`, `errores_nfc`. Cada subida queda como evento. |
| `mic_nivel` | entero 0…100 | Nivel del micrófono en % de escala completa (por ejemplo, el pico o el RMS de los últimos 100 ms). Gráfico «Micrófono». |
| `boton` | `0`/`1`, `true`/`false`, `"on"`/`"off"` | Botón CONSULTA apretado o no. Gráfico escalón «Botón». |
| `led` | 0…4 o texto | Patrón del LED, mismos valores que la trama LED: 0 `apagado`, 1 `fijo`, 2 `parpadeo_lento`, 3 `parpadeo_rapido`, 4 `doble_destello`. Gráfico escalón «LED». |
| `led_color` | texto ≤ 12 | Opcional, por ejemplo `azul`, `naranjo`. |
| `errores` | lista ≤ 5 de `{pieza, codigo, detalle}` | `pieza` 1…7 o texto (nfc, mic, dac, wifi, sd, enlace, bateria), igual que `ERROR`. |

Respuesta `200`:

```json
{ "ok": true, "modulo": "RAD-2", "servidor_ms": 1766150000000, "eco_seq": 42, "intervalo_s": 5,
  "umbral_sin_senal_s": 15, "version_registrada": "1.1.0", "estado_version": "atrasado" }
```

`estado_version`: `al_dia`, `atrasado`, `adelantado` (más nueva que la registrada), `no_registrada`, `desconocida`.
Un campo que no llega queda **sin dato** en el panel (nunca se rellena ni se inventa). `mic_nivel`, `boton` y `led` son
opcionales: si el firmware no los manda todavía, sus tarjetas dicen «sin dato».

Si el módulo estuvo más de 15 s sin mandar nada, la respuesta trae `desconexion_registrada_s`.

**Ida y vuelta:** la ESP toma `millis()` antes del POST y al recibir la respuesta; la diferencia va como `rtt_ms` en la
siguiente telemetría. **En línea** = última señal hace ≤ 15 s (mismo umbral que la plataforma).

```bash
curl -sS -X POST http://<servidor>/modulo/telemetria \
  -H "Authorization: Bearer $TOKEN_MODULO" -H "Content-Type: application/json" \
  -d '{"version_firmware":"1.0.0","uptime_s":312,"heap":187000,"wifi_rssi":-61,"maquina":1,"seq":42,"rtt_ms":88,
       "mic_nivel":12,"boton":0,"led":"fijo","led_color":"azul",
       "latencias":{"tarjeta_cargo_ms":420},"contadores":{"reconexiones_wifi":1}}'
```

#### Control remoto: configuración y órdenes (en la misma respuesta)

El panel `/firmware` (sección Control) puede cambiar parámetros y mandar órdenes puntuales. **No hay canal nuevo ni puerto abierto en la placa:**
todo viaja en la respuesta a la telemetría, que el módulo ya pide cada `intervalo_s`. Código: `software/agente/servidor/src/firmware/control.mjs`.

| Dirección | Campo | Qué es |
|---|---|---|
| módulo → servidor | `config_version` | versión de la configuración que tiene guardada (entero ≥ 0) |
| módulo → servidor | `resultados[]` | hasta 4 `{id, ok, motivo?}` de órdenes ya cumplidas (`motivo` ASCII ≤ 24) |
| servidor → módulo | `config` | `{version, volumen_pct, plazo_reinicio_s}`; solo si `config_version` difiere de la última |
| servidor → módulo | `comandos[]` | hasta 3 `{id, tipo, param?}` pendientes |

- **Configuración (con rangos, el módulo los vuelve a validar y es todo o nada):** `volumen_pct` 0 a 60 (el parlante es de 5 W y va pegado al cuerpo),
  `plazo_reinicio_s` 30 a 600. Cada cambio sube `version`. El módulo la guarda en su memoria no volátil y la confirma con `config_version`; el panel
  la muestra «pendiente» hasta entonces.
- **Órdenes (lista cerrada):** `ping` (adelanta la telemetría), `led` (`apagado|fijo|parpadeo_lento|parpadeo_rapido|doble_destello`), `sonido`
  (`escuche|error|aceptada|rechazada`) y `reiniciar` (solo en reposo; si no, `ok:false, motivo:"ocupado"`). Nada transmite por radio ni mete audio
  al canal (reglas 8 y 9), ni cambia la obra.
- **Se entregan una vez** y vencen a los 30 s: si la respuesta se pierde queda `sin_resultado`. Así un `reiniciar` viejo no se ejecuta después. La
  placa además recuerda los últimos 8 ids y no repite uno.
- Topes por módulo: 6 órdenes por minuto, 4 sin terminar. Todo pedido y su resultado quedan en los `eventos` del módulo.
- Panel: `POST /firmware/api/config` `{modulo, volumen_pct?, plazo_reinicio_s?}` y `POST /firmware/api/comando` `{modulo, tipo, param?}`, con el mismo acceso
  que el resto de `/firmware` (loopback o `DEMO_TOKEN`). **El token del módulo no sirve ahí.** `GET /firmware/api/estado` trae el esquema (`control`)
  y, por módulo, `control.config`, `control.aplicada_version` y `control.comandos`.
- Pendiente de decidir: permisos por cargo para quien puede configurar (hoy basta el acceso al panel), cambio remoto de credenciales wifi.

### `POST /modulo/evento`

El mismo contrato que usa el puente hoy (`hola`, `tarjeta`, `boton`, `estado`, `error`, `consulta`), con el token del
módulo. Topes por módulo: 120 eventos, 10 consultas y 3 tarjetas distintas por minuto (`429` con `Retry-After`). La respuesta trae los `mensajes` (rol, led, acuse) que el puente traduce a tramas.

```bash
curl -sS -X POST http://<servidor>/modulo/evento -H "Authorization: Bearer $TOKEN_MODULO" \
  -H "Content-Type: application/json" -d '{"tipo":"tarjeta","uid":"04D49C"}'
# → {"mensajes":[{"tipo":"rol","cargo":"Maestro","nombre":"Rosa Díaz","permitido":true},{"tipo":"led",...}],...}
```

El turno de la tarjeta dura 30 min sin uso (como en el protocolo) y queda guardado en el almacén para que el audio lo
encuentre aunque caiga en otra instancia de la nube. Se guarda solo el UID y las horas; el cargo se vuelve a resolver.

### `POST /modulo/audio`

La consulta por voz completa: audio del botón → ElevenLabs Scribe → la **misma** pasarela y agente que el resto (cargo
fijado por la tarjeta) → ElevenLabs texto a voz en PCM 16 kHz → WAV que la ESP reproduce sin decodificar MP3.

| | |
|---|---|
| Formato de entrada | `Content-Type: audio/wav` (PCM 16-bit, mono, 16 kHz) o PCM crudo `audio/L16;rate=16000` / `application/octet-stream` (s16 little-endian, el mismo de `PROTOCOLO.md`). Otro formato → `415`. |
| Duración | 0,25 s a 15 s (el tope de captura del módulo). Más de 15 s → `413`. Menos de 0,25 s → `400`. |
| Tamaño | ≤ 15 s × 32 000 B/s + cabecera ≈ 484 KB (`413` si pasa). |
| Turno | Exige tarjeta vigente. Sin turno → `403` `{"error":"sin_turno","texto_respuesta":"Pasa tu tarjeta primero.","audio_url":…}` **sin llamar a Scribe**. |
| Frecuencia | 1 consulta cada 1,5 s y 40 cada 10 min por módulo (`429` con `Retry-After`). |
| Qué se guarda | Texto oído, texto respondido y tiempos. **El audio de entrada no se guarda** (se transcribe en memoria y se suelta). |

Respuesta `200` (JSON, por defecto):

```json
{ "texto_oido": "mándame el plano de la losa 8", "texto_respuesta": "Rosa, te mandé la lámina E-08 rev. C al WhatsApp.",
  "decision": "permitido", "audio_url": "http://<servidor>/modulo/audio/3f9c…e1.wav", "audio_vence": "2026-12-19T22:41:10.000Z",
  "formato": "wav_pcm_s16le_16000_mono", "ms_audio": 2100, "ms_stt": 620, "ms_agente": 340, "ms_tts": 480, "ms_total": 1470,
  "respaldo": false }
```

Con `Accept: audio/wav` la respuesta **es** el WAV y el resto viaja en cabeceras: `X-Alertin-Texto-Oido`,
`X-Alertin-Texto-Respuesta` (codificados como URI), `X-Alertin-Ms-Stt`, `-Ms-Agente`, `-Ms-Tts`, `-Ms-Total`,
`X-Alertin-Respaldo` (0/1). Así la ESP se ahorra la segunda petición, y el servidor no guarda ninguna copia del audio.

**Nunca silencio.** Si el texto a voz falla o pasa de 6 s: la respuesta del agente sale por WhatsApp a la persona de la
tarjeta, el módulo recibe «Lo busco y te llega al WhatsApp.» (audio cacheado) y `respaldo: true`. Si ni eso hay
(`audio_url: null`, `frase_sd: "lo_busco"`), la ESP reproduce su frase grabada. El agente tiene su propio corte a 5 s
con la misma frase. Si Scribe no reconoce voz: «No te escuché bien. Repite corto.».

**Tope diario de ElevenLabs.** Toda la cuenta (módulo, panel, notas de voz de WhatsApp y voz de las llamadas) tiene un
tope global por día, `ELEVENLABS_TOPE_DIA` (400 por defecto), guardado en el almacén. `/firmware` avisa al 80 %. Al
pasarlo no se llama a ElevenLabs: voz a texto responde «No te escuché bien», la voz usa la frase cacheada y las
llamadas usan la voz de Twilio.

```bash
# JSON con audio_url
curl -sS -X POST http://<servidor>/modulo/audio -H "Authorization: Bearer $TOKEN_MODULO" \
  -H "Content-Type: audio/wav" --data-binary @consulta.wav
# WAV directo
curl -sS -X POST http://<servidor>/modulo/audio -H "Authorization: Bearer $TOKEN_MODULO" \
  -H "Content-Type: audio/wav" -H "Accept: audio/wav" --data-binary @consulta.wav -D - -o respuesta.wav
```

### `GET /modulo/audio/<id>.wav` y `.pcm`

El audio de la respuesta. **Un solo uso** (se borra al entregarlo) y vence en 2 min. Solo lo baja el módulo que hizo la
consulta. `.wav` = 44 bytes de cabecera + PCM; `.pcm` = PCM crudo para escribir directo al DAC/I2S.

### `GET /modulo/ping?eco=<n>`

`{"ok":true,"modulo":"RAD-2","servidor_ms":…,"eco":"7"}`. Para medir ida y vuelta sin escribir nada.

## Versiones (automáticas)

No hay registro manual. Cada vez que un módulo reporta (HOLA del puente o `version_firmware` en la telemetría) una
versión que no está en el historial, se agrega con la fecha y el módulo que la trajo. El panel muestra la versión de cada
módulo contra la más nueva vista: al día, atrasado, adelantado o sin versión. Los datos simulados desde el panel no
registran versiones.

## Sin red: frases y consultas diferidas

- `GET /modulo/frases` y `GET /modulo/frases/<id>`: frases pregrabadas (`en_cola`, `sin_tarjeta`, `lo_busco`) que la placa guarda en la MicroSD.
- Si la consulta no llegó al servidor, la placa la guarda cifrada (AES-128-GCM, clave solo en RAM; máx. 5 y 10 min) y la manda al volver la red a
  `POST /modulo/audio/diferida` con `X-Alertin-Id` (32 hex), `X-Alertin-Tarjeta` y `X-Alertin-Edad` (s).
- El servidor valida que la tarjeta sea del módulo (`403`) y la edad (`410` sobre 600 s), no repite un id ya hecho y responde por WhatsApp, no por voz.

## Actualización remota (OTA)

Estado: probada con pruebas nativas y del servidor; **sin probar en la placa real**. Código: `lib/ota` (placa) y `src/firmware/ota.mjs`.

1. `firmware/herramientas/firmar_ota.py generar-clave` deja la clave privada en `~/.alertin-ota/`, fuera del repo. La pública va en
   `OTA_CLAVE_PUBLICA`, en `firmware/.env.local` y en el servidor. Sin ella no se acepta ninguna actualización.
2. `firmar_ota.py firmar --bin firmware.bin --version 0.1.1` escribe el manifiesto `{placa, version, tam, sha256, firma}` (ECDSA P-256).
3. `POST /firmware/api/ota/subir`: cuerpo = el `.bin`; manifiesto en base64 en `X-Alertin-Manifiesto`. Solo entra con firma válida.
4. `POST /firmware/api/ota/desplegar` `{modulo, version, confirmo: true}`: una persona lo aprueba. `/cancelar` lo detiene y `GET /firmware/api/ota` lista.
5. La orden `ota` viaja en la respuesta a la telemetría y la placa baja `GET /modulo/ota/<version>` con su token: solo la versión aprobada para ella.

La placa verifica la firma antes de descargar y el SHA-256 antes de cambiar de partición, y no acepta versiones iguales o menores. La imagen nueva
se confirma con wifi y una respuesta `200`; si no lo logra en 120 s, vuelve sola a la anterior e informa `revertida`.

## Interfaz `/firmware`

Mismo acceso que `/demo` (en el PC sin token; afuera `/firmware?token=<DEMO_TOKEN>`). El `?token=` solo sirve para abrir
la página; las rutas de datos exigen la cabecera `x-alertin-token`. Mismo lenguaje visual que el monitor de robot que el
equipo hizo antes (vidrio, barra lateral, sensores en tiempo real), con el acento naranjo de Alertín:

- **Firmware:** versión grande del módulo elegido con su estado, datos (conexión, última señal, encendido, wifi, memoria,
  estado de la máquina, desconexiones, protocolo, batería) y la línea de tiempo de versiones vistas.
- **Sensores:** una tarjeta por serie con valor, unidad, gráfico con área, barra mín–máx; clic para ampliar con eje de
  tiempo y promedio. Series: tarjeta → cargo, voz a texto, agente, texto a voz, total, ida y vuelta, señal wifi, memoria
  libre, micrófono, botón y LED. Cabecera con Hz reales y lecturas, «Frecuencia» (le pide al módulo 1, 2 o 5 s) y
  «Pausar». En local, «Simular módulo» alimenta un módulo `SIM-1` con datos rotulados como simulados.
- **Voz:** últimas 10 consultas lado a lado: lo que el WAV se volvió en texto (voz a texto) y la respuesta (texto a voz),
  con ▶ para escuchar en la app el WAV de entrada y el de respuesta, más los tiempos.
  - El **WAV de entrada solo se retiene en modo laboratorio** (`FIRMWARE_AUDIO_LAB=1`, apagado por defecto y nunca en
    la nube): en memoria, máximo 10 y 15 minutos, con el rótulo «audio de prueba, se borra en 15 min». Con la variable
    apagada no se guarda (regla del repo).
  - El WAV de respuesta (voz sintética) se retiene igual, solo en memoria y 15 minutos.
- **Probar:** consulta por voz con el micrófono del PC o un WAV de ejemplo, texto a voz y ping. Como el módulo «PANEL».
- **Eventos** y **Contrato** (los curl de este servidor).

## Monitor de solo lectura en la plataforma

Para que la plataforma (app.alertin.cl) muestre el monitor **de cada dispositivo** sin entregar la llave del panel.
`DEMO_TOKEN` escribe (escenas, frecuencia, texto a voz, simular): no se usa en la plataforma.

| Qué | Cómo |
|---|---|
| Token | `MONITOR_TOKEN` en el servidor del agente: ≥ 32 caracteres (`openssl rand -hex 24`), distinto de `DEMO_TOKEN`. Vacío o corto = no hay monitor (fail-closed). Comparación en tiempo constante. |
| Dónde va | Cabecera `x-alertin-token`. `?token=` solo para **abrir** `/firmware` y `/firmware/esquema`: la página lo guarda en `sessionStorage`, lo saca de la URL y después lo manda en la cabecera. |
| Qué abre (solo `GET`) | `/firmware`, `/firmware/`, `/firmware/api/estado`, `/firmware/api/ping`, `/firmware/api/modulos`, `/firmware/esquema*`, `/firmware/api/audio/<id>.wav` (el ▶ del panel Voz). |
| Qué no abre (`403`) | Todo lo demás: `POST /firmware/api/*` (frecuencia, tts), `/modulo/*` (también «Simular módulo»), `/demo/*` (control remoto y escenas), `/estado`, el panel, alertas y memoria. |
| Estado | Con el token del monitor, `/firmware/api/estado` no trae la cuota de la cuenta, la lista de módulos permitidos ni la URL base; con `?modulo=RAD-2` trae solo ese dispositivo. |

### Vista de monitor

`GET /firmware?vista=monitor&modulo=RAD-2` (con el token del monitor la vista es de monitor aunque no venga `vista`):

- Un dispositivo: `modulo` (validado `^[A-Z0-9][A-Z0-9-]{0,19}$`) queda fijo y el título es «Monitor · RAD-2» con un punto de
  estado (en línea, sin señal o simulado) y la última señal.
- Sin barra lateral: Firmware, Sensores, Voz y Eventos pasan a pestañas compactas arriba. Voz y Eventos quedan lado a lado.
- Fuera: Control remoto, Probar, Contrato, «Simular módulo», «Frecuencia», el selector de módulos, la cuota de ElevenLabs y
  el enlace al esquema. «Pausar» queda (solo pausa el dibujo en el navegador).
- `?tema=claro|oscuro` opcional, para calzar con la plataforma.
- Pensada para un iframe de ~1200 × 800.

**Incrustación.** Con vista de monitor, `/firmware` y `/firmware/esquema` mandan
`Content-Security-Policy: … frame-ancestors https://app.alertin.cl http://localhost:3420 http://localhost:3430` y no mandan
`X-Frame-Options`. La vista normal sigue con `frame-ancestors 'none'`. La plataforma, por su lado, tiene que permitir el
servidor del agente en su `frame-src` (su `vercel.json` hoy manda `X-Frame-Options: DENY` para sí misma, que no afecta a
lo que ella incrusta, pero su CSP sí).

```html
<iframe src="https://<servidor-del-agente>/firmware?vista=monitor&modulo=RAD-2&token=<MONITOR_TOKEN>"
        width="1200" height="800" style="border:0" title="Monitor del módulo RAD-2"></iframe>
```

### Lista de dispositivos

`GET /firmware/api/modulos` (token del monitor o del panel, en cabecera):

```json
{ "modulos": [ { "modulo": "RAD-2", "en_linea": true, "ultima_senal": "2026-12-19T21:16:45.711Z", "version_firmware": "1.2.0",
  "estado_version": "al_dia", "wifi_rssi": -58, "maquina": "reposo" } ] }
```

Sin `PANEL` (no es un dispositivo). Un módulo simulado trae además `"simulado": true`. **En línea** = última señal hace ≤ 15 s.

**Límite conocido.** El token del monitor viaja en el `src` del iframe: cualquiera con sesión en la plataforma que mire el
HTML lo ve. Solo lee el estado de los módulos (sin cuota, sin escribir), pero si eso no alcanza, la plataforma debe pedir
los datos desde su servidor (proxy) y no exponer el token. Rotarlo = cambiar la variable y volver a desplegar.

## Referencia para la ESP (Arduino, ESP32)

Sin decodificar MP3: la respuesta es PCM 16 kHz mono, lista para I2S. Esquema mínimo (HTTPClient del core de Arduino):

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include "secretos.h"   // SERVIDOR, TOKEN_MODULO (fuera de git)
// Fuera del laboratorio SERVIDOR = "https://…" y HTTPClient con WiFiClientSecure + certificado raíz (nunca http).

// Telemetría cada 5 s. rtt de la petición anterior.
static uint32_t rtt_ms = 0, seq = 0;
void enviarTelemetria(uint8_t maquina) {
  HTTPClient http;
  http.begin(String(SERVIDOR) + "/modulo/telemetria");
  http.addHeader("Authorization", String("Bearer ") + TOKEN_MODULO);
  http.addHeader("Content-Type", "application/json");
  char cuerpo[256];
  snprintf(cuerpo, sizeof cuerpo,
    "{\"version_firmware\":\"%s\",\"uptime_s\":%lu,\"heap\":%u,\"wifi_rssi\":%d,\"maquina\":%u,\"seq\":%lu,\"rtt_ms\":%lu}",
    VERSION_FIRMWARE, millis() / 1000, ESP.getFreeHeap(), WiFi.RSSI(), maquina, ++seq, rtt_ms);
  uint32_t t0 = millis();
  int codigo = http.POST((uint8_t*)cuerpo, strlen(cuerpo));
  rtt_ms = millis() - t0;
  http.end();               // 401 = token malo; 429 = demasiado seguido
}

// Consulta: pcm = captura del botón (s16le, 16 kHz, mono, ≤ 15 s). Se manda como audio/L16 (sin armar cabecera WAV)
// y se pide el WAV directo para no hacer una segunda petición.
bool consultar(const int16_t* pcm, size_t muestras) {
  HTTPClient http;
  http.setTimeout(20000);
  http.begin(String(SERVIDOR) + "/modulo/audio");
  http.addHeader("Authorization", String("Bearer ") + TOKEN_MODULO);
  http.addHeader("Content-Type", "audio/L16;rate=16000;channels=1");
  http.addHeader("Accept", "audio/wav");
  const char* cabeceras[] = {"X-Alertin-Respaldo", "X-Alertin-Ms-Total"};
  http.collectHeaders(cabeceras, 2);
  int codigo = http.POST((uint8_t*)pcm, muestras * 2);
  if (codigo != 200) { http.end(); reproducirFraseSD(codigo == 403 ? "pasa_tarjeta" : "lo_busco"); return false; }
  WiFiClient* s = http.getStreamPtr();
  uint8_t cab[44];
  s->readBytes(cab, 44);                       // cabecera WAV (PCM 16 kHz mono 16-bit)
  uint8_t buf[1024];
  int quedan = http.getSize() - 44;
  while (http.connected() && quedan > 0) {     // a I2S a medida que llega
    int n = s->readBytes(buf, min((int)sizeof buf, quedan));
    if (n <= 0) break;
    size_t escritos; i2s_write(I2S_NUM_0, buf, n, &escritos, portMAX_DELAY);
    quedan -= n;
  }
  http.end();
  return true;
}
```

15 s de PCM son 480 KB: en la ESP32 clásica sin PSRAM no caben en RAM de una vez. Opciones: capturar a la SD y mandar
el archivo en trozos con `http.sendRequest("POST", &archivo, tamaño)`, o bajar el tope de captura en la prueba. Decide
Vicente; el servidor acepta las dos formas (WAV o PCM crudo).

## Avisos al módulo (demo 4, 20-dic)

El servidor no le habla al módulo por su cuenta: el módulo **retira** sus avisos. Hoy el único aviso es el de la demo 4
(«Alertín, avísale a Jean, el capataz de moldaje, que…»: creole haitiano; respaldo «al supervisor coreano»): el texto en el idioma de quien lleva el módulo y su audio.

| Cómo | Cuándo | Respuesta |
|---|---|---|
| `GET /modulo/avisos` con `Authorization: Bearer $TOKEN_MODULO` | cada 1 s mientras haya turno de tarjeta (tope 150/min) | `{ modulo, avisos: [{ id, de, para, idioma, texto, texto_es, audio_url }] }` |
| Campo `avisos` en la respuesta de `POST /modulo/telemetria` | en cada telemetría (sin pedir nada extra) | lo mismo · **usa uno solo de los dos canales**: el aviso sale por el primero que lo retire |
| Puente del PC: `GET /modulo/avisos?audio=b64` con `x-alertin-token: $DEMO_TOKEN` y `x-alertin-modulo: RAD-4` | cada 1 s | igual, pero con `audio_wav_b64` (WAV PCM 16 kHz mono) en vez de `audio_url` |

- Cada aviso se entrega **una sola vez** y vence a los 2 min. `audio_url` es `/modulo/audio/<id>.wav` (un solo uso, solo
  para el módulo del token): se reproduce igual que la respuesta de una consulta.
- Si no hay audio (cuota de ElevenLabs o voz caída), `audio_url` viene `null`: el módulo muestra el aviso con LED y el
  texto sigue en el monitor y en el control remoto.
- `GET /firmware/api/activos` (token del monitor o del panel): quién tiene turno de tarjeta abierto y quién recibió el
  último aviso; lo usa el organigrama de la plataforma para encender a la persona en verde. Sin teléfonos ni UID.

## Variables nuevas (sin valores)

| Variable | Para qué |
|---|---|
| `MODULOS_TOKENS` | `RAD-2=<token>,RAD-4=<token>`. Tokens ≥ 24 caracteres. Es la lista de módulos permitidos. |
| `MODULOS_TARJETAS` | `RAD-2=<uid>\|<uid>,RAD-4=<uid>`. Tarjetas que acepta cada módulo con token. Sin lista, ninguna. |
| `ELEVENLABS_TOPE_DIA` | Tope global diario de llamadas a ElevenLabs (por defecto 400). |
| `FIRMWARE_AUDIO_LAB` | `1` = el panel «Voz» retiene el WAV de entrada (memoria, 10 máx., 15 min). Apagado por defecto; se ignora en la nube. |
| `MONITOR_TOKEN` | Monitor de solo lectura para la plataforma (≥ 32 caracteres, distinto de `DEMO_TOKEN`). Ver «Monitor de solo lectura en la plataforma». |
| `MODULO_TTS_MODELO` | Modelo de texto a voz para el módulo. Vacío = `ELEVENLABS_MODEL`. Para bajar latencia, `eleven_flash_v2_5`. |

Usa también `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` y `ELEVENLABS_STT_MODEL`, que ya existían. Sin ellas todo corre
simulado (el panel avisa y el texto a voz devuelve un tono).

## Lo que no hace (todavía)

- Probar el OTA en la placa real y subir versiones desde la página `/firmware` (hoy, por la API).
- Streaming de audio mientras se habla (hoy se manda al soltar el botón).
- Cambios en el puente o en el firmware: el puente sigue igual; si Vicente quiere que el puente también mande la
  telemetría extendida, basta reenviar el JSON a `/modulo/telemetria` con el token del módulo.
