// PRUEBA DE WIFI: ¿la placa llega al servidor del PC por wifi, de forma estable, y puede mandarle un .wav completo?
// No usa USB para los datos (el cable solo da energía y sirve para grabar), ni micrófono, ni parlante, ni lector de tarjetas.
//
// Qué hace, contra firmware/puente/servidor_prueba_wifi.py corriendo en el PC:
//   1. Se conecta al wifi de firmware/.env.local (2,4 GHz) y avisa por qué falla si no puede.
//   2. Busca el servidor: pregunta «ALERTIN?» por UDP (puerto 5001) y el PC contesta su IP. Si no contesta, usa SERVIDOR_IP del .env.local.
//   3. Cada 2 s: GET /ping?n=..&rssi=..&up=.. y mide cuánto tarda. Lleva la cuenta de los últimos 20 (perdidos, tiempo).
//   4. Si pasan 60 s sin lograr un ping bueno (el celular se alejó, el wifi se colgó, el PC se cerró...), la placa se REINICIA sola.
//      Tras 5 reinicios seguidos sin éxito espera 5 min en vez de 60 s, para no reiniciar en bucle. Cualquier ping bueno borra la cuenta.
//      En la amarilla, «R2» al final de la línea WIFI = la placa se reinició sola 2 veces seguidas sin lograr hablar con el servidor.
//   5. Al primer ping bueno, cada 60 s y al apretar el botón CONSULTA (D27): POST /wav con un .wav de 1 s (16 kHz, 16 bits, mono, 500 Hz,
//      32.044 bytes). El PC revisa la cabecera y los datos y contesta con el CRC32 que calculó; la placa lo compara con el suyo.
//      Si coinciden, los 32.044 bytes llegaron idénticos.
//
// Placa amarilla (pantalla): D32 de esta placa -> IO27 del CN1 de la amarilla, y GND con GND. Recibe líneas «AD|CLAVE|ESTADO|detalle» a
// 115200. Usa solo las claves WIFI y SERVIDOR: OK, AVISO, FALLA o PEND. El detalle va en ASCII, de 40 caracteres o menos.
// El monitor serie (115200) muestra lo mismo para depurar, pero la prueba no depende de él.
#include <Arduino.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <WiFiUdp.h>
#include <stdio.h>
#include "pines.h"
#include "prueba_wifi.h"
#include "wifi_local.h"        // generado por cargar_wifi.py desde firmware/.env.local (ignorado por git)

static const int PIN_TX_AMARILLA = 32;
static const uint16_t PUERTO_HTTP = 5000, PUERTO_DESCUBRIMIENTO = 5001, PUERTO_LOCAL_UDP = 5002;
static const uint32_t PERIODO_PING_MS = 2000, PERIODO_WAV_MS = 60000, REINTENTO_WIFI_MS = 15000, MUESTRA_MOTIVO_MS = 8000;

HardwareSerial Amarilla(2);

// Memoria que sobrevive a ESP.restart() (no a cortar la energía: ahí viene con basura y la «firma» no coincide).
static const uint32_t FIRMA_RTC = 0xA1E27117;
RTC_NOINIT_ATTR static uint32_t rtcFirma;
RTC_NOINIT_ATTR static uint32_t rtcReinicios;
static pw::Vigilante vigilante;
static String sufijoReinicios() { return vigilante.reiniciosSeguidos > 0 ? " R" + String(vigilante.reiniciosSeguidos) : String(); }

// ── Estado que se muestra en la amarilla (se reenvía cada 3 s por si ella se reinicia) ─────────────
enum { K_WIFI, K_SERVIDOR, N_CLAVES };
static const char* CLAVE[N_CLAVES] = {"WIFI", "SERVIDOR"};
static String est[N_CLAVES], det[N_CLAVES];

static void fijar(int i, const String& e, const String& d) {
  if (est[i] == e && det[i] == d) return;
  est[i] = e; det[i] = d;
  String l = "AD|" + String(CLAVE[i]) + "|" + e + "|" + d;
  Amarilla.println(l);
  Serial.println("-> " + l);
}
static void reenviarTodo() {
  for (int i = 0; i < N_CLAVES; i++)
    if (est[i].length()) Amarilla.println("AD|" + String(CLAVE[i]) + "|" + est[i] + "|" + det[i]);
}

// ── Wifi ───────────────────────────────────────────────────────────────────────────────────────
static volatile uint8_t motivoDesconexion = 0;
static uint32_t tIntentoWifi = 0, tRevisionWifi = 0;

static String textoMotivo(uint8_t r) {
  switch (r) {
    case 201: return "no ve la red (2,4 GHz?)";
    case 202: case 15: case 204: case 2: return "clave mala?";
    case 203: case 205: return "la red la rechaza";
    case 0: return "sin respuesta";
    default: return "motivo " + String(r);
  }
}

static void conectarWifi() {
  motivoDesconexion = 0;
  WiFi.disconnect(true);
  delay(100);
  WiFi.begin(WIFI_SSID, WIFI_CLAVE);
  tIntentoWifi = millis();
}

static void revisarWifi() {
  if (millis() - tRevisionWifi < 1000) return;
  tRevisionWifi = millis();
  if (strlen(WIFI_SSID) == 0) { fijar(K_WIFI, "FALLA", "sin wifi en .env.local"); return; }
  if (WiFi.status() == WL_CONNECTED) {
    fijar(K_WIFI, "OK", WiFi.localIP().toString() + " " + String(WiFi.RSSI()) + " dBm" + sufijoReinicios());
    return;
  }
  uint32_t desde = millis() - tIntentoWifi;
  if (desde > MUESTRA_MOTIVO_MS) fijar(K_WIFI, "FALLA", textoMotivo(motivoDesconexion));
  else fijar(K_WIFI, "PEND", "conectando a " + String(WIFI_SSID));
  if (desde > REINTENTO_WIFI_MS) { Serial.println("[WIFI] reintentando"); conectarWifi(); }
}

// ── Servidor ───────────────────────────────────────────────────────────────────────────────────
static String servidorIp;
static pw::Ventana ventana;
static pw::Wav wavEstado = pw::Wav::NADA;
static uint32_t wavMs = 0, tPing = 0, tWav = 0, tBusqueda = 0, pingN = 0;
static int ultimoCodigo = 0;
static bool wavPedido = true;           // el primero se hace en cuanto haya un ping bueno
static uint32_t tBoton = 0;
static bool botonAntes = false;

static String url(const String& ruta) { return "http://" + servidorIp + ":" + String(PUERTO_HTTP) + ruta; }

// Pregunta por la red dónde está el PC (servidor_prueba_wifi.py contesta «ALERTIN:<ip>» al UDP 5001).
static bool buscarServidor() {
  WiFiUDP udp;
  udp.begin(PUERTO_LOCAL_UDP);
  for (int intento = 0; intento < 3; intento++) {
    for (int dir = 0; dir < 2; dir++) {                   // difusión general y la de esta red
      udp.beginPacket(dir == 0 ? IPAddress(255, 255, 255, 255) : WiFi.broadcastIP(), PUERTO_DESCUBRIMIENTO);
      udp.print("ALERTIN?");
      udp.endPacket();
    }
    uint32_t t0 = millis();
    while (millis() - t0 < 700) {
      if (udp.parsePacket()) {
        char b[48]; int n = udp.read(b, sizeof(b) - 1); b[n > 0 ? n : 0] = 0;
        if (strncmp(b, "ALERTIN:", 8) == 0) {
          servidorIp = udp.remoteIP().toString();         // la IP desde la que contestó, no la que dice el texto
          Serial.println("[SERVIDOR] encontrado por UDP: " + servidorIp);
          udp.stop();
          return true;
        }
      }
      delay(10);
    }
  }
  udp.stop();
  return false;
}

static bool hacerPing() {
  HTTPClient http;
  http.setConnectTimeout(2000);
  http.setTimeout(2000);
  char q[72];
  snprintf(q, sizeof q, "/ping?n=%u&rssi=%d&up=%u", (unsigned)++pingN, (int)WiFi.RSSI(), (unsigned)(millis() / 1000));
  http.begin(url(q));
  uint32_t t0 = millis();
  int cod = http.GET();
  bool ok = cod == 200 && http.getString().indexOf("alertin ok") >= 0;
  uint32_t ms = millis() - t0;
  http.end();
  ultimoCodigo = cod;
  ventana.registrar(ok, ms);
  if (ok) { vigilante.bien(millis()); rtcReinicios = 0; }
  Serial.printf("[PING] #%u %s %ums (codigo %d) perdidos %d/%d prom %ums max %ums\n", (unsigned)pingN, ok ? "OK" : "FALLA", (unsigned)ms, cod,
                ventana.perdidos(), ventana.total(), (unsigned)ventana.promedioMs(), (unsigned)ventana.maximoMs());
  return ok;
}

static void hacerWav() {
  uint8_t* w = (uint8_t*)malloc(pw::WAV_BYTES);
  if (!w) { Serial.println("[WAV] sin memoria"); wavEstado = pw::Wav::SIN_RESPUESTA; return; }
  pw::construirWav(w, pw::WAV_BYTES);
  uint32_t nuestro = pw::crc32(w, pw::WAV_BYTES);
  HTTPClient http;
  http.setConnectTimeout(2000);
  http.setTimeout(5000);
  http.begin(url("/wav"));
  http.addHeader("Content-Type", "audio/wav");
  uint32_t t0 = millis();
  int cod = http.POST(w, pw::WAV_BYTES);
  String r = cod > 0 ? http.getString() : String();
  wavMs = millis() - t0;
  http.end();
  free(w);
  char esperado[16];
  snprintf(esperado, sizeof esperado, "crc %08x", (unsigned)nuestro);
  if (cod <= 0) wavEstado = pw::Wav::SIN_RESPUESTA;
  else if (cod != 200 || !r.startsWith("wav ok")) wavEstado = pw::Wav::RECHAZADO;
  else if (r.indexOf(esperado) < 0) wavEstado = pw::Wav::CRC_DISTINTO;
  else wavEstado = pw::Wav::OK;
  Serial.printf("[WAV] %u bytes, codigo %d, %ums, nuestro %s\n      el PC dijo: %s\n", (unsigned)pw::WAV_BYTES, cod, (unsigned)wavMs, esperado, r.c_str());
}

static void mostrarServidor() {
  char d[48];
  pw::detalleServidor(d, sizeof d, ventana, wavEstado, wavMs, ultimoCodigo);
  fijar(K_SERVIDOR, pw::estadoServidor(ventana, wavEstado), d);
}

static void revisarServidor() {
  if (WiFi.status() != WL_CONNECTED) { fijar(K_SERVIDOR, "PEND", "esperando el wifi"); return; }
  uint32_t ahora = millis();
  if (servidorIp.length() == 0) {
    if (ahora - tBusqueda < 5000 && tBusqueda != 0) return;
    tBusqueda = ahora;
    fijar(K_SERVIDOR, "PEND", "buscando el servidor");
    if (!buscarServidor()) {
      if (strlen(SERVIDOR_IP_RESPALDO)) { servidorIp = SERVIDOR_IP_RESPALDO; Serial.println("[SERVIDOR] sin respuesta UDP; uso SERVIDOR_IP: " + servidorIp); }
      else { fijar(K_SERVIDOR, "FALLA", "no encuentro el servidor"); return; }
    }
  }
  if (ahora - tPing < PERIODO_PING_MS) return;
  tPing = ahora;
  bool ok = hacerPing();
  if (ventana.seguidosFallidos >= 3) { Serial.println("[SERVIDOR] 3 pings seguidos sin respuesta: lo busco de nuevo"); servidorIp = ""; tBusqueda = 0; }
  else if (ok && (wavPedido || ahora - tWav >= PERIODO_WAV_MS)) {
    wavPedido = false;
    tWav = millis();
    hacerWav();
  }
  mostrarServidor();
}

// Si lleva demasiado sin lograr hablar con el servidor, avisa a la amarilla y se reinicia. El contador queda en la memoria RTC.
static void vigilarConexion() {
  uint32_t ahora = millis();
  if (!vigilante.debeReiniciar(ahora)) return;
  Serial.printf("[VIGILANTE] %u s sin un ping bueno (plazo %u s): reinicio #%d\n", (unsigned)(vigilante.sinExitoMs(ahora) / 1000),
                (unsigned)(vigilante.plazoMs() / 1000), vigilante.reiniciosSeguidos + 1);
  Amarilla.println("AD|SERVIDOR|FALLA|reiniciando: sin servidor");
  Amarilla.println("AD|WIFI|AVISO|reinicio R" + String(vigilante.reiniciosSeguidos + 1));
  rtcReinicios = vigilante.reiniciosSeguidos + 1;
  Amarilla.flush();
  Serial.flush();
  delay(300);
  ESP.restart();
}

static void revisarBoton() {
  bool ap = digitalRead(PIN_BOTON) == LOW;
  if (ap == botonAntes || millis() - tBoton < 40) return;
  tBoton = millis();
  botonAntes = ap;
  if (ap) { wavPedido = true; Serial.println("[BOTON] pidió repetir el .wav"); }
}

void setup() {
  Serial.begin(115200);
  Amarilla.begin(115200, SERIAL_8N1, -1, PIN_TX_AMARILLA);
  pinMode(PIN_BOTON, INPUT_PULLUP);
  delay(300);
  Serial.println("\nAlertin · prueba de wifi");
  if (rtcFirma != FIRMA_RTC) { rtcFirma = FIRMA_RTC; rtcReinicios = 0; }      // arranque en frío o basura: parte de cero
  if (rtcReinicios > 1000) rtcReinicios = 0;
  vigilante.arranque(millis(), (int)rtcReinicios);
  if (vigilante.reiniciosSeguidos > 0)
    Serial.printf("[VIGILANTE] arranque tras %d reinicio(s) seguido(s) por falta de servidor\n", vigilante.reiniciosSeguidos);
  Amarilla.println("AD|INICIO");
  fijar(K_SERVIDOR, "PEND", "esperando el wifi");
  if (strlen(WIFI_SSID) == 0) { fijar(K_WIFI, "FALLA", "sin wifi en .env.local"); return; }

  WiFi.mode(WIFI_STA);
  WiFi.persistent(false);
  WiFi.setAutoReconnect(true);
  WiFi.onEvent([](arduino_event_id_t, arduino_event_info_t info) { motivoDesconexion = info.wifi_sta_disconnected.reason; }, ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  Serial.println("[WIFI] redes que ve la placa (solo 2,4 GHz):");
  int n = WiFi.scanNetworks();
  bool laVe = false;
  for (int i = 0; i < n; i++) {
    Serial.printf("   %-32s %4d dBm  canal %d\n", WiFi.SSID(i).c_str(), (int)WiFi.RSSI(i), (int)WiFi.channel(i));
    if (WiFi.SSID(i) == WIFI_SSID) laVe = true;
  }
  if (n <= 0) Serial.println("   (ninguna)");
  Serial.println(laVe ? "[WIFI] si ve tu red" : "[WIFI] NO ve tu red: revisa el nombre exacto o que tenga banda de 2,4 GHz");
  if (!laVe) fijar(K_WIFI, "FALLA", "no ve la red (2,4 GHz?)");
  conectarWifi();
}

void loop() {
  uint32_t ahora = millis();
  static uint32_t tVivo = 0, tRepetir = 0;
  if (ahora - tVivo >= 1000) { tVivo = ahora; Amarilla.println("AD|VIVO"); }
  if (ahora - tRepetir >= 3000) { tRepetir = ahora; reenviarTodo(); }
  if (strlen(WIFI_SSID) == 0) { revisarWifi(); delay(10); return; }
  revisarWifi();
  revisarServidor();
  vigilarConexion();
  revisarBoton();
  delay(5);
}
