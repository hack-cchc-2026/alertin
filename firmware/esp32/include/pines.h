// Pines del módulo. Única fuente: firmware/plano-conexiones.csv. `ctx.py verificar` compara este archivo con el plano.
#pragma once

// SPI compartido por la MicroSD y el lector RC522
#define PIN_SPI_SCK   18
#define PIN_SPI_MISO  19
#define PIN_SPI_MOSI  23
#define PIN_SD_CS     5     // pin de arranque: la SD no debe tirarlo a tierra al encender
#define PIN_RC522_SS  4
#define PIN_RC522_RST 22

// I2S compartido: micrófono INMP441 (entrada) y DAC UDA1334A (salida)
#define PIN_I2S_BCLK  26
#define PIN_I2S_WS    25
#define PIN_MIC_DIN   33
#define PIN_DAC_DOUT  14

// Interfaz: un botón (CONSULTA, a GND con INPUT_PULLUP) y un LED (con 220 ohm)
#define PIN_BOTON     27
#define PIN_LED       21
