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
