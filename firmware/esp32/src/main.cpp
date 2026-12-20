// Firmware del módulo de cintura (hito 2): la máquina de estados (lib/maquina) conectada a la placa.
//   RC522 → TARJETA · botón → BOTON y captura de voz (solo apretado) · LED único · pitidos locales por el parlante.
// El enlace con el PC es el protocolo v1 (firmware/PROTOCOLO.md) por USB a 921.600 baudios. Por ese puerto NO se imprime texto:
// los diagnósticos van en tramas ERROR. La voz de respuesta (AUDIO del PC) llega al hito 5; hoy se descarta.
//
// Dos modos, con el mismo código de la máquina:
//   esp32dev     USB + puente del PC (el de siempre; queda como respaldo).
//   modulo_wifi  (-DENLACE_WIFI) la placa habla directo con el servidor del agente por wifi (lib/red_wifi). Las mismas tramas se
//                vuelven eventos JSON; el serie va a 115200 y SÍ imprime texto de diagnóstico. Si pasan 60 s sin lograr hablar con el
//                servidor, la placa se reinicia sola (lib/enlace_wifi/vigilante.h) y la placa amarilla muestra por qué.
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
#ifdef ENLACE_WIFI
#include "wifi_local.h"       // generado por pruebas/cargar_wifi.py desde firmware/.env.local (ignorado por git)
#include "red_wifi.h"
#include "vigilante.h"
#include <Preferences.h>
#include <freertos/stream_buffer.h>
#include "voz_sd.h"
#endif

static const char *MODULO_ID = "RAD-2";   // dispositivo de la obra ficticia A (software/agente/datos/obras-ficticias)
#if defined(ENLACE_WIFI) && defined(VERSION_PRUEBA_TEXTO)
// Solo compilaciones de prueba del OTA: ALERTIN_VERSION=0.1.1 pio run -e modulo_wifi (cargar_wifi.py). Sin esa variable manda la de abajo.
static const uint8_t V_MAYOR = VERSION_PRUEBA_MAYOR, V_MENOR = VERSION_PRUEBA_MENOR, V_PARCHE = VERSION_PRUEBA_PARCHE;
#define VERSION_TEXTO VERSION_PRUEBA_TEXTO
#else
static const uint8_t V_MAYOR = 0, V_MENOR = 1, V_PARCHE = 0;
#define VERSION_TEXTO "0.1.0"   // la misma que V_MAYOR.V_MENOR.V_PARCHE; la telemetría la manda como texto
#endif

#ifdef ENLACE_WIFI
static red::Red enlaceRed;
static Amarilla amarilla;
static ew::Vigilante vigilante;
static ew::ConfigRemota cfg;              // configuración remota (la guarda NVS: sobrevive a apagar la placa)
static uint32_t reinicioPedidoMs = 0;     // comando «reiniciar» aceptado: se reinicia en cuanto se informe el resultado
static vz::Captura capturaSD;             // la consulta en curso, en la MicroSD (no cabe en RAM)
static StreamBufferHandle_t sbDac = nullptr;   // PCM s16 de la respuesta que espera turno en el parlante (0,25 s)
static bool vozFalloLocal = false;        // la consulta no pudo salir (sin SD, muy corta…): suena el error y se cierra el turno de voz
static const size_t VOZ_MIN_BYTES = 8000;      // 0,25 s: lo mínimo que acepta el servidor
static void cargarConfig();
// La imagen nueva de un OTA arranca «a prueba» y la confirma la capa de red (lib/red_wifi): el core de Arduino NO la confirma solo.
extern "C" bool verifyRollbackLater() { return true; }
static void mostrarConfig();
// Memoria que sobrevive a ESP.restart() (no a cortar la energía: ahí la firma no coincide y se parte de cero).
static const uint32_t FIRMA_RTC = 0xA1E27117;
RTC_NOINIT_ATTR static uint32_t rtcFirma;
RTC_NOINIT_ATTR static uint32_t rtcReinicios;
#endif

static const uint32_t FS_HZ = 16000;         // PCM 16 kHz, 16 bits, mono (formato del protocolo)
static const int BLOQUE = 480;            // 30 ms: una trama AUDIO
// La voz de respuesta sale baja del servidor (TTS ~ -20 dBFS): se sube solo ella, no los pitidos. Se recorta en la mezcla, así que no desborda.
static const float REFUERZO_VOZ = 2.5f;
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
  sc.clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(FS_HZ);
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
    total = notas ? (uint32_t)notas[0].ms * FS_HZ / 1000 : 0;
  }
  int16_t siguiente() {
    if (!notas) return 0;
    while (k >= total) {                  // pasa a la nota que sigue
      if (++i >= n) { notas = nullptr; return 0; }
      k = 0; fase = 0; total = (uint32_t)notas[i].ms * FS_HZ / 1000;
    }
    const maq::Nota &nota = notas[i];
    float env = 1.f;
    const uint32_t rampa = FS_HZ / 200;
    if (k < rampa) env = (float)k / rampa; else if (total - k < rampa) env = (float)(total - k) / rampa;
    float a = 32767.f * 0.5f * (volumenPct / 100.f) * env;
    int16_t v = nota.hz ? (int16_t)(sinf((float)fase) * a) : 0;
    fase += 2.0 * M_PI * nota.hz / FS_HZ;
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
#ifdef ENLACE_WIFI
    int16_t voz[BLOQUE] = {0};                // respuesta de voz del servidor, si hay; el resto del bloque queda en silencio
    if (sbDac) {
      const size_t quiere = sizeof voz;
      size_t hay = xStreamBufferBytesAvailable(sbDac);
      if (hay > quiere) hay = quiere;
      hay &= ~(size_t)1;
      if (hay) xStreamBufferReceive(sbDac, voz, hay, 0);
    }
    const float ganancia = volumenPct / 100.f * REFUERZO_VOZ;
    for (int i = 0; i < BLOQUE; i++) {
      int32_t m = (int32_t)pitido.siguiente() + (int32_t)(voz[i] * ganancia);
      if (m > 32767) m = 32767; else if (m < -32768) m = -32768;
      const int32_t v = m << 16;
      bufSalida[2 * i] = v; bufSalida[2 * i + 1] = v;
    }
#else
    for (int i = 0; i < BLOQUE; i++) { int32_t v = (int32_t)pitido.siguiente() << 16; bufSalida[2 * i] = v; bufSalida[2 * i + 1] = v; }
#endif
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

#ifndef ENLACE_WIFI
static uint8_t seqTx = 0;
#endif

#ifdef ENLACE_WIFI
// Terminó la captura: la consulta está en la SD y se manda. Motivo 0 = soltó el botón, 1 = tope de 15 s (también se manda: son 15 s de voz válidos),
// 2 = error. Si no se puede mandar, SIEMPRE suena el error: la máquina ya está esperando respuesta y callar la deja 25 s colgada.
static void alTerminarCaptura(const uint8_t* payload, size_t largo) {
  const uint8_t motivo = largo >= 1 ? payload[0] : 2;
  const uint32_t bytes = capturaSD.cerrar();
  if (motivo >= 2 || vozFalloLocal || bytes < VOZ_MIN_BYTES) {
    Serial.printf("[VOZ] captura descartada: motivo %u, %u bytes%s\n", (unsigned)motivo, (unsigned)bytes, vozFalloLocal ? ", falla local" : "");
    capturaSD.borrar();
    vozFalloLocal = true;
    return;
  }
  if (!enlaceRed.pedirConsulta(vz::RUTA)) { Serial.println("[VOZ] la red sigue ocupada con la consulta anterior"); capturaSD.borrar(); vozFalloLocal = true; }
}
#endif

class PlacaPlat : public maq::Plataforma {
 public:
  void enviar(uint8_t tipo, const uint8_t *payload, size_t largo) override {
#ifdef ENLACE_WIFI
    if (tipo == proto::AUDIO) { capturaSD.escribir(payload, largo); return; }       // regla 8: solo llega mientras el botón está apretado
    if (tipo == proto::AUDIO_FIN) { alTerminarCaptura(payload, largo); return; }
    enlaceRed.encolarTrama(tipo, payload, largo);
#else
    uint8_t buf[proto::MAX_TRAMA];
    size_t n = proto::codificar(tipo, seqTx++, payload, largo, buf, sizeof buf);
    if (n) Serial.write(buf, n);
#endif
  }
  void sonar(maq::Sonido s) override { uint8_t v = s; xQueueSend(colaSonidos, &v, 0); }
  void volumen(uint8_t pct) override { volumenPct = pct; }
  void capturar(bool activo) override {
    compuertaMic = activo;
#ifdef ENLACE_WIFI
    if (activo) {
      for (int i = 0; i < 60 && enlaceRed.sdOcupada(); i++) delay(10);   // la red termina de leer la SD (cola o frases): ≤ 0,6 s
      if (!capturaSD.abrir()) vozFalloLocal = true;             // sin SD no hay consulta: se avisa al terminar, no se calla
      Serial.printf("[MEM] captura abierta: libre %u B, mayor bloque %u B\n", (unsigned)heap_caps_get_free_size(MALLOC_CAP_8BIT), (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_8BIT));
    }
#endif
  }
  void reproducir(const uint8_t *p, size_t n) override {
#ifdef ENLACE_WIFI
    if (sbDac && xStreamBufferSend(sbDac, p, n, 0) == n) return;
#endif
    audioDescartado += n;
  }
  uint32_t memoriaLibre() override { return heap_caps_get_free_size(MALLOC_CAP_8BIT); }
  uint32_t audioDescartado = 0;
};

static PlacaPlat plat;
static maq::Maquina maquina(plat, MODULO_ID, V_MAYOR, V_MENOR, V_PARCHE);
#ifndef ENLACE_WIFI
static proto::Parser parser;
#endif
static MFRC522 lector(PIN_RC522_SS, PIN_RC522_RST);
static bool lectorOk = false;
static uint32_t tNfc = 0;

#ifndef ENLACE_WIFI
static void alRecibir(const proto::Trama &t, void *) { maquina.recibir(t, millis()); }
#endif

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
#ifdef ENLACE_WIFI
  Serial.begin(115200);                  // aquí el serie NO es el enlace: solo diagnóstico para el monitor
  delay(200);
  Serial.println("\nAlertin · modulo por wifi v" VERSION_TEXTO);
  amarilla.iniciar();
  cargarConfig();
  mostrarConfig();
  if (rtcFirma != FIRMA_RTC) { rtcFirma = FIRMA_RTC; rtcReinicios = 0; }     // arranque en frío o basura: parte de cero
  if (rtcReinicios > 1000) rtcReinicios = 0;
  vigilante.arranque(millis(), (int)rtcReinicios);
  enlaceRed.foto.reiniciosSeguidos = vigilante.reiniciosSeguidos;
  if (vigilante.reiniciosSeguidos > 0)
    Serial.printf("[VIGILANTE] arranque tras %d reinicio(s) seguido(s) por falta de servidor\n", vigilante.reiniciosSeguidos);
  enlaceRed.foto.configVersion = (int32_t)cfg.version;
  enlaceRed.iniciar({WIFI_SSID, WIFI_CLAVE, SERVIDOR_URL, TOKEN_MODULO, SERVIDOR_CA_PEM, VERSION_TEXTO, &amarilla, OTA_CLAVE_PUBLICA,
#ifdef OTA_PRUEBA_NO_CONFIRMA
                      true
#else
                      false
#endif
                      }, cfg);
#else
  Serial.setRxBufferSize(4096);
  Serial.setTxBufferSize(2048);
  Serial.begin(921600);
  delay(200);
#endif

  iniciarLector();
#ifdef ENLACE_WIFI
  Serial.printf("[MEM] libre %u B (mayor bloque %u B) tras arrancar\n", (unsigned)heap_caps_get_free_size(MALLOC_CAP_8BIT), (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_8BIT));
  maquina.fijarEsperaPc(25000);            // por wifi la respuesta de voz tardó 5 a 12 s en las pruebas (subida + voz a texto + agente + texto a voz)
  pinMode(PIN_SD_CS, OUTPUT); digitalWrite(PIN_SD_CS, HIGH);
  sbDac = xStreamBufferCreate(8192, 1);       // 0,25 s: la memoria que sobra la necesita el TLS (https), que pide ~60 KB y bloques contiguos
  if (capturaSD.iniciar(SPI, PIN_SD_CS)) { amarilla.fijar("SD", "OK", "tarjeta montada"); Serial.printf("[SD] montada, %u MB\n", (unsigned)(SD.cardSize() >> 20)); enlaceRed.iniciarCola(); }
  else { amarilla.fijar("SD", "FALLA", "sin tarjeta o no monta"); maquina.falla(proto::P_SD, 1, "la MicroSD no monta: sin consulta por voz", false); }
#endif
  colaMic = xQueueCreate(8, sizeof(BloqueMic));               // 240 ms de margen (antes 12 = 360 ms): la memoria que sobra la necesita el TLS
  colaSonidos = xQueueCreate(4, sizeof(uint8_t));
  if (!colaMic || !colaSonidos || !arrancarI2S()) {
    maquina.falla(proto::P_MIC, 3, "no arranca el I2S: revisa BCLK, WS, DIN y DOUT", true);
  } else {
    xTaskCreatePinnedToCore(tareaAudio, "audio", 4096, nullptr, 4, nullptr, 0);
  }
  enableLoopWDT();
  maquina.iniciar(millis());
}

#ifndef ENLACE_WIFI
static void atenderEnlace() {
  uint8_t b[256];
  int n;
  while ((n = Serial.available()) > 0) {
    n = Serial.readBytes(b, n > (int)sizeof b ? (int)sizeof b : n);
    parser.alimentar(b, (size_t)n, alRecibir, nullptr);
  }
}
#endif

#ifdef ENLACE_WIFI
// ── configuración remota (la manda la plataforma web; ver docs/arquitectura/FIRMWARE-SERVIDOR.md) ──
static void mostrarConfig() {
  amarilla.fijar("CONFIG", cfg.version ? "OK" : "PEND", cfg.version ? "v" + String(cfg.version) + " vol " + String(cfg.volumenPct) + " plazo " + String(cfg.plazoReinicioS) : String("de fabrica"));
}

static void aplicarConfig() {
  if (cfg.version == 0) return;                          // nunca configurada: valen los valores de fábrica
  volumenPct = cfg.volumenPct;
  vigilante.fijarPlazoS(cfg.plazoReinicioS);
}

// Lo guardado se vuelve a validar: una flash dañada no puede dejar el volumen en 255 ni el plazo en 0.
static void cargarConfig() {
  Preferences p;
  if (!p.begin("alertin", true)) return;
  ew::ConfigRemota g;
  g.version = p.getUInt("cfgv", 0);
  g.volumenPct = p.getUChar("vol", 25);
  g.plazoReinicioS = p.getUInt("plz", 60);
  p.end();
  if (g.version > 0 && g.volumenPct <= ew::VOLUMEN_MAX && g.plazoReinicioS >= 30 && g.plazoReinicioS <= 600) cfg = g;
  aplicarConfig();
  Serial.printf("[CONFIG] v%u vol %u plazo %u s\n", (unsigned)cfg.version, cfg.volumenPct, (unsigned)cfg.plazoReinicioS);
}

static void guardarConfig() {
  Preferences p;
  if (!p.begin("alertin", false)) return;
  p.putUChar("vol", cfg.volumenPct);
  p.putUInt("plz", cfg.plazoReinicioS);
  p.putUInt("cfgv", cfg.version);                       // la versión va al final: si se corta la luz a mitad, queda la anterior
  p.end();
}

static bool ocupada() {
  const maq::Estado e = maquina.estado();
  return e == maq::CAPTANDO || e == maq::ESPERANDO || e == maq::HABLANDO;
}

// Comandos de la web. Lista cerrada (lib/enlace_wifi): LED, pitido, ping y reinicio. Nada de audio ni de radio.
// Voz: la respuesta del servidor sube de a 960 bytes a la máquina (que la reproduce y cambia de estado) a la velocidad del parlante.
static void atenderVoz(uint32_t ms) {
  static uint8_t trozo[proto::MAX_AUDIO];
  if (vozFalloLocal && maquina.estado() != maq::CAPTANDO) {   // consulta que no salió: error y fin del turno de voz (no a mitad de la captura)
    vozFalloLocal = false;
    uint8_t v = maq::S_ERROR; xQueueSend(colaSonidos, &v, 0);
    proto::Trama t{proto::AUDIO_FIN_BAJADA, 0, 0, nullptr};
    maquina.recibir(t, ms);
    return;
  }
  const uint8_t ev = enlaceRed.estadoVoz();
  if (ev == red::Red::V_NADA) return;
  while (xStreamBufferSpacesAvailable(sbDac) >= sizeof trozo) {
    const size_t n = enlaceRed.leerVoz(trozo, sizeof trozo);
    if (!n) break;
    proto::Trama t{proto::AUDIO_BAJADA, 0, (uint16_t)n, trozo};
    maquina.recibir(t, ms);
  }
  if (ev == red::Red::V_FALLA) {                            // nunca silencio: el servidor no contestó con voz
    uint8_t v = maq::S_ERROR; xQueueSend(colaSonidos, &v, 0);
    proto::Trama t{proto::AUDIO_FIN_BAJADA, 0, 0, nullptr};
    maquina.recibir(t, ms);
    enlaceRed.vozListo();
  } else if (ev == red::Red::V_FIN && !enlaceRed.vozSinLeer() && xStreamBufferIsEmpty(sbDac)) {
    proto::Trama t{proto::AUDIO_FIN_BAJADA, 0, 0, nullptr};
    maquina.recibir(t, ms);
    enlaceRed.vozListo();
  }
}

static void atenderComandos(uint32_t ms) {
  ew::ConfigRemota nueva;
  if (enlaceRed.sacarConfig(nueva)) {
    cfg = nueva;
    aplicarConfig();
    guardarConfig();
    enlaceRed.foto.configVersion = (int32_t)cfg.version;   // recién ahora se confirma a la web
    mostrarConfig();
    Serial.printf("[CONFIG] aplicada v%u vol %u plazo %u s\n", (unsigned)cfg.version, cfg.volumenPct, (unsigned)cfg.plazoReinicioS);
  }
  static char vistos[8][17];                              // ids ya ejecutados: un comando repetido no se ejecuta dos veces
  static uint8_t siguiente = 0;
  ew::Comando c;
  while (enlaceRed.sacarComando(c)) {
    bool repetido = false;
    for (auto& v : vistos) if (!strcmp(v, c.id)) repetido = true;
    if (repetido) continue;
    strlcpy(vistos[siguiente++ & 7], c.id, sizeof vistos[0]);
    Serial.printf("[CMD] %s tipo %u param %u\n", c.id, c.tipo, c.param);
    ew::Salida s;
    switch (c.tipo) {
      case ew::CMD_PING: enlaceRed.adelantarTelemetria(); enlaceRed.informarResultado(c.id, true, nullptr); break;
      case ew::CMD_LED: case ew::CMD_SONIDO:
        if (ew::tramaDeComando(c, s)) { proto::Trama t{s.tipo, 0, s.largo, s.payload}; maquina.recibir(t, ms); enlaceRed.informarResultado(c.id, true, nullptr); }
        else enlaceRed.informarResultado(c.id, false, "parametro");
        break;
      case ew::CMD_REINICIAR:
        if (ocupada() || enlaceRed.otaEnCurso()) enlaceRed.informarResultado(c.id, false, "ocupado");
        else { enlaceRed.informarResultado(c.id, true, nullptr); reinicioPedidoMs = ms ? ms : 1; }
        break;
      default: enlaceRed.informarResultado(c.id, false, "no entiendo"); break;
    }
  }
  // El reinicio pedido espera a que el resultado llegue a la web (o 8 s) y a que la máquina siga en reposo.
  if (reinicioPedidoMs && !ocupada() && (enlaceRed.resultadosPendientes() == 0 || ms - reinicioPedidoMs > 8000)) {
    Serial.println("[CMD] reiniciando por pedido de la web");
    amarilla.avisar("AD|SERVIDOR|AVISO|reinicio pedido por la web");
    rtcReinicios = 0;                                    // no es una falla de conexión: no cuenta para el plazo largo
    Serial.flush();
    delay(300);
    ESP.restart();
  }
}

// ── registro de tarjetas por la consola: UID, hora y la persona que el servidor le asigna ──
// El UID es el REAL de la tarjeta (solo sale por este puerto, nunca al repo): no pegues este registro en chats ni issues públicos.
static char uidLog[21] = {0}, horaLog[26] = {0};
static bool esperaRol = false;
static uint32_t tEsperaRol = 0;
static const uint32_t ESPERA_ROL_MS = 6000;

static void horaLocal(char* salida, size_t cap) {
  const time_t t = time(nullptr);
  if (t < 1700000000) { snprintf(salida, cap, "sin hora (+%us)", (unsigned)(millis() / 1000)); return; }
  struct tm l;
  localtime_r(&t, &l);
  strftime(salida, cap, "%d-%m-%Y %H:%M:%S", &l);
}

static void registrarTarjeta(const uint8_t* uid, size_t n, uint32_t ms) {
  static uint8_t ultimo[10] = {0};
  static size_t ultimoN = 0;
  static uint32_t tVista = 0;
  const bool igual = n == ultimoN && !memcmp(ultimo, uid, n);
  const bool pegada = igual && (uint32_t)(ms - tVista) < 3000;     // la misma tarjeta sigue apoyada en el lector: no se repite la línea
  tVista = ms;
  if (pegada) return;
  memcpy(ultimo, uid, n);
  ultimoN = n;
  for (size_t i = 0; i < n; i++) snprintf(uidLog + 2 * i, 3, "%02X", uid[i]);
  horaLocal(horaLog, sizeof horaLog);
  if (enlaceRed.wifiArriba()) {
    Serial.printf("[TARJETA] %s · %s · consultando al servidor...\n", uidLog, horaLog);
    esperaRol = true;
    tEsperaRol = ms ? ms : 1;
  } else {
    Serial.printf("[TARJETA] %s · %s · sin servidor: se acepta localmente, persona sin verificar\n", uidLog, horaLog);
    esperaRol = false;
  }
}

static void registrarRol(const uint8_t* payload, size_t largo) {
  if (!esperaRol) return;
  esperaRol = false;
  ew::RolLeido r;
  if (!ew::leerRol(payload, largo, r)) { Serial.printf("[TARJETA] %s · %s · respuesta del servidor ilegible\n", uidLog, horaLog); return; }
  if (r.permitido) Serial.printf("[TARJETA] %s · %s · %s · %s · ACEPTADA\n", uidLog, horaLog, r.nombre[0] ? r.nombre : "(sin nombre)", r.cargo[0] ? r.cargo : "(sin cargo)");
  else Serial.printf("[TARJETA] %s · %s · RECHAZADA (tarjeta desconocida, revocada o de otro modulo)\n", uidLog, horaLog);
}

static void vigilarRol(uint32_t ms) {
  if (esperaRol && ms - tEsperaRol > ESPERA_ROL_MS) {
    esperaRol = false;
    Serial.printf("[TARJETA] %s · %s · el servidor no respondio en %u s\n", uidLog, horaLog, (unsigned)(ESPERA_ROL_MS / 1000));
  }
}

// Lo que contestó el servidor llega como tramas ya traducidas; cada respuesta suya también prueba que el enlace vive.
static void atenderRed(uint32_t ms) {
  static uint32_t okVisto = 0;
  const uint32_t ok = enlaceRed.okCuenta();
  if (ok != okVisto) {
    okVisto = ok;
    vigilante.bien(ms);
    rtcReinicios = 0;
    enlaceRed.foto.reiniciosSeguidos = 0;
    maquina.vivo(ms);
  }
  ew::Salida s;
  while (enlaceRed.sacarSalida(s)) {
    proto::Trama t{s.tipo, 0, s.largo, s.payload};
    if (s.tipo == proto::ROL) registrarRol(s.payload, s.largo);
    maquina.recibir(t, ms);
  }
  vigilarRol(ms);
  enlaceRed.foto.maquina = maquina.estado();
  enlaceRed.foto.led = maquina.patronLed();
  enlaceRed.foto.boton = digitalRead(PIN_BOTON) == LOW;
  enlaceRed.fijarReposo((maquina.estado() == maq::REPOSO || maquina.estado() == maq::CON_TARJETA) && !enlaceRed.foto.boton);
  // Sin wifi no hay quien acepte la tarjeta: tras 3 s se acepta localmente (la máquina espera 30 s si solo calla el servidor).
  static uint32_t tSinWifi = 0;
  if (enlaceRed.wifiArriba()) tSinWifi = 0;
  else if (!tSinWifi) tSinWifi = ms ? ms : 1;
  else if (ms - tSinWifi >= 3000) maquina.forzarLocal();
}

// Sin servidor por demasiado tiempo: avisa a la amarilla y reinicia. Nunca a mitad de una consulta (captando, esperando o hablando) ni con consultas en la cola sin red:
// espera a que la máquina vuelva a reposo. El contador queda en la memoria RTC y se ve como «R1», «R2»… en la línea WIFI.
static void vigilarConexion(uint32_t ms) {
  if (!vigilante.debeReiniciar(ms)) return;
  const maq::Estado e = maquina.estado();
  if (e == maq::CAPTANDO || e == maq::ESPERANDO || e == maq::HABLANDO) return;
  if (enlaceRed.otaEnCurso()) return;       // la tarea de red está descargando una actualización: no habla con el servidor y no es una falla
  // Reiniciar borra la cola sin red (su clave vive en RAM): con consultas guardadas se espera. Vencen solas a los 10 min, así que la espera tiene tope.
  if (enlaceRed.consultasEnCola()) return;
  Serial.printf("[VIGILANTE] %u s sin hablar con el servidor (plazo %u s): reinicio #%d\n", (unsigned)(vigilante.sinExitoMs(ms) / 1000),
                (unsigned)(vigilante.plazoMs() / 1000), vigilante.reiniciosSeguidos + 1);
  amarilla.avisar("AD|SERVIDOR|FALLA|reiniciando: sin servidor");
  amarilla.avisar("AD|WIFI|AVISO|reinicio R" + String(vigilante.reiniciosSeguidos + 1));
  rtcReinicios = vigilante.reiniciosSeguidos + 1;
  Serial.flush();
  delay(300);
  ESP.restart();
}
#endif

static void atenderTarjeta(uint32_t ms) {
#ifdef ENLACE_WIFI
  if (enlaceRed.sdOcupada()) return;       // la red lee la SD por el mismo bus SPI
#endif
  if (!lectorOk || ms - tNfc < SONDEO_NFC_MS) return;
  tNfc = ms;
  if (!lector.PICC_IsNewCardPresent() || !lector.PICC_ReadCardSerial()) return;
#ifdef ENLACE_WIFI
  enlaceRed.tarjetaPresentada(lector.uid.uidByte, lector.uid.size);    // otra tarjeta borra la cola sin red de la anterior
  registrarTarjeta(lector.uid.uidByte, lector.uid.size, ms);
#endif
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
#ifdef ENLACE_WIFI
  atenderRed(ms);
  atenderComandos(ms);
  atenderVoz(ms);
  vigilarConexion(ms);
  amarilla.paso(ms);
#else
  atenderEnlace();
#endif
  maquina.boton(digitalRead(PIN_BOTON) == LOW, ms);   // activo en bajo
  atenderTarjeta(ms);
  atenderMic(ms);
  maquina.paso(ms);
  digitalWrite(PIN_LED, maq::ledNivel(maquina.patronLed(), ms) ? HIGH : LOW);
  delay(1);
}
