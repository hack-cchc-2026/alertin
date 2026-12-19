// PRUEBA DE ENLACE USB: ¿el cable y el CH340 aguantan tramas binarias a 921.600 baudios, en los dos sentidos, sin perder nada?
// No usa micrófono, parlante, botón ni LED. Solo la placa por USB.
//
// Con el PC corriendo  python3 -I firmware/puente/probar_enlace.py  :
//   - PING del PC          → la placa empieza a mandar AUDIO (960 bytes, uno cada 30 ms = 32 KB/s) con un contador adentro.
//   - AUDIO_BAJADA del PC  → la placa cuenta los que llegan y busca huecos en su contador.
//   - cada 1 s la placa manda un ERROR (pieza «enlace», código 0) con sus cifras: rx, huecos, crc, descartados, tx y el peor
//     tiempo de una vuelta del loop. Los diagnósticos van en ERROR porque el protocolo prohíbe imprimir texto por este puerto.
//   - AUDIO_FIN_BAJADA     → la placa deja de mandar y entrega el informe final.
// Si el PC no manda nada, solo manda HOLA al arrancar y se queda callada.
#include <Arduino.h>
#include <stdio.h>
#include <string.h>
#include "pines.h"
#include "protocolo.h"

static const uint8_t V_MAYOR = 0, V_MENOR = 1, V_PARCHE = 0;
static const uint32_t PERIODO_AUDIO_MS = 30;     // 960 bytes de PCM = 480 muestras = 30 ms a 16 kHz
static const uint32_t PERIODO_INFORME_MS = 1000;

static proto::Parser parser;
static uint8_t seqTx = 0;
static bool transmitiendo = false;
static uint32_t contadorTx = 0, tramasTx = 0;
static uint32_t rx = 0, huecos = 0, siguienteRx = 0, rxVisto = 0;
static uint32_t peorLoopUs = 0;
static uint32_t tAudio = 0, tInforme = 0, tLoopAnterior = 0;
static bool finPedido = false;

static void enviar(uint8_t tipo, const uint8_t* payload, size_t largo) {
  uint8_t buf[proto::MAX_TRAMA];
  size_t n = proto::codificar(tipo, seqTx++, payload, largo, buf, sizeof buf);
  if (n) Serial.write(buf, n);
}

static void hola() {
  uint8_t p[6 + 5] = {proto::VERSION_PROTO, V_MAYOR, V_MENOR, V_PARCHE, 0xFF, 0xFF, 'R', 'A', 'D', '-', '2'};
  enviar(proto::HOLA, p, sizeof p);
}

static void informe() {
  char t[100];
  int n = snprintf(t, sizeof t, "rx=%lu huecos=%lu crc=%lu desc=%lu tx=%lu lazo_max_us=%lu",
                   (unsigned long)rx, (unsigned long)huecos, (unsigned long)parser.crcMalos(),
                   (unsigned long)parser.descartados(), (unsigned long)tramasTx, (unsigned long)peorLoopUs);
  uint8_t p[2 + sizeof t] = {proto::P_ENLACE, 0};
  memcpy(p + 2, t, n);
  enviar(proto::ERROR, p, 2 + n);
}

static void alRecibir(const proto::Trama& t, void*) {
  switch (t.tipo) {
    case proto::PING:
      contadorTx = tramasTx = rx = huecos = rxVisto = 0; siguienteRx = 0; peorLoopUs = 0;
      finPedido = false; transmitiendo = true; tAudio = tInforme = millis();
      break;
    case proto::AUDIO_BAJADA:
      if (t.largo >= 4) {
        uint32_t c = t.payload[0] | (t.payload[1] << 8) | (t.payload[2] << 16) | ((uint32_t)t.payload[3] << 24);
        if (rxVisto && c != siguienteRx) huecos += (c > siguienteRx) ? (c - siguienteRx) : 1;
        rxVisto = 1; siguienteRx = c + 1; rx++;
      }
      break;
    case proto::AUDIO_FIN_BAJADA: finPedido = true; break;
    default: break;
  }
}

void setup() {
  pinMode(PIN_SD_CS, OUTPUT); digitalWrite(PIN_SD_CS, HIGH);   // la SD comparte bus con el lector: queda deseleccionada
  Serial.setRxBufferSize(4096);
  Serial.setTxBufferSize(2048);
  Serial.begin(921600);
  delay(300);
  hola();
  tLoopAnterior = micros();
}

void loop() {
  const uint32_t ahoraUs = micros();
  const uint32_t vuelta = ahoraUs - tLoopAnterior; tLoopAnterior = ahoraUs;
  if (transmitiendo && vuelta > peorLoopUs) peorLoopUs = vuelta;

  uint8_t b[256];
  int n;
  while ((n = Serial.available()) > 0) {
    n = Serial.readBytes(b, n > (int)sizeof b ? (int)sizeof b : n);
    parser.alimentar(b, (size_t)n, alRecibir, nullptr);
  }

  const uint32_t ms = millis();
  if (transmitiendo && (int32_t)(ms - tAudio) >= 0) {
    tAudio += PERIODO_AUDIO_MS;
    uint8_t p[proto::MAX_AUDIO];
    p[0] = contadorTx; p[1] = contadorTx >> 8; p[2] = contadorTx >> 16; p[3] = contadorTx >> 24;
    for (size_t i = 4; i < sizeof p; i++) p[i] = (uint8_t)(i * 7 + contadorTx);
    enviar(proto::AUDIO, p, sizeof p);
    contadorTx++; tramasTx++;
  }
  if (transmitiendo && (int32_t)(ms - tInforme) >= 0) { tInforme += PERIODO_INFORME_MS; informe(); }
  if (finPedido) { finPedido = false; transmitiendo = false; informe(); }
}
