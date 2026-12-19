// Firmware del módulo de cintura (hito 2): la máquina de estados (lib/maquina) conectada a la placa.
//   RC522 → TARJETA · botón → BOTON y captura de voz (solo apretado) · LED único · pitidos locales por el parlante.
// El enlace con el PC es el protocolo v1 (firmware/PROTOCOLO.md) por USB a 921.600 baudios. Por ese puerto NO se imprime texto:
// los diagnósticos van en tramas ERROR. La voz de respuesta (AUDIO del PC) llega al hito 5; hoy se descarta.
#include <Arduino.h>
#include <SPI.h>
#include <MFRC522.h>
#include <math.h>
#include "driver/i2s_std.h"
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "freertos/task.h"
#include "pines.h"
#include "protocolo.h"
#include "maquina.h"

static const char *MODULO_ID = "RAD-2";   // dispositivo de la obra ficticia A (software/agente/datos/obras-ficticias)
static const uint8_t V_MAYOR = 0, V_MENOR = 1, V_PARCHE = 0;

static const uint32_t FS = 16000;         // PCM 16 kHz, 16 bits, mono (formato del protocolo)
static const int BLOQUE = 480;            // 30 ms: una trama AUDIO
static const uint32_t SONDEO_NFC_MS = 80;

// ---------- audio: una tarea en el núcleo 0 mantiene el I2S andando (micrófono y DAC comparten reloj) ----------

struct BloqueMic { int16_t m[BLOQUE]; };
static i2s_chan_handle_t i2sTx = nullptr, i2sRx = nullptr;
static QueueHandle_t colaMic = nullptr, colaSonidos = nullptr;
static volatile bool compuertaMic = false;
static volatile uint8_t volumenPct = 25;  // arranca bajo: el parlante es de 5 W y el módulo va pegado al cuerpo
static volatile uint32_t bloquesPerdidos = 0, erroresI2S = 0;
static int32_t bufEntrada[BLOQUE * 2], bufSalida[BLOQUE * 2];

static bool arrancarI2S() {
  i2s_chan_config_t cc = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
  cc.dma_desc_num = 4;
  cc.dma_frame_num = BLOQUE;
  cc.auto_clear_after_cb = true;          // sin datos que enviar, el DAC recibe ceros (silencio)
  if (i2s_new_channel(&cc, &i2sTx, &i2sRx) != ESP_OK) return false;
  i2s_std_config_t sc = {};
  sc.clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(FS);
  sc.slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_32BIT, I2S_SLOT_MODE_STEREO);
  sc.gpio_cfg.mclk = I2S_GPIO_UNUSED;
  sc.gpio_cfg.bclk = (gpio_num_t)PIN_I2S_BCLK;
  sc.gpio_cfg.ws = (gpio_num_t)PIN_I2S_WS;
  sc.gpio_cfg.dout = (gpio_num_t)PIN_DAC_DOUT;
  sc.gpio_cfg.din = (gpio_num_t)PIN_MIC_DIN;
  if (i2s_channel_init_std_mode(i2sTx, &sc) != ESP_OK || i2s_channel_init_std_mode(i2sRx, &sc) != ESP_OK) return false;
  return i2s_channel_enable(i2sTx) == ESP_OK && i2s_channel_enable(i2sRx) == ESP_OK;
}

// Genera los pitidos de maq::tonos() con rampa de 5 ms en cada nota (sin clics).
struct Pitido {
  const maq::Nota *notas = nullptr;
  size_t n = 0, i = 0;
  uint32_t k = 0, total = 0;
  double fase = 0;
  bool activo() const { return notas != nullptr; }
  void iniciar(maq::Sonido s) {
    notas = maq::tonos(s, &n); i = 0; k = 0; fase = 0;
    total = notas ? (uint32_t)notas[0].ms * FS / 1000 : 0;
  }
  int16_t siguiente() {
    if (!notas) return 0;
    while (k >= total) {                  // pasa a la nota que sigue
      if (++i >= n) { notas = nullptr; return 0; }
      k = 0; fase = 0; total = (uint32_t)notas[i].ms * FS / 1000;
    }
    const maq::Nota &nota = notas[i];
    float env = 1.f;
    const uint32_t rampa = FS / 200;
    if (k < rampa) env = (float)k / rampa; else if (total - k < rampa) env = (float)(total - k) / rampa;
    float a = 32767.f * 0.5f * (volumenPct / 100.f) * env;
    int16_t v = nota.hz ? (int16_t)(sinf((float)fase) * a) : 0;
    fase += 2.0 * M_PI * nota.hz / FS;
    k++;
    return v;
  }
};

static void tareaAudio(void *) {
  Pitido pitido;
  float hpX1 = 0, hpY1 = 0;               // pasa-altos de 1 polo: quita el DC del micrófono
  bool captandoAntes = false;
  for (;;) {
    if (!pitido.activo()) { uint8_t s; if (xQueueReceive(colaSonidos, &s, 0) == pdTRUE) pitido.iniciar((maq::Sonido)s); }
    for (int i = 0; i < BLOQUE; i++) { int32_t v = (int32_t)pitido.siguiente() << 16; bufSalida[2 * i] = v; bufSalida[2 * i + 1] = v; }
    size_t n = 0;
    if (i2s_channel_write(i2sTx, bufSalida, sizeof bufSalida, &n, 300) != ESP_OK ||
        i2s_channel_read(i2sRx, bufEntrada, sizeof bufEntrada, &n, 300) != ESP_OK) {
      erroresI2S = erroresI2S + 1;
      vTaskDelay(1);
      continue;
    }
    const bool captando = compuertaMic;
    if (captando && !captandoAntes) { hpX1 = 0; hpY1 = 0; xQueueReset(colaMic); }
    captandoAntes = captando;
    if (!captando) continue;
    BloqueMic b;
    for (int i = 0; i < BLOQUE; i++) {
      float x = (float)(bufEntrada[2 * i] >> 16);                  // canal izquierdo, 24 bits → 16 bits
      float y = x - hpX1 + 0.995f * hpY1; hpX1 = x; hpY1 = y;
      b.m[i] = (int16_t)fmaxf(-32768.f, fminf(32767.f, y));
    }
    if (xQueueSend(colaMic, &b, 0) != pdTRUE) bloquesPerdidos = bloquesPerdidos + 1;
  }
}

// ---------- plataforma: lo que la máquina le pide a la placa ----------

static uint8_t seqTx = 0;

class PlacaPlat : public maq::Plataforma {
 public:
  void enviar(uint8_t tipo, const uint8_t *payload, size_t largo) override {
    uint8_t buf[proto::MAX_TRAMA];
    size_t n = proto::codificar(tipo, seqTx++, payload, largo, buf, sizeof buf);
    if (n) Serial.write(buf, n);
  }
  void sonar(maq::Sonido s) override { uint8_t v = s; xQueueSend(colaSonidos, &v, 0); }
  void volumen(uint8_t pct) override { volumenPct = pct; }
  void capturar(bool activo) override { compuertaMic = activo; }
  void reproducir(const uint8_t *, size_t n) override { audioDescartado += n; }   // hito 5: cola hacia el DAC
  uint32_t memoriaLibre() override { return ESP.getFreeHeap(); }
  uint32_t audioDescartado = 0;
};

static PlacaPlat plat;
static maq::Maquina maquina(plat, MODULO_ID, V_MAYOR, V_MENOR, V_PARCHE);
static proto::Parser parser;
static MFRC522 lector(PIN_RC522_SS, PIN_RC522_RST);
static bool lectorOk = false;
static uint32_t tNfc = 0;

static void alRecibir(const proto::Trama &t, void *) { maquina.recibir(t, millis()); }

static void iniciarLector() {
  SPI.begin(PIN_SPI_SCK, PIN_SPI_MISO, PIN_SPI_MOSI, PIN_RC522_SS);
  lector.PCD_Init();
  byte v = lector.PCD_ReadRegister(MFRC522::VersionReg);
  lectorOk = (v != 0x00 && v != 0xFF);
  if (!lectorOk) maquina.falla(proto::P_NFC, 1, "RC522 no responde: revisa cables SPI y 3V3", false);
}

void setup() {
  // La SD comparte MISO con el lector: se deja deseleccionada desde el primer instante.
  pinMode(PIN_SD_CS, OUTPUT);
  digitalWrite(PIN_SD_CS, HIGH);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BOTON, INPUT_PULLUP);
  Serial.setRxBufferSize(4096);
  Serial.setTxBufferSize(2048);
  Serial.begin(921600);
  delay(200);

  iniciarLector();
  colaMic = xQueueCreate(6, sizeof(BloqueMic));
  colaSonidos = xQueueCreate(4, sizeof(uint8_t));
  if (!colaMic || !colaSonidos || !arrancarI2S()) {
    maquina.falla(proto::P_MIC, 3, "no arranca el I2S: revisa BCLK, WS, DIN y DOUT", true);
  } else {
    xTaskCreatePinnedToCore(tareaAudio, "audio", 4096, nullptr, 4, nullptr, 0);
  }
  enableLoopWDT();
  maquina.iniciar(millis());
}

static void atenderEnlace() {
  uint8_t b[256];
  int n;
  while ((n = Serial.available()) > 0) {
    n = Serial.readBytes(b, n > (int)sizeof b ? (int)sizeof b : n);
    parser.alimentar(b, (size_t)n, alRecibir, nullptr);
  }
}

static void atenderTarjeta(uint32_t ms) {
  if (!lectorOk || ms - tNfc < SONDEO_NFC_MS) return;
  tNfc = ms;
  if (!lector.PICC_IsNewCardPresent() || !lector.PICC_ReadCardSerial()) return;
  maquina.tarjeta(lector.uid.uidByte, lector.uid.size, ms);
  lector.PICC_HaltA();
  lector.PCD_StopCrypto1();
}

static void atenderMic(uint32_t ms) {
  BloqueMic b;
  while (xQueueReceive(colaMic, &b, 0) == pdTRUE) maquina.audioMic(b.m, BLOQUE, ms);
}

void loop() {
  feedLoopWDT();
  const uint32_t ms = millis();
  atenderEnlace();
  maquina.boton(digitalRead(PIN_BOTON) == LOW, ms);   // activo en bajo
  atenderTarjeta(ms);
  atenderMic(ms);
  maquina.paso(ms);
  digitalWrite(PIN_LED, maq::ledNivel(maquina.patronLed(), ms) ? HIGH : LOW);
  delay(1);
}
