// Vigilante de la conexión (lo usan el firmware del módulo por wifi y la prueba de wifi). C++ puro, sin Arduino.
#pragma once
#include <stdint.h>

namespace ew {

// Vigilante de la conexión: decide cuándo reiniciar la placa si lleva demasiado tiempo sin lograr hablar con el servidor
// (el celular se alejó, el wifi se colgó, el PC se cerró...). Cuenta desde el último ping bueno o desde el arranque.
// Para no entrar en un bucle de reinicios cuando la falta es larga de verdad: tras 5 reinicios seguidos sin éxito el plazo sube de 60 s a 5 min.
// Usa restas de uint32_t: sigue bien cuando millis() da la vuelta (cada ~49 días).
struct Vigilante {
  static constexpr uint32_t PLAZO_MS = 60000;
  static constexpr uint32_t PLAZO_LARGO_MS = 300000;
  static constexpr uint32_t PLAZO_MIN_S = 30, PLAZO_MAX_S = 600;     // lo que puede pedir la plataforma web
  static constexpr int REINICIOS_ANTES_DEL_PLAZO_LARGO = 5;
  uint32_t desde = 0;           // último momento en que todo estuvo bien (o el arranque)
  int reiniciosSeguidos = 0;    // reinicios hechos por falta de servidor sin que entremedio saliera un ping bueno
  uint32_t plazoBaseMs = PLAZO_MS;   // configurable desde la plataforma; el plazo largo (tras 5 reinicios seguidos) no cambia

  // Fuera de 30 a 600 s se ignora: un valor loco no puede dejar la placa reiniciando cada segundo ni sin vigilancia.
  bool fijarPlazoS(uint32_t s) { if (s < PLAZO_MIN_S || s > PLAZO_MAX_S) return false; plazoBaseMs = s * 1000; return true; }

  void arranque(uint32_t ahora, int reiniciosPrevios) { desde = ahora; reiniciosSeguidos = reiniciosPrevios < 0 ? 0 : reiniciosPrevios; }
  void bien(uint32_t ahora) { desde = ahora; reiniciosSeguidos = 0; }
  uint32_t plazoMs() const { return reiniciosSeguidos >= REINICIOS_ANTES_DEL_PLAZO_LARGO ? PLAZO_LARGO_MS : plazoBaseMs; }
  uint32_t sinExitoMs(uint32_t ahora) const { return ahora - desde; }
  bool debeReiniciar(uint32_t ahora) const { return sinExitoMs(ahora) >= plazoMs(); }
};

}  // namespace ew
