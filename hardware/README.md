# Hardware · módulo de cintura

**Lo lleva:** Martín · **Rama:** `martin/hardware` · **Meta:** módulo armado y probado el sábado 19-dic a las 18:00.

El módulo va en el cinturón, separado de la radio. Lleva una ESP32 clásica (ESP-32 WROOM del kit), un lector NFC RC522
para la tarjeta del trabajador, un micrófono I2S, un DAC PCM5102 que saca el audio a un audífono de una oreja, dos botones
(**CONSULTA** y **REPORTE**) y dos LED. Se alimenta con una LiPo de 3,7 V. La carcasa se imprime en PETG en el laboratorio.

![Módulo armado](modulo-cintura/renders/alertin-modulo-heroe.png)

## Qué hay acá

| Ruta | Qué es |
|---|---|
| [`MATERIALES-Y-PINES.md`](MATERIALES-Y-PINES.md) | Lista de materiales, pines de la ESP32 y etapas de armado |
| [`modulo-cintura/`](modulo-cintura/) | Carcasa en 3D: STL para imprimir, GLB, renders, medidas y script que la genera |

## Pines (ESP32 clásica)

| Pieza | Señal → GPIO |
|---|---|
| Micrófono INMP441 (I2S) | SCK 26 · WS 25 · SD 33 · L/R a GND · 3V3 |
| Lector RC522 (SPI) | SDA/SS 5 · SCK 18 · MOSI 23 · MISO 19 · RST 22 · **3V3, nunca 5 V** |
| DAC PCM5102 (I2S) | BCK 27 · LCK 14 · DIN 13 · VIN 3V3 · XSMT 3V3 |
| Botones | CONSULTA 32 · REPORTE 4 (la otra pata a GND) |
| LED | azul 16 · naranjo 17 (con 330 Ω a GND) |
| Energía | LiPo 3,7 V 2.000 mAh → TP4056 (carga USB-C) → MT3608 ajustado a 5,0 V |

Regla de oro: todo se prueba primero en la protoboard. Al programar por USB, la batería va desenchufada.

## Estado

| Etapa | Estado |
|---|---|
| Diseño de la carcasa y lista de materiales | ✅ Antes del evento (declarado) |
| Prototipo en el laboratorio | ✅ 16-dic |
| Armado final y prueba de lectura NFC a través de la tapa | 🔨 En el evento |
