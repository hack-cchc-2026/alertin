# Materiales, pines y armado

Fuente: guía de materiales y armado de Martín (13 y 15-dic-2026), trabajo previo al evento. Plano de conexiones hecho
en Cirkit Designer el 15-dic.

## Lo decidido

- Módulo de cintura separado de la radio; carcasa impresa en 3D (PETG) en el laboratorio de la universidad.
- Placa: la ESP32 clásica del kit (ESP-32 WROOM, USB-C), con sus pines y cables jumper. Su USB-C queda adentro: para
  programar se abre la tapa (4 tornillos).
- Lector NFC RC522 dentro del módulo: al prenderlo el trabajador pasa su tarjeta y queda registrado quién lo tiene.
  El PN532 queda como alternativa.
- Sin parlante: audífono de una oreja por jack de 3,5 mm.
- La consulta va del ESP32 al notebook, que hace de servidor en la demo (ver [`../firmware/PROTOCOLO.md`](../firmware/PROTOCOLO.md)).
- El público escucha la respuesta por un parlante conectado al notebook.
- El módulo no aprieta el PTT de la radio.

## Materiales

| Pieza | Cant. | Nota |
|---|---|---|
| ESP32 clásica (ESP-32 WROOM) | 1 | Del kit |
| Lector NFC RC522 + tarjetas | 1 + 5 | Lo presta el profesor |
| Micrófono I2S INMP441 | 1 | Lo presta el profesor; si es analógico cambia el cableado |
| DAC I2S PCM5102 | 1 | Salida al audífono |
| Jack 3,5 mm de panel + audífono de una oreja | 1 | Salida con 220 Ω a punta y anillo |
| Pulsadores 12 × 12 mm | 2 | CONSULTA y REPORTE |
| LED 3 mm azul y naranjo + resistencias 330 Ω | 2 | Estado |
| Batería LiPo 3,7 V 2.000 mAh (103450) | 1 | |
| Cargador TP4056 USB-C | 1 | |
| Elevador MT3608 | 1 | Ajustar a 5,0 V **antes** de conectar |
| Placa perforada, cables, insertos M3, tornillos M3 × 12 y M3 × 8 | — | |
| Filamento PETG | ~110 g | Carcasa, clip y botones |

## Pines (ESP32 clásica)

| Pieza | Pin de la pieza → GPIO |
|---|---|
| Micrófono INMP441 (I2S) | SCK → 26 · WS → 25 · SD → 33 · L/R → GND · VDD → 3V3 |
| Lector RC522 (SPI) | SDA (SS) → 5 · SCK → 18 · MOSI → 23 · MISO → 19 · RST → 22 · 3.3V → 3V3 · IRQ sin conectar |
| DAC PCM5102 (I2S) | BCK → 27 · LCK → 14 · DIN → 13 · VIN → 3V3 · SCK, FMT, DEMP → GND · XSMT → 3V3 |
| Botones | CONSULTA → 32 · REPORTE → 4 · la otra pata a GND |
| LED | azul → 16 · naranjo → 17 · GPIO → 330 Ω → LED → GND |
| Si se usa PN532 (I2C) | SDA → 21 · SCL → 22 · IRQ → 34 · RSTO → 15 · VCC → 3V3 |

No se usan los pines de la memoria (6 a 11). El RC522 va **siempre a 3,3 V**: a 5 V se quema.

Energía: LiPo → TP4056 (B+ / B−) → MT3608 (VIN) → 5,0 V a la ESP32.

## Armado por etapas

1. Todo en la protoboard, sin soldar. La batería se conecta al final.
2. Probar el RC522: leer el UID de una tarjeta.
3. Probar el micrófono y el DAC: grabar y reproducir un tono.
4. Botones y LED.
5. Imprimir la carcasa (ver [`modulo-cintura/LEEME.md`](modulo-cintura/LEEME.md)); primero el clip como prueba de medidas.
6. Soldar en la placa perforada, montar, conectar la batería.
7. Probar la lectura NFC **a través de la tapa** (2,2 mm de PETG).

## Riesgos conocidos

- La carcasa del RC522 supone una placa de 39 × 60 mm: medir con pie de metro antes de imprimir.
- La carcasa no tiene interruptor: para apagar se desenchufa la batería por dentro.
- Al programar por USB, desenchufar la batería.
