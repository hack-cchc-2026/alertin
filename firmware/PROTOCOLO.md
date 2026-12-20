# Protocolo módulo ↔ PC (v1, 19-dic)

Reemplaza a v0 (líneas JSON y bloques `0xA1/0xA2`). Una sola trama binaria, con CRC, igual por **USB serie** (921.600 baudios,
8N1) y por **WebSocket** (un mensaje binario = una trama). Código de referencia: `firmware/puente/protocolo.py` (Python) y
`firmware/esp32/lib/protocolo/` (C++). Los dos pasan los mismos vectores de [`vectores-protocolo.txt`](vectores-protocolo.txt).

El servidor de la obra no ve este protocolo. El puente del PC traduce las tramas a los eventos de `POST /modulo/evento`
(`software/agente/servidor/src/modulo.mjs`) y las respuestas del servidor a tramas.

## Trama

```
0      1      2      3 4        5 … 5+LEN-1     5+LEN 6+LEN
SYNC   TIPO   SEQ    LEN (u16   PAYLOAD         CRC16 (u16
0xA5                  little-    (LEN bytes)     little-endian)
                      endian)
```

- `LEN` ≤ 1024. `SEQ` sube de a uno por emisor y da la vuelta en 255; sirve para detectar tramas perdidas, no se reintenta.
- `CRC16` = CRC-16/CCITT-FALSE (polinomio 0x1021, valor inicial 0xFFFF, sin reflejar) sobre `TIPO SEQ LEN PAYLOAD`.
  Comprobación: `crc16("123456789") = 0x29B1`. En Python: `binascii.crc_hqx(datos, 0xFFFF)`.
- **Resincronización:** el receptor acepta basura entre tramas (por ejemplo el texto de arranque de la ROM del ESP32). Si el CRC o el
  largo no cuadran, descarta el `SYNC` y busca el siguiente `0xA5` dentro de lo ya recibido, sin perder una trama válida que venga detrás.
- El firmware **no imprime texto** por el puerto del protocolo. Los diagnósticos van en tramas `ERROR`.
- Enteros multibyte en little-endian. Textos en ASCII/UTF-8 sin terminador.

## Módulo → PC (`TIPO` 0x01 a 0x0F)

| Tipo | Nombre | Payload | Cuándo |
|---|---|---|---|
| 0x01 | `HOLA` | `proto u8` · `ver_mayor u8` · `ver_menor u8` · `ver_parche u8` · `bateria_mv u16` (0xFFFF = sin medir) · `modulo` (ASCII, resto) | Al encender y en el primer `PING` tras encender (el HOLA de arranque pudo perderse) |
| 0x02 | `TARJETA` | UID crudo (4, 7 o 10 bytes) | Al pasar una tarjeta (misma tarjeta: no antes de 1,5 s) |
| 0x03 | `BOTON` | `boton u8` (1 = CONSULTA) · `estado u8` (1 = apretado, 0 = suelto) | Al apretar y al soltar, con antirrebote |
| 0x04 | `ESTADO` | `maquina u8` · `heap u32` · `uptime_s u32` · `wifi_rssi i8` (0 = sin wifi) | Cada 5 s y en respuesta a `PING` |
| 0x05 | `ERROR` | `pieza u8` · `codigo u8` · `detalle` (ASCII, resto) | Cuando algo falla |
| 0x06 | `AUDIO` | PCM s16 little-endian, 16 kHz, mono; 2 a 960 bytes (≤ 30 ms), número par | Solo mientras el botón está apretado |
| 0x07 | `AUDIO_FIN` | `motivo u8` (0 = soltó, 1 = tope de duración, 2 = error) · `duracion_ms u16` | Al terminar una captura |

`pieza`: 1 `nfc`, 2 `mic`, 3 `dac`, 4 `wifi`, 5 `sd`, 6 `enlace`, 7 `bateria`.
`maquina`: 0 arranque, 1 reposo, 2 con tarjeta, 3 captando, 4 esperando respuesta, 5 hablando, 6 error.
`codigo` de `ERROR`: lo define el firmware por pieza; `detalle` es para el monitor, no para decidir.

## PC → módulo (`TIPO` 0x81 a 0x8F)

| Tipo | Nombre | Payload | Qué hace |
|---|---|---|---|
| 0x81 | `ROL` | `permitido u8` · `n_cargo u8` · `cargo` · `n_nombre u8` · `nombre` | Confirma la tarjeta (pitido de aceptada) o la rechaza (pitido, vuelve a reposo). El módulo no guarda cargo ni nombre |
| 0x82 | `LED` | `patron u8`: 0 apagado, 1 fijo, 2 parpadeo lento, 3 parpadeo rápido, 4 doble destello | Cambia el LED único |
| 0x83 | `ACUSE` | `sonido u8`: 0 «te escuché», 1 error, 2 tarjeta aceptada, 3 tarjeta rechazada | Pitido local, sin depender de la red |
| 0x84 | `PING` | — | Responde `ESTADO` |
| 0x85 | `AUDIO` | PCM s16 little-endian, 16 kHz, mono; 2 a 960 bytes | Va al parlante |
| 0x86 | `AUDIO_FIN` | — | Fin de la respuesta hablada |
| 0x87 | `FRASE` | `id u8` | Reproduce una frase pregrabada de la SD (hito de la SD) |
| 0x88 | `VOLUMEN` | `pct u8` (0 a 100) | Volumen del parlante, con tope de amplitud en el firmware |

El PC manda `AUDIO` a la velocidad del audio (un bloque de 30 ms cada ~30 ms), con un adelanto de unos 200 ms. El módulo guarda
hasta 1 s; si se vacía, reproduce silencio y manda `ERROR` pieza `dac`.

## Reglas del módulo

- **Solo capta con el botón apretado.** Sin `BOTON apretado` no se envía ni una trama `AUDIO` (regla 8 del repo). La captura corta a los 15 s.
- **Acuse local en menos de 1 s:** al apretar el botón suena `ACUSE 0` sin esperar al PC.
- **Sin tarjeta no capta.** El botón sin tarjeta vigente solo manda `BOTON` y suena el pitido de error. La tarjeta vale 30 min
  (el turno del servidor, `TURNO_MS`) o hasta que `ROL` la rechace.
- **Si el PC calla** más de 8 s tras `AUDIO_FIN`, el módulo manda `ERROR` pieza `enlace`, avisa con un pitido y vuelve a «con tarjeta»
  (o a reposo si el turno venció). Una respuesta sin voz se cierra con `AUDIO_FIN` (0x86) sin `AUDIO` antes. Si empezó la voz y el PC deja
  de mandar 3 s, el módulo avisa con `ERROR` y vuelve igual.
- **Captura vacía:** un toque que no alcanza a pasar el pitido de acuse (≈ 120 ms) manda `AUDIO_FIN` con 0 ms y no espera respuesta.
  El micrófono no se manda durante el pitido, para que no se oiga a sí mismo.
- **LED:** un `LED` del PC dura 5 s o hasta el próximo cambio de estado; sin él, el módulo muestra el de su estado
  (arranque y error: rápido · reposo: lento · con tarjeta, captando y hablando: fijo · esperando: doble destello).
- **Si el enlace no responde a `HOLA`** (sin `PING` ni nada del PC en 30 s), sigue funcionando en modo local: lee tarjeta, capta y guarda en la SD (hito de la cola).
- El módulo **nunca** transmite por radio ni toca el PTT (regla 9).

## Traducción del puente (referencia)

| Servidor (`modulo.mjs`) | Trama |
|---|---|
| `{mensajes:[{tipo:'rol',…}]}` | `ROL` |
| `{tipo:'led',color,modo}` | `LED` (el módulo tiene un LED: `fijo` → 1, `parpadeo` azul → 2, `parpadeo` naranjo → 3) |
| `{tipo:'acuse'}` | no se reenvía: el módulo ya sonó al apretar el botón (un segundo pitido molesta). `ACUSE` solo sale a mano desde el monitor |
| `voz: "…"` | texto → ElevenLabs → PCM 16 kHz → `AUDIO` × n + `AUDIO_FIN` |
| `tarjeta` ← `TARJETA` | `{tipo:'tarjeta', uid:'<hex mayúscula>', modulo}` con el UID **ficticio** del archivo de alias del PC (fuera de git). Sin alias sale `SIN-ALIAS` y el servidor la rechaza: el UID real no sale del PC |
| `boton` ← `BOTON` | `{tipo:'boton', boton:'consulta', estado:'apretado'|'suelto'}` |
| `consulta` ← `AUDIO…AUDIO_FIN` | PCM → ElevenLabs voz a texto → `{tipo:'consulta', texto}` |

## Modo wifi directo (entorno `modulo_wifi`, sin PC ni puente)

La placa habla con el servidor del agente por HTTP(S) y JSON; el contrato del servidor es
[`docs/arquitectura/FIRMWARE-SERVIDOR.md`](../docs/arquitectura/FIRMWARE-SERVIDOR.md). La **máquina de estados es la misma**: sigue
produciendo y recibiendo las tramas de arriba, y `firmware/esp32/lib/enlace_wifi/` hace dentro de la placa lo que por USB hace el puente.

| Trama del módulo | Qué se manda |
|---|---|
| `HOLA` | `POST /modulo/evento` `{tipo:'hola', version, bateria_mv?}`, tras cada (re)conexión al wifi |
| `TARJETA` | `{tipo:'tarjeta', uid}` con el UID **real** (hex mayúscula). Ya no hay alias del PC en medio |
| `BOTON` | `{tipo:'boton', boton:'consulta', estado}` |
| `ERROR` | `{tipo:'error', pieza, codigo, detalle}` |
| `ESTADO` | no es un evento: va como `POST /modulo/telemetria` cada `intervalo_s` que pide el servidor (5 s por defecto) |
| `AUDIO`, `AUDIO_FIN` | todavía no se mandan (llegan con el hito de voz: `POST /modulo/audio`) |

La respuesta del servidor (`mensajes[]`) vuelve a ser `ROL` y `LED`, y `acuse` no se reenvía, igual que en la tabla anterior.
Que el servidor conteste cualquier cosa menor a 500 cuenta como «el servidor está vivo»: evita el modo local y el reinicio.

**Reinicio automático:** si pasan 60 s sin una respuesta del servidor (wifi caído, servidor inalcanzable, error 5xx), la placa se reinicia
sola, solo si está en reposo (nunca captando, esperando o hablando). Tras 5 reinicios seguidos el plazo sube a 5 min. En la placa amarilla
se ve como `R1`, `R2`… en la línea WIFI. Un 401 (token malo) no reinicia: reiniciar no lo arregla, y se avisa en la línea SERVIDOR.

**Control remoto:** el panel web puede cambiar el volumen (0 a 60) y el plazo del reinicio (30 a 600 s) y mandar `ping`, `led`, `sonido` o
`reiniciar` (solo en reposo). Llega en la respuesta a la telemetría y la placa lo valida de nuevo; la configuración queda en memoria no volátil
y se confirma con `config_version`. Detalle en [`FIRMWARE-SERVIDOR.md`](../docs/arquitectura/FIRMWARE-SERVIDOR.md).

**Seguridad:** el token va en `Authorization: Bearer`, nunca en la URL. `https` solo con el certificado raíz del servidor cargado
(`SERVIDOR_CA`); `http` solo contra la red local de pruebas (la placa se niega a mandar el token en claro a otra dirección).

## Versiones

| Versión | Qué cambia |
|---|---|
| v0 (18-dic) | Propuesta con líneas JSON. Reemplazada |
| v1 (19-dic) | Trama binaria con CRC16, igual por USB y WebSocket |
| v1, modo wifi (19-dic) | Sin cambio de tramas: por wifi se traducen a JSON dentro de la placa (ver arriba) |

Si cambia un tipo o un campo, sube `proto` en `HOLA` y se actualizan los vectores el mismo día.
