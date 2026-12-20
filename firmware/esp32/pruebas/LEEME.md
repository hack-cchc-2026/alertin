# Pruebas de hardware del módulo

Programas sueltos para probar las piezas, sin el protocolo ni el servidor. El cableado es el de
[`../../plano-conexiones.csv`](../../plano-conexiones.csv); los pines están en [`../include/pines.h`](../include/pines.h).

| Entorno | Archivo | Para qué |
|---|---|---|
| `grabar_reproducir` | `prueba_grabar_reproducir.cpp` | Grabar 4 s con el micrófono y reproducirlos por el parlante. Comandos por el monitor serie |
| `prueba_audio` | `prueba_audio.cpp` | Mide ruido del micrófono, un tono y el nivel al hablar. Salida en JSON |
| `prueba_enlace` | `prueba_enlace.cpp` | Mide si el USB a 921.600 baudios pierde o daña tramas del protocolo v1. Solo la placa por USB |
| `esp32dev` | `../src/main.cpp` | Firmware principal: LED, botón y UID de la tarjeta |

## Correr la prueba de grabar y reproducir

Con la placa por USB y **el volumen del HW-104 bajo** (el programa arranca al 25 %):

```bash
cd firmware/esp32
pio run -e grabar_reproducir -t upload      # grabar en la ESP32
pio device monitor -e grabar_reproducir     # monitor serie a 115200
```

En el monitor, escribe una letra y Enter:

| Letra | Hace |
|---|---|
| `g` | Cuenta 3, 2, 1; graba 4 s mientras hablas; lo reproduce |
| `p` | Reproduce de nuevo lo último grabado |
| `t` | Tono de 1 kHz durante 2 s (prueba solo el parlante) |
| `x` / `i` | Detiene / arranca el reloj I2S (sirve para aislar ruido) |
| `+` / `-` | Volumen ±10 % |
| `h` | Ayuda |

Si el botón CONSULTA (GPIO 27) está conectado, apretarlo equivale a `g`. Con la placa en reposo, el monitor imprime una vez por
segundo el ruido del micrófono (`reposo: … dBFS`): en una sala callada debería estar **bajo -60 dBFS**.

**Si el parlante suena a ruido, chirrido o «descompuesto», desconéctalo al tiro** y sigue
[`DIAGNOSTICO-PARLANTE.md`](DIAGNOSTICO-PARLANTE.md).

## Probar el enlace USB (protocolo v1)

Sin micrófono, parlante, botón ni LED: solo la placa por USB. El programa y el script se hablan con tramas binarias y cuentan
lo que se pierde (el script necesita `sudo apt install python3-serial`).

```bash
cd firmware/esp32 && pio run -e prueba_enlace -t upload      # grabar la placa
cd ../.. && python3 -I firmware/puente/probar_enlace.py        # 60 s a la velocidad real del audio (32 KB/s en cada sentido)
python3 -I firmware/puente/probar_enlace.py --factor 3         # exigirle el triple
```

Cierra el monitor serie antes: el puerto solo lo puede abrir un programa. Termina con `ENLACE OK` y código 0, o lista qué falló.
Sin placa se puede comprobar el script mismo con `python3 -I firmware/puente/test_enlace_simulado.py`.

### Requisitos

- **PlatformIO** (`uv tool install platformio` o la extensión de VS Code). El proyecto fija `espressif32@9.0.0`: la primera
  compilación descarga la plataforma (cientos de MB) si no la tienes.
- **Arduino IDE**: sirve con el paquete ESP32 **3.x o superior** (el código usa `driver/i2s_std.h`). Copia
  `prueba_grabar_reproducir.cpp` como `.ino` junto a `pines.h`. Con el paquete 2.x no compila.

## Probar el firmware del módulo (hito 2)

El firmware de verdad es el entorno `esp32dev` (`src/main.cpp`): tarjeta, botón, LED, pitidos locales y captura de voz, todo por el
protocolo v1. Sin parlante ni micrófono igual arranca (avisa con `ERROR`).

```bash
cd firmware/esp32 && pio run -t upload                      # grabar (placa solo por USB; cierra el monitor serie)
cd ../.. && python3 -I firmware/puente/observar_modulo.py --responder
```

`observar_modulo.py` reinicia la placa, muestra cada trama en español y hace de servidor de mentira (`--responder`). Qué deberías ver:

1. `HOLA` con `RAD-2` y la versión; luego un `ESTADO` «reposo» cada 5 s. LED parpadeando lento (si está conectado).
2. Pasar una tarjeta: `TARJETA ****xx`, pitido de «aceptada» y LED fijo.
3. Apretar el botón con la tarjeta puesta: pitido corto al tiro, `BOTON apretado`, `AUDIO_FIN` al soltar con la duración, y un WAV en
   `firmware/puente/capturas/` (voz propia, no se sube al repo). Escúchalo: es lo que el micrófono oyó.
4. Apretar el botón sin tarjeta: pitido grave doble y solo `BOTON`, nunca audio.

Pruebas de la lógica sin placa: `firmware/esp32/pruebas/nativas/correr.sh` (protocolo y máquina de estados, con sanitizers) y
`python3 -I firmware/puente/test_observador.py`. Para probar solo un pitido o el LED: `--acuse 0..3`, `--led 0..4`, `--volumen 0..100`.

### Probar sin hacer ruido y probar el sonido después

- **Sin sonido** (de noche, en la sala): `python3 -I firmware/puente/observar_modulo.py --responder --volumen 0`. Los pitidos quedan en
  silencio, pero tarjeta, botón, captura y estados se ven igual en pantalla.
- **Todo lo que suena, junto y guiado:** `python3 -I firmware/puente/prueba_sonido.py` (pasos 1 a 5: pitidos, volumen, tarjeta aceptada y
  rechazada, botón con tarjeta, botón sin tarjeta). Te pregunta qué oíste y entrega un resumen. `--solo 1,2` corre solo esos pasos.
  Sus pruebas sin placa: `python3 -I firmware/puente/test_prueba_sonido.py`.

## Probar el wifi (placa ↔ PC, sin USB de datos)

Comprueba que la placa llega por wifi a un servidor del PC, de forma estable, y que puede mandarle un `.wav` completo. No usa
micrófono, parlante ni lector: solo wifi. El cable USB solo da energía y sirve para grabar.

**Qué necesitas:** la placa con el `prueba_wifi` grabado, el PC en la **misma red** (la placa solo usa **2,4 GHz**) y, si quieres ver el
resultado en una pantalla, la placa amarilla: `D32` de esta placa → `IO27` del CN1 de la amarilla, y `GND` con `GND`.

1. **El wifi, fuera del repo.** `cp firmware/.env.example firmware/.env.local` y completa `WIFI_SSID` y `WIFI_CLAVE`. Ese archivo no se
   sube a git. Al compilar, `pruebas/cargar_wifi.py` lo convierte en `include/wifi_local.h` (también ignorado).
2. **El servidor, en el PC:** `python3 -I firmware/puente/servidor_prueba_wifi.py`. Imprime la IP del PC y cada pedido que llega.
   Si el PC tiene un firewall, abre los puertos `5000/tcp` y `5001/udp` solo mientras pruebas.
3. **La placa:** `cd firmware/esp32 && pio run -e prueba_wifi -t upload`.

**Qué pasa y cómo se lee** (en la placa amarilla y en el log del servidor):

| Dónde | Qué ves | Qué significa |
|---|---|---|
| Amarilla, `WIFI` | `OK 10.67.20.77 -61 dBm` | conectada, con esa IP y señal |
| | `FALLA no ve la red (2,4 GHz?)` | la placa no encuentra ese nombre: ¿red solo de 5 GHz o nombre mal escrito? |
| | `FALLA clave mala?` · `FALLA sin wifi en .env.local` | la clave no sirve · falta el archivo del paso 1 |
| Amarilla, `SERVIDOR` | `OK ping 12ms perd 0/20 \| wav OK 85ms` | lo bueno: ping rápido, sin pérdidas, `.wav` entero (CRC igual) |
| | `AVISO …` | llegó, pero se perdieron 3 o más de los últimos 20 pings |
| | `FALLA no encuentro el servidor` | nadie contestó al UDP 5001 y no hay `SERVIDOR_IP` en el `.env.local` |
| | `FALLA ping FALLA (-1)` | no hay conexión TCP (−1 = sin respuesta; 404, etc. = respondió otra cosa) |
| | `FALLA … wav CRC MAL` / `wav RECHAZADO` / `wav SIN RESP` | el `.wav` llegó distinto · el PC lo rechazó (ver su log) · no hubo respuesta |
| Servidor | `PING #7 desde 10.67.20.77 · señal -61 dBm …` | un ping cada 2 s; si falta alguno aparece «hueco» |
| | `WAV de …: wav ok 1.00 s 16000 Hz 16 bit 1 canal ~500 Hz crc 9a8d6ad4` | el `.wav` llegó entero y con un tono de 500 Hz |

**Reinicio automático.** Si pasan **60 s sin lograr un ping bueno** (por ejemplo el celular se aleja, el wifi se cuelga o cierras el
servidor), la placa avisa a la amarilla («reiniciando: sin servidor») y se reinicia sola. El contador sobrevive al reinicio, y en la línea
`WIFI` aparece `R1`, `R2`… (cuántos reinicios seguidos lleva sin lograr hablar con el servidor). Un solo ping bueno lo borra. Tras 5
reinicios seguidos el plazo sube a 5 min, para no reiniciar en bucle si la falta es larga. Para probarlo sin mover el celular: cierra el
servidor con Ctrl+C, espera 60 s (la placa se reinicia y la amarilla muestra `R1`) y vuélvelo a abrir (en 10 s a 20 s vuelve a `OK` y `R1` desaparece).

El `.wav` se repite al apretar el botón CONSULTA (D27) y cada 60 s. Si la red no deja que la placa encuentre al PC sola, pon la IP que
imprime el servidor en `SERVIDOR_IP` del `.env.local` y vuelve a grabar. Si el wifi de la sala aísla a los clientes entre sí, el ping falla
aunque la clave sea buena: prueba con el hotspot del celular.

Pruebas sin placa: `python3 -I firmware/puente/test_servidor_prueba_wifi.py` y `firmware/esp32/pruebas/nativas/correr.sh`.

## Probar el módulo por wifi (placa ↔ servidor del agente, sin USB de datos)

Es el firmware de verdad (`src/main.cpp`), no una prueba: lector, botón, LED y parlante, hablando directo con el servidor del agente.

1. **PC.** En `firmware/.env.local`: `WIFI_SSID`, `WIFI_CLAVE`, `SERVIDOR_URL=http://<ip del PC>:8790` (la IP **de la red a la que se conecta la placa**; cámbiala si cambias de red) y `TOKEN_MODULO` (`openssl rand -hex 24`). Ver `firmware/.env.example`.
2. **Servidor** (Node 20 o más; una vez: `cd software/agente/servidor && npm ci --ignore-scripts`):
   `cd software/agente/servidor && MODULOS_TOKENS="RAD-2=$(grep ^TOKEN_MODULO= ../../../firmware/.env.local | cut -d= -f2)" MODULOS_TARJETAS="RAD-2=04D49C" npm start`
   Abre el firewall mientras pruebas (`sudo ufw allow 8790/tcp`) y ciérralo después (`sudo ufw delete allow 8790/tcp`).
3. **Placa.** `cd firmware/esp32 && pio run -e modulo_wifi -t upload`. Monitor: `pio device monitor -e modulo_wifi`.
4. **Qué mirar.** En el navegador, `http://localhost:8790/firmware`: el módulo `RAD-2` aparece con su versión, en línea, con wifi, memoria y estado. En la placa amarilla (D32 → IO27, GND con GND): `WIFI OK <ip> <dBm>` y `SERVIDOR OK rtt <ms> ms  v0.1.0`.
5. **Reinicio automático.** Cierra el servidor con Ctrl+C: a los 60 s la amarilla dice «reiniciando: sin servidor», la placa se reinicia y muestra `R1`. Ábrelo de nuevo y en segundos vuelve a `OK` y `R1` desaparece.

6. **Control desde la web.** En `/firmware`, sección Control: sube el volumen a 40 y «Aplicar»: en la siguiente telemetría la amarilla pasa a `CONFIG OK v1 vol 40 plazo 60` y el panel dice «aplicada». «led» con `parpadeo_rapido` hace parpadear el LED 5 s; «sonido» con `aceptada` pita; «ping» adelanta el reporte; «reiniciar» reinicia la placa en reposo (la amarilla avisa «reinicio pedido por la web»). Apaga y enciende la placa: el volumen queda.

Lo que todavía **no** hace por wifi: la consulta por voz (el audio se manda en el hito de voz) y la cola en la SD.
Con una tarjeta real, el servidor necesita el alias de UID (`MODULOS_TARJETAS=RAD-2=<UID real>><UID ficticio>`, ver `.env.example` del servidor).

**Sin placa:** `bash firmware/pruebas-pc.sh` incluye `contrato_servidor.py`, que arranca el servidor real en tu PC y le manda lo que armaría la placa.
