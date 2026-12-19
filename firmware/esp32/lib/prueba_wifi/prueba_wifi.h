// Lógica PURA de la prueba de wifi (sin Arduino, sin red): el .wav de prueba, su CRC32, las estadísticas de pings y el texto que
// se muestra en la placa amarilla. Se incluye desde pruebas/prueba_wifi.cpp (la placa) y desde pruebas/nativas/test_prueba_wifi.cpp.
// El servidor de firmware/puente/servidor_prueba_wifi.py genera los mismos bytes y calcula el mismo CRC32 (zlib): lo prueban los dos.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>

namespace pw {

constexpr uint32_t FS = 16000;                 // Hz
constexpr uint32_t TONO_HZ = 500;              // 32 muestras por ciclo: tabla entera, sin floats (mismos bytes en C++ y en Python)
constexpr size_t WAV_CABECERA = 44;
constexpr size_t WAV_BYTES = WAV_CABECERA + FS * 2;   // 1 s, 16 bits, mono

// CRC-32 estándar (el de zlib/PNG/Ethernet). crc32("123456789") == 0xCBF43926. `previo` permite encadenar trozos.
inline uint32_t crc32(const uint8_t* d, size_t n, uint32_t previo = 0) {
  uint32_t c = ~previo;
  for (size_t i = 0; i < n; i++) {
    c ^= d[i];
    for (int k = 0; k < 8; k++) c = (c >> 1) ^ (0xEDB88320u & (0u - (c & 1u)));
  }
  return ~c;
}

inline int16_t muestraTono(size_t i) {
  static const int16_t T[32] = {0, 1561, 3061, 4445, 5657, 6652, 7391, 7846, 8000, 7846, 7391, 6652, 5657, 4445, 3061, 1561,
                                0, -1561, -3061, -4445, -5657, -6652, -7391, -7846, -8000, -7846, -7391, -6652, -5657, -4445, -3061, -1561};
  return T[i % 32];
}

inline void escribe16(uint8_t* p, uint16_t v) { p[0] = v & 0xFF; p[1] = v >> 8; }
inline void escribe32(uint8_t* p, uint32_t v) { for (int i = 0; i < 4; i++) p[i] = (v >> (8 * i)) & 0xFF; }

// Arma el .wav completo (RIFF/WAVE, PCM, 16 kHz, 16 bits, mono, 1 s de tono) en `out`. Devuelve WAV_BYTES, o 0 si no cabe.
inline size_t construirWav(uint8_t* out, size_t capacidad) {
  if (capacidad < WAV_BYTES) return 0;
  const uint32_t datos = FS * 2;
  const char* r = "RIFF"; const char* w = "WAVE"; const char* f = "fmt "; const char* d = "data";
  for (int i = 0; i < 4; i++) { out[i] = r[i]; out[8 + i] = w[i]; out[12 + i] = f[i]; out[36 + i] = d[i]; }
  escribe32(out + 4, (uint32_t)WAV_BYTES - 8);
  escribe32(out + 16, 16);          // tamaño del bloque fmt
  escribe16(out + 20, 1);           // PCM
  escribe16(out + 22, 1);           // mono
  escribe32(out + 24, FS);
  escribe32(out + 28, FS * 2);      // bytes por segundo
  escribe16(out + 32, 2);           // bytes por muestra
  escribe16(out + 34, 16);          // bits
  escribe32(out + 40, datos);
  for (size_t i = 0; i < FS; i++) escribe16(out + WAV_CABECERA + 2 * i, (uint16_t)muestraTono(i));
  return WAV_BYTES;
}

// Últimos N pings: cuántos se perdieron y cuánto tardaron los que llegaron.
struct Ventana {
  static constexpr int N = 20;
  bool ok[N] = {};
  uint32_t ms[N] = {};
  int usados = 0, cabeza = 0;
  int seguidosFallidos = 0;

  void registrar(bool llego, uint32_t duracionMs) {
    ok[cabeza] = llego;
    ms[cabeza] = llego ? duracionMs : 0;
    cabeza = (cabeza + 1) % N;
    if (usados < N) usados++;
    seguidosFallidos = llego ? 0 : seguidosFallidos + 1;
  }
  int total() const { return usados; }
  int perdidos() const { int c = 0; for (int i = 0; i < usados; i++) if (!ok[i]) c++; return c; }
  uint32_t maximoMs() const { uint32_t m = 0; for (int i = 0; i < usados; i++) if (ok[i] && ms[i] > m) m = ms[i]; return m; }
  uint32_t promedioMs() const {
    uint64_t s = 0; int c = 0;
    for (int i = 0; i < usados; i++) if (ok[i]) { s += ms[i]; c++; }
    return c ? (uint32_t)(s / c) : 0;
  }
  bool ultimoOk() const { return usados > 0 && ok[(cabeza + N - 1) % N]; }
  uint32_t ultimoMs() const { return usados > 0 ? ms[(cabeza + N - 1) % N] : 0; }
};

// Vigilante de la conexión: decide cuándo reiniciar la placa si lleva demasiado tiempo sin lograr hablar con el servidor
// (el celular se alejó, el wifi se colgó, el PC se cerró...). Cuenta desde el último ping bueno o desde el arranque.
// Para no entrar en un bucle de reinicios cuando la falta es larga de verdad: tras 5 reinicios seguidos sin éxito el plazo sube de 60 s a 5 min.
// Usa restas de uint32_t: sigue bien cuando millis() da la vuelta (cada ~49 días).
struct Vigilante {
  static constexpr uint32_t PLAZO_MS = 60000;
  static constexpr uint32_t PLAZO_LARGO_MS = 300000;
  static constexpr int REINICIOS_ANTES_DEL_PLAZO_LARGO = 5;
  uint32_t desde = 0;           // último momento en que todo estuvo bien (o el arranque)
  int reiniciosSeguidos = 0;    // reinicios hechos por falta de servidor sin que entremedio saliera un ping bueno

  void arranque(uint32_t ahora, int reiniciosPrevios) { desde = ahora; reiniciosSeguidos = reiniciosPrevios < 0 ? 0 : reiniciosPrevios; }
  void bien(uint32_t ahora) { desde = ahora; reiniciosSeguidos = 0; }
  uint32_t plazoMs() const { return reiniciosSeguidos >= REINICIOS_ANTES_DEL_PLAZO_LARGO ? PLAZO_LARGO_MS : PLAZO_MS; }
  uint32_t sinExitoMs(uint32_t ahora) const { return ahora - desde; }
  bool debeReiniciar(uint32_t ahora) const { return sinExitoMs(ahora) >= plazoMs(); }
};

enum class Wav : uint8_t { NADA, OK, CRC_DISTINTO, SIN_RESPUESTA, RECHAZADO };

// Estado para la placa amarilla ("AD|SERVIDOR|<estado>|<detalle>"): OK, AVISO o FALLA.
inline const char* estadoServidor(const Ventana& v, Wav wav) {
  if (v.total() == 0) return "PEND";
  if (!v.ultimoOk() || wav == Wav::CRC_DISTINTO || wav == Wav::SIN_RESPUESTA || wav == Wav::RECHAZADO) return "FALLA";
  if (v.perdidos() >= 3) return "AVISO";
  return "OK";
}

// Detalle de una línea, ASCII y de 40 caracteres como máximo (la pantalla es chica y no tiene tildes). `codigoHttp` = lo que devolvió el último ping fallido.
inline void detalleServidor(char* out, size_t cap, const Ventana& v, Wav wav, uint32_t wavMs, int codigoHttp) {
  char ping[48], w[24] = "";
  if (v.total() == 0) snprintf(ping, sizeof ping, "sin pings todavia");
  else if (v.ultimoOk()) snprintf(ping, sizeof ping, "ping %ums perd %d/%d", (unsigned)v.ultimoMs(), v.perdidos(), v.total());
  else snprintf(ping, sizeof ping, "ping FALLA (%d)", codigoHttp);
  switch (wav) {
    case Wav::OK: snprintf(w, sizeof w, " | wav OK %ums", (unsigned)wavMs); break;
    case Wav::CRC_DISTINTO: snprintf(w, sizeof w, " | wav CRC MAL"); break;
    case Wav::SIN_RESPUESTA: snprintf(w, sizeof w, " | wav SIN RESP"); break;
    case Wav::RECHAZADO: snprintf(w, sizeof w, " | wav RECHAZADO"); break;
    case Wav::NADA: break;
  }
  snprintf(out, cap, "%s%s", ping, w);
}

}  // namespace pw
