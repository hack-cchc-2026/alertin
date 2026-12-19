# Pruebas de hardware del módulo

Programas sueltos para probar las piezas, sin el protocolo ni el servidor. El cableado es el de
[`../../plano-conexiones.csv`](../../plano-conexiones.csv); los pines están en [`../include/pines.h`](../include/pines.h).

| Entorno | Archivo | Para qué |
|---|---|---|
| `grabar_reproducir` | `prueba_grabar_reproducir.cpp` | Grabar 4 s con el micrófono y reproducirlos por el parlante. Comandos por el monitor serie |
| `prueba_audio` | `prueba_audio.cpp` | Mide ruido del micrófono, un tono y el nivel al hablar. Salida en JSON |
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

### Requisitos

- **PlatformIO** (`uv tool install platformio` o la extensión de VS Code). El proyecto fija `espressif32@9.0.0`: la primera
  compilación descarga la plataforma (cientos de MB) si no la tienes.
- **Arduino IDE**: sirve con el paquete ESP32 **3.x o superior** (el código usa `driver/i2s_std.h`). Copia
  `prueba_grabar_reproducir.cpp` como `.ino` junto a `pines.h`. Con el paquete 2.x no compila.
