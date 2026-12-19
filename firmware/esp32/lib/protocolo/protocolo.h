// Protocolo módulo ↔ PC v1 (firmware/PROTOCOLO.md). C++ puro, sin Arduino: corre igual en la ESP32 y en el PC (pruebas nativas).
// Mismo algoritmo que firmware/puente/protocolo.py; los dos pasan firmware/vectores-protocolo.txt.
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace proto {

constexpr uint8_t SYNC = 0xA5;
constexpr uint8_t VERSION_PROTO = 1;
constexpr size_t CABECERA = 5;           // SYNC, TIPO, SEQ, LEN(2)
constexpr size_t MAX_AUDIO = 960;        // bytes de PCM por trama (30 ms a 16 kHz)
constexpr size_t MAX_CONTROL = 128;
constexpr size_t MAX_TRAMA = CABECERA + MAX_AUDIO + 2;

// Módulo → PC
constexpr uint8_t HOLA = 0x01, TARJETA = 0x02, BOTON = 0x03, ESTADO = 0x04, ERROR = 0x05, AUDIO = 0x06, AUDIO_FIN = 0x07;
// PC → módulo
constexpr uint8_t ROL = 0x81, LED = 0x82, ACUSE = 0x83, PING = 0x84, AUDIO_BAJADA = 0x85, AUDIO_FIN_BAJADA = 0x86, FRASE = 0x87, VOLUMEN = 0x88;

// Piezas para ERROR
enum Pieza : uint8_t { P_NFC = 1, P_MIC = 2, P_DAC = 3, P_WIFI = 4, P_SD = 5, P_ENLACE = 6, P_BATERIA = 7 };

uint16_t crc16(const uint8_t* datos, size_t n, uint16_t inicial = 0xFFFF);   // CCITT-FALSE: crc16("123456789") == 0x29B1
size_t largoMaximo(uint8_t tipo);                                            // 0 = tipo desconocido

// Escribe una trama en `salida`. Devuelve su tamaño, o 0 si el tipo es desconocido, el payload es muy grande o no cabe.
size_t codificar(uint8_t tipo, uint8_t seq, const uint8_t* payload, size_t largo, uint8_t* salida, size_t capacidad);

struct Trama {
  uint8_t tipo;
  uint8_t seq;
  uint16_t largo;
  const uint8_t* payload;   // apunta al búfer del parser: vale solo dentro del callback
};

typedef void (*AlRecibir)(const Trama& trama, void* contexto);

class Parser {
 public:
  // Procesa bytes y llama a `alRecibir` por cada trama completa y válida (puede ser más de una por llamada).
  void alimentar(const uint8_t* datos, size_t n, AlRecibir alRecibir, void* contexto);
  uint32_t descartados() const { return descartados_; }   // bytes tirados
  uint32_t crcMalos() const { return crcMalos_; }
  uint32_t largoMalo() const { return largoMalo_; }
  uint32_t tipoMalo() const { return tipoMalo_; }

 private:
  void avanzar(AlRecibir alRecibir, void* contexto);
  void saltarAlSiguienteSync();
  uint8_t buf_[MAX_TRAMA];
  size_t n_ = 0;
  uint32_t descartados_ = 0, crcMalos_ = 0, largoMalo_ = 0, tipoMalo_ = 0;
};

}  // namespace proto
