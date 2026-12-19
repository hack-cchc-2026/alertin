// Prueba de audio (no es el firmware final). Un solo reloj I2S (BCLK 26, WS 25) comparte micrófono INMP441 (entrada, GPIO 33)
// y DAC UDA1334A (salida, GPIO 14), como en el plano. Cada ciclo: silencio, tono de 1 kHz bajo, y «habla ahora».
// Salida: líneas JSON por serie a 921.600. El tono va a 12 % de amplitud: el parlante es de 8 ohm y la placa va por USB.
#include <Arduino.h>
#include <math.h>
#include "driver/i2s_std.h"
#include "pines.h"

static const uint32_t FS = 16000;
static const int BLOQUE = 240;                       // 15 ms por bloque
static i2s_chan_handle_t tx = nullptr, rx = nullptr;
static int32_t entrada[BLOQUE * 2], salida[BLOQUE * 2];

static bool iniciarI2S() {
  i2s_chan_config_t cc = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
  cc.dma_desc_num = 6;
  cc.dma_frame_num = BLOQUE;
  if (i2s_new_channel(&cc, &tx, &rx) != ESP_OK) return false;
  i2s_std_config_t sc = {};
  sc.clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(FS);
  sc.slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_STEREO);
  sc.gpio_cfg.mclk = I2S_GPIO_UNUSED;
  sc.gpio_cfg.bclk = (gpio_num_t)PIN_I2S_BCLK;
  sc.gpio_cfg.ws = (gpio_num_t)PIN_I2S_WS;
  sc.gpio_cfg.dout = (gpio_num_t)PIN_DAC_DOUT;
  sc.gpio_cfg.din = (gpio_num_t)PIN_MIC_DIN;
  if (i2s_channel_init_std_mode(tx, &sc) != ESP_OK) return false;
  if (i2s_channel_init_std_mode(rx, &sc) != ESP_OK) return false;
  return i2s_channel_enable(tx) == ESP_OK && i2s_channel_enable(rx) == ESP_OK;
}

struct Medida { double rms_db, pico_db, dc, tono_db, der_db; };

static double db(double v) { return v <= 1e-9 ? -120.0 : 20.0 * log10(v); }

// Un bloque: lee el micrófono y escribe silencio o tono al DAC (mantiene los dos canales al mismo paso).
static bool bloque(bool tono, double &fase, double *acum) {
  for (int i = 0; i < BLOQUE; i++) {
    int32_t m = 0;
    if (tono) { m = (int32_t)(sin(fase) * 0.12 * 2147483647.0); fase += 2.0 * M_PI * 1000.0 / FS; if (fase > 2 * M_PI) fase -= 2 * M_PI; }
    salida[2 * i] = m; salida[2 * i + 1] = m;
  }
  size_t n = 0;
  if (i2s_channel_write(tx, salida, sizeof(salida), &n, 200) != ESP_OK) return false;
  if (i2s_channel_read(rx, entrada, sizeof(entrada), &n, 200) != ESP_OK) return false;
  for (int i = 0; i < BLOQUE; i++) {
    double l = (double)(entrada[2 * i] >> 8) / 8388608.0;       // 24 bits con signo -> -1..1
    double r = (double)(entrada[2 * i + 1] >> 8) / 8388608.0;
    acum[0] += l * l; if (fabs(l) > acum[2]) acum[2] = fabs(l);
    acum[3] += l; acum[4] += r * r;
    static double ph = 0; ph += 2.0 * M_PI * 1000.0 / FS;     // detector de 1 kHz (Goertzel simple por correlación)
    acum[5] += l * sin(ph); acum[6] += l * cos(ph);
  }
  acum[7] += BLOQUE;
  return true;
}

static Medida medir(double *a) {
  double n = a[7];
  return { db(sqrt(a[0] / n)), db(a[2]), a[3] / n * 8388608.0, db(2.0 * sqrt(a[5] * a[5] + a[6] * a[6]) / n), db(sqrt(a[4] / n)) };
}

static bool fase(const char *nombre, bool tono, uint32_t ms, const char *aviso) {
  Serial.printf("{\"tipo\":\"prueba\",\"fase\":\"%s\",\"aviso\":\"%s\"}\n", nombre, aviso);
  double a[8] = {0}, f = 0; uint32_t t0 = millis(); uint32_t ultimo = t0;
  while (millis() - t0 < ms) {
    if (!bloque(tono, f, a)) { Serial.println("{\"tipo\":\"error\",\"pieza\":\"mic\",\"detalle\":\"i2s lectura o escritura fallo\"}"); return false; }
    if (!strcmp(nombre, "habla") && millis() - ultimo >= 250) {      // medidor en vivo mientras hablas
      Medida p = medir(a); int barras = (int)fmax(0, fmin(40, (p.pico_db + 70) * 40.0 / 70.0));
      Serial.printf("{\"tipo\":\"nivel\",\"pico_db\":%.1f,\"barra\":\"%.*s\"}\n", p.pico_db, barras, "########################################");
      ultimo = millis(); memset(a, 0, sizeof(a));
    }
  }
  if (!strcmp(nombre, "habla")) return true;
  Medida m = medir(a);
  Serial.printf("{\"tipo\":\"prueba_audio\",\"fase\":\"%s\",\"rms_db\":%.1f,\"pico_db\":%.1f,\"dc_cuentas\":%.0f,\"tono_1khz_db\":%.1f,\"canal_der_rms_db\":%.1f}\n",
                nombre, m.rms_db, m.pico_db, m.dc, m.tono_db, m.der_db);
  return true;
}

void setup() {
  pinMode(PIN_SD_CS, OUTPUT); digitalWrite(PIN_SD_CS, HIGH);   // la SD no debe pelear por el bus
  Serial.begin(921600);
  delay(300);
  if (!iniciarI2S()) { Serial.println("{\"tipo\":\"error\",\"pieza\":\"mic\",\"detalle\":\"no inicia I2S\"}"); while (true) delay(1000); }
  Serial.println("{\"tipo\":\"hola\",\"modulo\":\"prueba_audio\",\"version\":\"f0b\"}");
}

void loop() {
  delay(3000);
  if (!fase("silencio", false, 2000, "callado 2 s")) return;
  if (!fase("tono", true, 1500, "tono de 1 kHz bajo")) return;
  if (!fase("habla", false, 4000, "HABLA AHORA 4 s")) return;
  Serial.println("{\"tipo\":\"prueba\",\"fase\":\"fin\",\"aviso\":\"ciclo completo, repito en 3 s\"}");
}
