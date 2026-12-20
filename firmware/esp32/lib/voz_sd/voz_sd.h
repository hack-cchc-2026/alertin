// La consulta por voz se guarda en la MicroSD mientras se aprieta el botón y se manda al soltar, con el tamaño conocido.
// Quince segundos de PCM son ~480 KB y la placa tiene ~140 KB de RAM libre y no tiene PSRAM: no caben en memoria.
//
// Reglas que cumple:
//   · Regla 8: solo se escribe mientras la máquina captura (el botón apretado); este archivo no abre el micrófono, solo guarda lo que le pasan.
//   · El audio de la consulta no se conserva: se borra después de mandarlo (con éxito o sin él). La cola cifrada para cuando no hay red
//     es otro hito; hasta entonces, una consulta que no llegó se pierde y suena el error (nunca silencio).
//   · La SD comparte el bus SPI con el lector RC522: mientras la red lee el archivo, el loop no sondea tarjetas (`sdOcupada`).
#pragma once
#include <Arduino.h>
#include <SD.h>
#include <SPI.h>

namespace vz {

constexpr const char* RUTA = "/consulta.pcm";
constexpr size_t BUFFER = 4096;               // se escribe de a 4 KB: una escritura por trama (960 B) sería lenta y fragmentaría la SD

class Captura {
 public:
  // Monta la SD. Los dos chip-select deben estar en alto antes (la SD y el RC522 comparten MISO).
  bool iniciar(SPIClass& spi, uint8_t cs) {
    montada_ = SD.begin(cs, spi, 10000000);
    if (montada_ && SD.cardType() == CARD_NONE) montada_ = false;
    return montada_;
  }
  bool montada() const { return montada_; }

  // Empieza una consulta nueva; lo que hubiera de la anterior se pierde.
  bool abrir() {
    cerrarArchivo();
    n_ = 0; total_ = 0; error_ = false;
    if (!montada_) { error_ = true; return false; }
    SD.remove(RUTA);
    f_ = SD.open(RUTA, FILE_WRITE);
    if (!f_) { error_ = true; return false; }
    return true;
  }

  void escribir(const uint8_t* p, size_t n) {
    if (!f_ || error_) return;
    while (n) {
      const size_t k = n < BUFFER - n_ ? n : BUFFER - n_;
      memcpy(buf_ + n_, p, k);
      n_ += k; p += k; n -= k;
      if (n_ == BUFFER && !volcar()) return;
    }
  }

  // Cierra y devuelve cuántos bytes quedaron en el archivo (0 si falló la escritura).
  uint32_t cerrar() {
    if (f_ && !error_ && n_) volcar();
    cerrarArchivo();
    return error_ ? 0 : total_;
  }

  void borrar() { cerrarArchivo(); if (montada_) SD.remove(RUTA); }
  bool huboError() const { return error_; }

 private:
  bool volcar() {
    if (f_.write(buf_, n_) != n_) { error_ = true; n_ = 0; return false; }
    total_ += n_; n_ = 0;
    return true;
  }
  void cerrarArchivo() { if (f_) f_.close(); n_ = 0; }

  File f_;
  uint8_t buf_[BUFFER];
  size_t n_ = 0;
  uint32_t total_ = 0;
  bool montada_ = false, error_ = false;
};

}  // namespace vz
