// F0: prueba de vida del módulo. LED, botón y UID del RC522 por serie, en líneas JSON del protocolo v0.
// Provisional: el protocolo v1 (tramas con CRC) reemplaza esta salida en la fase F1.
#include <Arduino.h>
#include <SPI.h>
#include <MFRC522.h>
#include "pines.h"

static const char *MODULO_ID = "RAD-2";   // dispositivo de la obra ficticia A (software/agente/datos/obras-ficticias)
static const uint32_t REBOTE_MS = 30;
static const uint32_t MISMA_TARJETA_MS = 1500;

static MFRC522 lector(PIN_RC522_SS, PIN_RC522_RST);
static bool lectorOk = false;

static bool botonApretado = false, botonCrudo = false;
static uint32_t botonCambio = 0, ultimoLed = 0, ultimaTarjeta = 0, ultimoEstado = 0;
static String ultimoUid;

static void linea(const char *json) { Serial.println(json); }

static void reportarError(const char *pieza, const char *detalle) {
  Serial.printf("{\"tipo\":\"error\",\"pieza\":\"%s\",\"detalle\":\"%s\"}\n", pieza, detalle);
}

static void iniciarLector() {
  SPI.begin(PIN_SPI_SCK, PIN_SPI_MISO, PIN_SPI_MOSI, PIN_RC522_SS);
  lector.PCD_Init();
  byte v = lector.PCD_ReadRegister(MFRC522::VersionReg);
  lectorOk = (v != 0x00 && v != 0xFF);
  if (!lectorOk) reportarError("nfc", "RC522 no responde (revisa cables SPI y 3V3)");
}

void setup() {
  // La SD comparte MISO con el lector: se deja deseleccionada desde el primer instante.
  pinMode(PIN_SD_CS, OUTPUT);
  digitalWrite(PIN_SD_CS, HIGH);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BOTON, INPUT_PULLUP);
  Serial.begin(921600);
  delay(200);
  iniciarLector();
  Serial.printf("{\"tipo\":\"hola\",\"modulo\":\"%s\",\"version\":\"f0\"}\n", MODULO_ID);
}

static void atenderBoton() {
  bool crudo = (digitalRead(PIN_BOTON) == LOW);   // activo en bajo
  if (crudo != botonCrudo) { botonCrudo = crudo; botonCambio = millis(); }
  if (millis() - botonCambio >= REBOTE_MS && botonCrudo != botonApretado) {
    botonApretado = botonCrudo;
    Serial.printf("{\"tipo\":\"boton\",\"boton\":\"consulta\",\"estado\":\"%s\"}\n", botonApretado ? "apretado" : "suelto");
  }
}

static void atenderTarjeta() {
  if (!lectorOk) return;
  if (!lector.PICC_IsNewCardPresent() || !lector.PICC_ReadCardSerial()) return;
  String uid;
  for (byte i = 0; i < lector.uid.size; i++) { if (lector.uid.uidByte[i] < 0x10) uid += '0'; uid += String(lector.uid.uidByte[i], HEX); }
  uid.toUpperCase();
  if (uid != ultimoUid || millis() - ultimaTarjeta > MISMA_TARJETA_MS) {
    Serial.printf("{\"tipo\":\"tarjeta\",\"uid\":\"%s\"}\n", uid.c_str());
  }
  ultimoUid = uid; ultimaTarjeta = millis();
  lector.PICC_HaltA();
  lector.PCD_StopCrypto1();
}

static void atenderLed() {
  // F0: parpadeo lento = vivo; fijo mientras se aprieta el botón.
  if (botonApretado) { digitalWrite(PIN_LED, HIGH); return; }
  if (millis() - ultimoLed >= 500) { ultimoLed = millis(); digitalWrite(PIN_LED, !digitalRead(PIN_LED)); }
}

void loop() {
  atenderBoton();
  atenderTarjeta();
  atenderLed();
  if (millis() - ultimoEstado >= 5000) {
    ultimoEstado = millis();
    Serial.printf("{\"tipo\":\"estado\",\"heap\":%u,\"uptime_s\":%lu}\n", ESP.getFreeHeap(), (unsigned long)(millis() / 1000));
  }
}
