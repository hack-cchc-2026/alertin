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
| Qué NO abre | El panel, `/firmware` y `POST /firmware/version` (esos piden `DEMO_TOKEN` o estar en el PC). |
| Errores | Sin token o token malo → `401`. Comparación en tiempo constante. |
| Tarjetas | Cada módulo con token solo acepta las tarjetas asignadas a él: `MODULOS_TARJETAS=RAD-2=04D49C\|04B211,...` (configuración del servidor, no el repo). Sin lista, ninguna. Una tarjeta no asignada se rechaza como una revocada. |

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

Cada 5 s (como `ESTADO`). Máximo 1 por segundo (si no, `429` con `Retry-After`). Cuerpo JSON ≤ 4 KB (si no, `413`).
Todos los campos son opcionales; lo que no está en esta tabla se descarta. Los ejemplos `http://` de este documento son solo para la red local de pruebas.

| Campo | Tipo | Nota |
|---|---|---|
| `version_firmware` | `"MAYOR.MENOR.PARCHE"` | Se compara con la última registrada. |
| `uptime_s` | entero | Si baja, se registra un reinicio. |
| `heap` | entero (bytes) | |
| `wifi_rssi` | entero (dBm, −127…0) | |
| `maquina` | 0…6 o texto | Mismos valores que `ESTADO` (0 arranque, 1 reposo, 2 con tarjeta, 3 captando, 4 esperando respuesta, 5 hablando, 6 error). |
| `bateria_mv` | entero | |
| `seq` | entero | El servidor lo devuelve en `eco_seq`. |
| `rtt_ms` | entero | Ida y vuelta medida por la ESP con la telemetría anterior (ver abajo). |
| `latencias` | objeto ≤ 8 claves `[a-z0-9_]`, valores en ms | Ej.: `tarjeta_cargo_ms`, `boton_acuse_ms`, `wifi_conexion_ms`. `tarjeta_cargo_ms` se muestra contra la meta < 1 s. |
| `contadores` | objeto ≤ 8 claves, enteros | Ej.: `reconexiones_wifi`, `errores_nfc`. Cada subida queda como evento. |
| `errores` | lista ≤ 5 de `{pieza, codigo, detalle}` | `pieza` 1…7 o texto (nfc, mic, dac, wifi, sd, enlace, bateria), igual que `ERROR`. |

Respuesta `200`:

```json
{ "ok": true, "modulo": "RAD-2", "servidor_ms": 1766150000000, "eco_seq": 42, "intervalo_s": 5,
  "umbral_sin_senal_s": 15, "version_registrada": "1.1.0", "estado_version": "atrasado" }
```

`estado_version`: `al_dia`, `atrasado`, `adelantado` (más nueva que la registrada), `no_registrada`, `desconocida`.
Si el módulo estuvo más de 15 s sin mandar nada, la respuesta trae `desconexion_registrada_s`.

**Ida y vuelta:** la ESP toma `millis()` antes del POST y al recibir la respuesta; la diferencia va como `rtt_ms` en la
siguiente telemetría. **En línea** = última señal hace ≤ 15 s (mismo umbral que la plataforma).

```bash
curl -sS -X POST http://<servidor>/modulo/telemetria \
  -H "Authorization: Bearer $TOKEN_MODULO" -H "Content-Type: application/json" \
  -d '{"version_firmware":"1.0.0","uptime_s":312,"heap":187000,"wifi_rssi":-61,"maquina":1,"seq":42,"rtt_ms":88,
       "latencias":{"tarjeta_cargo_ms":420},"contadores":{"reconexiones_wifi":1}}'
```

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

## Versiones (panel)

`POST /firmware/version` con `x-alertin-token: <DEMO_TOKEN>` (o desde el PC de la demo):

```bash
curl -sS -X POST http://<servidor>/firmware/version -H "x-alertin-token: $DEMO_TOKEN" -H "Content-Type: application/json" \
  -d '{"version":"1.1.0","notas":"audio por wifi","fecha":"2026-12-19","hash":"<sha256 del firmware.bin>"}'
```

`201` creada · `400` formato (versión `MAYOR.MENOR.PARCHE`, hash SHA-256 hex de 64, fecha `AAAA-MM-DD`) · `409` ya existe.
Hash: `shasum -a 256 firmware/esp32/.pio/build/esp32dev/firmware.bin`. **No hay OTA ni subida de binarios** en esta versión:
se registra qué versión existe y el panel muestra qué módulo está al día.

## Interfaz `/firmware`

Mismo acceso que `/demo` (en el PC sin token; afuera `/firmware?token=<DEMO_TOKEN>`). El `?token=` solo sirve para abrir la página; las rutas de datos exigen la cabecera `x-alertin-token`. Tarjetas: Versión (registrada vs
reportada por módulo, historial, formulario), Conexión (en línea, RSSI, uptime, desconexiones, última señal, máquina,
memoria, batería), Latencia (tarjeta → cargo, voz a texto, agente, texto a voz, total, con historial y meta), Errores y
eventos, Pruebas (texto a voz con el mismo WAV de la ESP, consulta completa con el micrófono del PC o un WAV de ejemplo,
ping) y el contrato con los curl de este servidor. Las pruebas usan el módulo «PANEL», no los reales.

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

## Variables nuevas (sin valores)

| Variable | Para qué |
|---|---|
| `MODULOS_TOKENS` | `RAD-2=<token>,RAD-4=<token>`. Tokens ≥ 24 caracteres. Es la lista de módulos permitidos. |
| `MODULOS_TARJETAS` | `RAD-2=<uid>\|<uid>,RAD-4=<uid>`. Tarjetas que acepta cada módulo con token. Sin lista, ninguna. |
| `ELEVENLABS_TOPE_DIA` | Tope global diario de llamadas a ElevenLabs (por defecto 400). |
| `MODULO_TTS_MODELO` | Modelo de texto a voz para el módulo. Vacío = `ELEVENLABS_MODEL`. Para bajar latencia, `eleven_flash_v2_5`. |

Usa también `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` y `ELEVENLABS_STT_MODEL`, que ya existían. Sin ellas todo corre
simulado (el panel avisa y el texto a voz devuelve un tono).

## Lo que no hace (todavía)

- OTA y subida de binarios.
- Streaming de audio mientras se habla (hoy se manda al soltar el botón).
- Cambios en el puente o en el firmware: el puente sigue igual; si Vicente quiere que el puente también mande la
  telemetría extendida, basta reenviar el JSON a `/modulo/telemetria` con el token del módulo.
