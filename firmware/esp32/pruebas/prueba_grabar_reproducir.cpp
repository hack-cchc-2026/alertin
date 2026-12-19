// PRUEBA DE AUDIO PARA MARTÍN: graba con el micrófono y reproduce por el parlante.
// No es el firmware final. Sirve para saber si micrófono, DAC UDA1334A, amplificador HW-104 y parlante funcionan.
//
// Se maneja por el monitor serie (115200 baudios, enviar una letra y Enter):
//   g  graba 4 s (habla cuando diga «HABLA») y la reproduce
//   p  vuelve a reproducir lo último grabado
//   t  tono de 1 kHz, 2 s (para probar el parlante sin micrófono)
//   x  detiene el reloj I2S (el DAC queda sin señal: sirve para aislar ruido)
//   i  vuelve a arrancar el I2S
//   +  sube el volumen 10 %      -  baja el volumen 10 %
//   h  muestra esta ayuda
// Si el botón CONSULTA (GPIO 27) está conectado, apretarlo equivale a «g».
//
// Cableado (firmware/plano-conexiones.csv): micrófono INMP441 y DAC UDA1334A comparten BCLK (GPIO 26) y WS (GPIO 25);
// el micrófono entra por GPIO 33 y el DAC sale por GPIO 14. El micrófono con L/R a GND usa el canal izquierdo.
//
// SEGURIDAD: arranca con volumen 25 %. Si el parlante suena a ruido, chirrido o «descompuesto»: desconéctalo y sigue
// la guía DIAGNOSTICO-PARLANTE.md. Nunca grabes y reproduzcas con el parlante pegado al micrófono a volumen alto: se acopla.
//
// Necesita Arduino-ESP32 3.x o superior (usa driver/i2s_std.h). Con PlatformIO:  pio run -e grabar_reproducir -t upload
#include <Arduino.h>
#include <math.h>
#include "driver/i2s_std.h"
#include "pines.h"

static const uint32_t FS = 16000;               // PCM 16 kHz, 16 bits, mono (el formato del protocolo con el PC)
static const int BLOQUE = 240;                  // 15 ms
static const int SEGUNDOS = 4;
static const int N_MAX = FS * SEGUNDOS;
static const int GANANCIA_MAX = 8;              // tope para no amplificar el ruido de fondo

static i2s_chan_handle_t tx = nullptr, rx = nullptr;
static bool i2sActivo = false;
static int volumenPct = 25;
static int16_t *pcm = nullptr;
static int nGrabadas = 0;
static int32_t bufEntrada[BLOQUE * 2], bufSalida[BLOQUE * 2];
static float hpX1 = 0, hpY1 = 0;                // pasa-altos de 1 polo: quita el DC del micrófono

static double dbfs(double v) { return v <= 1e-9 ? -120.0 : 20.0 * log10(v / 32768.0); }

static bool arrancarI2S() {
  if (i2sActivo) return true;
  i2s_chan_config_t cc = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
  cc.dma_desc_num = 6;
  cc.dma_frame_num = BLOQUE;
  cc.auto_clear_after_cb = true;                // sin datos que enviar, el DAC recibe ceros (silencio)
  if (i2s_new_channel(&cc, &tx, &rx) != ESP_OK) return false;
  i2s_std_config_t sc = {};
  sc.clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(FS);
  sc.slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_STEREO);
  sc.gpio_cfg.mclk = I2S_GPIO_UNUSED;
  sc.gpio_cfg.bclk = (gpio_num_t)PIN_I2S_BCLK;
  sc.gpio_cfg.ws = (gpio_num_t)PIN_I2S_WS;
  sc.gpio_cfg.dout = (gpio_num_t)PIN_DAC_DOUT;
  sc.gpio_cfg.din = (gpio_num_t)PIN_MIC_DIN;
  if (i2s_channel_init_std_mode(tx, &sc) != ESP_OK || i2s_channel_init_std_mode(rx, &sc) != ESP_OK) return false;
  if (i2s_channel_enable(tx) != ESP_OK || i2s_channel_enable(rx) != ESP_OK) return false;
  i2sActivo = true;
  return true;
}

static void detenerI2S() {
  if (!i2sActivo) return;
  i2s_channel_disable(tx); i2s_channel_disable(rx);
  i2s_del_channel(tx); i2s_del_channel(rx);
  tx = rx = nullptr; i2sActivo = false;
}

// Un paso del reloj: manda `haciaDac` (mono, o silencio si es nullptr) y lee `desdeMic` (mono, o descarta si es nullptr).
static bool intercambiar(const int16_t *haciaDac, int16_t *desdeMic) {
  for (int i = 0; i < BLOQUE; i++) {
    int32_t m = haciaDac ? ((int32_t)haciaDac[i] << 16) : 0;
    bufSalida[2 * i] = m; bufSalida[2 * i + 1] = m;
  }
  size_t n = 0;
  if (i2s_channel_write(tx, bufSalida, sizeof(bufSalida), &n, 300) != ESP_OK) return false;
  if (i2s_channel_read(rx, bufEntrada, sizeof(bufEntrada), &n, 300) != ESP_OK) return false;
  if (desdeMic) {
    for (int i = 0; i < BLOQUE; i++) {
      float x = (float)(bufEntrada[2 * i] >> 16);               // canal izquierdo, 24 bits -> 16 bits
      float y = x - hpX1 + 0.995f * hpY1; hpX1 = x; hpY1 = y;   // quita el DC
      desdeMic[i] = (int16_t)fmaxf(-32768.f, fminf(32767.f, y));
    }
  }
  return true;
}

static void medidorEnReposo() {                 // una línea por segundo con el ruido del micrófono
  static double suma = 0; static int cuenta = 0, pico = 0; static uint32_t t0 = 0;
  int16_t b[BLOQUE];
  if (!intercambiar(nullptr, b)) { Serial.println("ERROR: el I2S no responde"); delay(500); return; }
  for (int i = 0; i < BLOQUE; i++) { suma += (double)b[i] * b[i]; cuenta++; if (abs(b[i]) > pico) pico = abs(b[i]); }
  if (millis() - t0 >= 1000) {
    Serial.printf("reposo: ruido del micrófono %.1f dBFS (pico %.1f)   [callado y sin ruido fuerte debería estar bajo -60]\n",
                  dbfs(sqrt(suma / cuenta)), dbfs(pico));
    suma = 0; cuenta = 0; pico = 0; t0 = millis();
  }
}

static void grabar() {
  Serial.println("Grabando en 3...");  delay(1000); Serial.println("2..."); delay(1000); Serial.println("1..."); delay(1000);
  Serial.printf(">>> HABLA (%d s) <<<\n", SEGUNDOS);
  nGrabadas = 0;
  int16_t b[BLOQUE];
  while (nGrabadas + BLOQUE <= N_MAX) {
    if (!intercambiar(nullptr, b)) { Serial.println("ERROR durante la grabación"); return; }
    memcpy(pcm + nGrabadas, b, sizeof(b)); nGrabadas += BLOQUE;
  }
  int pico = 0; double suma = 0;
  for (int i = 0; i < nGrabadas; i++) { pico = max(pico, abs((int)pcm[i])); suma += (double)pcm[i] * pcm[i]; }
  Serial.printf("Grabado: pico %.1f dBFS, nivel medio %.1f dBFS\n", dbfs(pico), dbfs(sqrt(suma / nGrabadas)));
  if (pico < 1500) Serial.println("AVISO: la grabación quedó muy baja. Habla más cerca del micrófono o revisa su cableado.");
  if (pico > 32000) Serial.println("AVISO: la grabación saturó. Habla más lejos o más bajo.");
}

static void reproducir() {
  if (nGrabadas == 0) { Serial.println("No hay nada grabado. Usa «g»."); return; }
  int pico = 1; for (int i = 0; i < nGrabadas; i++) pico = max(pico, abs((int)pcm[i]));
  float objetivo = 32767.f * (volumenPct / 100.f) * 0.5f;      // 100 % = mitad de la escala: el parlante es de 5 W
  float ganancia = fminf((float)GANANCIA_MAX, objetivo / pico);
  Serial.printf("Reproduciendo (volumen %d %%, ganancia x%.1f)...\n", volumenPct, ganancia);
  int16_t b[BLOQUE]; const int rampa = FS / 50;                // 20 ms de entrada y salida: sin clics
  for (int ini = 0; ini + BLOQUE <= nGrabadas; ini += BLOQUE) {
    for (int i = 0; i < BLOQUE; i++) {
      int k = ini + i; float f = 1.f;
      if (k < rampa) f = (float)k / rampa; else if (nGrabadas - k < rampa) f = (float)(nGrabadas - k) / rampa;
      b[i] = (int16_t)fmaxf(-32768.f, fminf(32767.f, pcm[k] * ganancia * f));
    }
    if (!intercambiar(b, nullptr)) { Serial.println("ERROR durante la reproducción"); return; }
  }
  Serial.println("Listo.");
}

static void tono() {
  Serial.printf("Tono de 1 kHz a volumen %d %% durante 2 s...\n", volumenPct);
  int16_t b[BLOQUE]; double fase = 0; const int total = FS * 2; const int rampa = FS / 50;
  for (int ini = 0; ini + BLOQUE <= total; ini += BLOQUE) {
    for (int i = 0; i < BLOQUE; i++) {
      int k = ini + i; float f = 1.f;
      if (k < rampa) f = (float)k / rampa; else if (total - k < rampa) f = (float)(total - k) / rampa;
      b[i] = (int16_t)(sin(fase) * 32767.0 * 0.5 * (volumenPct / 100.0) * f); fase += 2.0 * M_PI * 1000.0 / FS;
    }
    if (!intercambiar(b, nullptr)) { Serial.println("ERROR durante el tono"); return; }
  }
  Serial.println("Listo.");
}

static void ayuda() {
  Serial.println("\n== Prueba grabar y reproducir ==");
  Serial.println("g grabar 4 s y reproducir | p reproducir otra vez | t tono 1 kHz | x parar I2S | i arrancar I2S");
  Serial.println("+ / - volumen (ahora " + String(volumenPct) + " %) | h ayuda");
}

void setup() {
  pinMode(PIN_SD_CS, OUTPUT); digitalWrite(PIN_SD_CS, HIGH);   // la SD comparte bus con el lector: queda deseleccionada
  pinMode(PIN_BOTON, INPUT_PULLUP);
  Serial.begin(115200);
  delay(400);
  pcm = (int16_t *)malloc(sizeof(int16_t) * N_MAX);
  if (!pcm) { Serial.println("ERROR: sin memoria para la grabación"); while (true) delay(1000); }
  if (!arrancarI2S()) { Serial.println("ERROR: no arranca el I2S (revisa pines y cables)"); while (true) delay(1000); }
  ayuda();
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r' || c == ' ') return;
    if (!i2sActivo && c != 'i' && c != 'h' && c != '+' && c != '-') { Serial.println("El I2S está detenido. Usa «i» para arrancarlo."); return; }
    switch (c) {
      case 'g': grabar(); reproducir(); break;
      case 'p': reproducir(); break;
      case 't': tono(); break;
      case 'x': detenerI2S(); Serial.println("I2S detenido: el DAC no recibe reloj ni datos."); break;
      case 'i': Serial.println(arrancarI2S() ? "I2S en marcha." : "ERROR: no arranca el I2S."); break;
      case '+': volumenPct = min(100, volumenPct + 10); Serial.printf("Volumen %d %%\n", volumenPct); break;
      case '-': volumenPct = max(0, volumenPct - 10); Serial.printf("Volumen %d %%\n", volumenPct); break;
      default: ayuda();
    }
    return;
  }
  if (digitalRead(PIN_BOTON) == LOW && i2sActivo) {            // botón opcional
    delay(30);
    if (digitalRead(PIN_BOTON) == LOW) { grabar(); reproducir(); while (digitalRead(PIN_BOTON) == LOW) delay(10); }
    return;
  }
  if (i2sActivo) medidorEnReposo(); else delay(50);
}
