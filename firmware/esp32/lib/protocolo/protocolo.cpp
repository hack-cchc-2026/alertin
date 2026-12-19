#include "protocolo.h"
#include <string.h>

namespace proto {

uint16_t crc16(const uint8_t* datos, size_t n, uint16_t crc) {
  for (size_t i = 0; i < n; i++) {
    crc ^= (uint16_t)datos[i] << 8;
    for (int k = 0; k < 8; k++) crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021) : (uint16_t)(crc << 1);
  }
  return crc;
}

size_t largoMaximo(uint8_t tipo) {
  switch (tipo) {
    case AUDIO: case AUDIO_BAJADA: return MAX_AUDIO;
    case HOLA: case TARJETA: case BOTON: case ESTADO: case ERROR: case AUDIO_FIN:
    case ROL: case LED: case ACUSE: case PING: case AUDIO_FIN_BAJADA: case FRASE: case VOLUMEN: return MAX_CONTROL;
    default: return 0;
  }
}

size_t codificar(uint8_t tipo, uint8_t seq, const uint8_t* payload, size_t largo, uint8_t* salida, size_t capacidad) {
  if (largoMaximo(tipo) == 0 || largo > largoMaximo(tipo)) return 0;
  const size_t total = CABECERA + largo + 2;
  if (capacidad < total) return 0;
  salida[0] = SYNC; salida[1] = tipo; salida[2] = seq;
  salida[3] = (uint8_t)(largo & 0xFF); salida[4] = (uint8_t)(largo >> 8);
  if (largo) memcpy(salida + CABECERA, payload, largo);
  const uint16_t crc = crc16(salida + 1, 4 + largo);
  salida[CABECERA + largo] = (uint8_t)(crc & 0xFF);
  salida[CABECERA + largo + 1] = (uint8_t)(crc >> 8);
  return total;
}

// Tira el primer byte del búfer (SYNC falso o basura) y todo hasta el siguiente 0xA5, o todo si no hay.
void Parser::saltarAlSiguienteSync() {
  size_t sig = 1;
  while (sig < n_ && buf_[sig] != SYNC) sig++;
  descartados_ += (uint32_t)sig;
  memmove(buf_, buf_ + sig, n_ - sig);
  n_ -= sig;
}

void Parser::avanzar(AlRecibir alRecibir, void* contexto) {
  while (n_ > 0) {
    if (n_ >= 2 && largoMaximo(buf_[1]) == 0) { tipoMalo_++; saltarAlSiguienteSync(); continue; }
    if (n_ < CABECERA) return;
    const size_t largo = (size_t)buf_[3] | ((size_t)buf_[4] << 8);
    if (largo > largoMaximo(buf_[1])) { largoMalo_++; saltarAlSiguienteSync(); continue; }
    const size_t total = CABECERA + largo + 2;
    if (n_ < total) return;
    const uint16_t esperado = (uint16_t)(buf_[total - 2] | (buf_[total - 1] << 8));
    if (crc16(buf_ + 1, total - 3) == esperado) {
      if (alRecibir) {
        const Trama t = {buf_[1], buf_[2], (uint16_t)largo, buf_ + CABECERA};
        alRecibir(t, contexto);
      }
      memmove(buf_, buf_ + total, n_ - total);
      n_ -= total;
      if (n_ > 0 && buf_[0] != SYNC) saltarAlSiguienteSync();
    } else {
      crcMalos_++;
      saltarAlSiguienteSync();
    }
  }
}

void Parser::alimentar(const uint8_t* datos, size_t n, AlRecibir alRecibir, void* contexto) {
  for (size_t i = 0; i < n; i++) {
    if (n_ == 0 && datos[i] != SYNC) { descartados_++; continue; }
    buf_[n_++] = datos[i];
    avanzar(alRecibir, contexto);
  }
}

}  // namespace proto
