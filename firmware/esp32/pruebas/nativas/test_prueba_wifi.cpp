// Pruebas nativas de la lógica pura de la prueba de wifi (lib/prueba_wifi). Corren con g++ y sanitizers, sin placa.
#include <stdio.h>
#include <string.h>
#include "prueba_wifi.h"

static int fallas = 0;
#define VERIFICA(cond) do { if (!(cond)) { printf("FALLA %s:%d  %s\n", __FILE__, __LINE__, #cond); fallas++; } } while (0)

static uint16_t leer16(const uint8_t* p) { return (uint16_t)(p[0] | (p[1] << 8)); }
static uint32_t leer32(const uint8_t* p) { return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24); }

int main() {
  // CRC32 estándar y encadenado
  const uint8_t v[] = {'1', '2', '3', '4', '5', '6', '7', '8', '9'};
  VERIFICA(pw::crc32(v, 9) == 0xCBF43926u);
  VERIFICA(pw::crc32(v, 4) != pw::crc32(v, 9));
  VERIFICA(pw::crc32(v + 4, 5, pw::crc32(v, 4)) == 0xCBF43926u);
  VERIFICA(pw::crc32(v, 0) == 0);

  // El .wav: cabecera exacta y mismo CRC que calcula Python con zlib sobre los mismos bytes (ver test_servidor_prueba_wifi.py)
  static uint8_t wav[pw::WAV_BYTES];
  VERIFICA(pw::WAV_BYTES == 32044);
  VERIFICA(pw::construirWav(wav, pw::WAV_BYTES - 1) == 0);
  VERIFICA(pw::construirWav(wav, sizeof wav) == pw::WAV_BYTES);
  VERIFICA(memcmp(wav, "RIFF", 4) == 0 && memcmp(wav + 8, "WAVE", 4) == 0 && memcmp(wav + 12, "fmt ", 4) == 0 && memcmp(wav + 36, "data", 4) == 0);
  VERIFICA(leer32(wav + 4) == pw::WAV_BYTES - 8);
  VERIFICA(leer32(wav + 16) == 16 && leer16(wav + 20) == 1 && leer16(wav + 22) == 1);
  VERIFICA(leer32(wav + 24) == 16000 && leer32(wav + 28) == 32000 && leer16(wav + 32) == 2 && leer16(wav + 34) == 16);
  VERIFICA(leer32(wav + 40) == 32000);
  VERIFICA((int16_t)leer16(wav + 44) == 0 && (int16_t)leer16(wav + 44 + 2 * 8) == 8000 && (int16_t)leer16(wav + 44 + 2 * 24) == -8000);
  VERIFICA(pw::crc32(wav, pw::WAV_BYTES) == 0x9A8D6AD4u);   // mismo valor que test_servidor_prueba_wifi.py

  // Ventana de pings
  pw::Ventana w;
  VERIFICA(w.total() == 0 && !w.ultimoOk() && w.promedioMs() == 0);
  for (int i = 0; i < 5; i++) w.registrar(true, 10 * (i + 1));
  VERIFICA(w.total() == 5 && w.perdidos() == 0 && w.maximoMs() == 50 && w.promedioMs() == 30 && w.ultimoMs() == 50 && w.ultimoOk());
  w.registrar(false, 999);
  VERIFICA(w.perdidos() == 1 && !w.ultimoOk() && w.seguidosFallidos == 1 && w.maximoMs() == 50);
  w.registrar(false, 0);
  VERIFICA(w.seguidosFallidos == 2);
  w.registrar(true, 7);
  VERIFICA(w.seguidosFallidos == 0 && w.ultimoMs() == 7);
  for (int i = 0; i < 100; i++) w.registrar(true, 5);          // da la vuelta al anillo: lo viejo se olvida
  VERIFICA(w.total() == pw::Ventana::N && w.perdidos() == 0 && w.maximoMs() == 5);

  // Estado y texto para la placa amarilla
  pw::Ventana a;
  VERIFICA(strcmp(pw::estadoServidor(a, pw::Wav::NADA), "PEND") == 0);
  a.registrar(true, 12);
  VERIFICA(strcmp(pw::estadoServidor(a, pw::Wav::NADA), "OK") == 0 && strcmp(pw::estadoServidor(a, pw::Wav::OK), "OK") == 0);
  VERIFICA(strcmp(pw::estadoServidor(a, pw::Wav::CRC_DISTINTO), "FALLA") == 0);
  VERIFICA(strcmp(pw::estadoServidor(a, pw::Wav::SIN_RESPUESTA), "FALLA") == 0);
  VERIFICA(strcmp(pw::estadoServidor(a, pw::Wav::RECHAZADO), "FALLA") == 0);
  char t[64];
  pw::detalleServidor(t, sizeof t, a, pw::Wav::OK, 85, 0);
  VERIFICA(strcmp(t, "ping 12ms perd 0/1 | wav OK 85ms") == 0);
  a.registrar(false, 0);
  VERIFICA(strcmp(pw::estadoServidor(a, pw::Wav::OK), "FALLA") == 0);
  pw::detalleServidor(t, sizeof t, a, pw::Wav::NADA, 0, -1);
  VERIFICA(strcmp(t, "ping FALLA (-1)") == 0);
  pw::Ventana b;
  b.registrar(true, 5); b.registrar(false, 0); b.registrar(false, 0); b.registrar(false, 0); b.registrar(true, 5);
  VERIFICA(strcmp(pw::estadoServidor(b, pw::Wav::NADA), "AVISO") == 0);   // llegó el último pero se perdieron 3

  // El peor caso cabe en 40 caracteres y es ASCII puro
  pw::Ventana p;
  for (int i = 0; i < 20; i++) p.registrar(true, 2000);
  pw::detalleServidor(t, sizeof t, p, pw::Wav::OK, 5000, 0);
  VERIFICA(strlen(t) <= 40);
  for (const char* c = t; *c; c++) VERIFICA((unsigned char)*c < 128);
  pw::detalleServidor(t, sizeof t, p, pw::Wav::RECHAZADO, 0, 0);
  VERIFICA(strlen(t) <= 40);
  char corto[8];
  pw::detalleServidor(corto, sizeof corto, p, pw::Wav::OK, 5000, 0);   // buffer chico: recorta, no desborda
  VERIFICA(strlen(corto) == 7);

  // Vigilante: reinicia tras 60 s sin ping bueno, no antes
  pw::Vigilante g;
  g.arranque(1000, 0);
  VERIFICA(!g.debeReiniciar(1000) && !g.debeReiniciar(1000 + 59999) && g.debeReiniciar(1000 + 60000) && g.debeReiniciar(1000 + 90000));
  g.bien(50000);                                              // un ping bueno vuelve a contar desde cero
  VERIFICA(!g.debeReiniciar(50000 + 59999) && g.debeReiniciar(50000 + 60000));
  VERIFICA(g.sinExitoMs(52500) == 2500);
  // Tras 5 reinicios seguidos sin éxito, el plazo es de 5 min (no hace tormenta de reinicios)
  g.arranque(0, 4);
  VERIFICA(g.plazoMs() == 60000 && g.debeReiniciar(60000));
  g.arranque(0, 5);
  VERIFICA(g.plazoMs() == 300000 && !g.debeReiniciar(299999) && g.debeReiniciar(300000));
  g.bien(10);                                                 // en cuanto hay éxito, vuelve el plazo normal
  VERIFICA(g.reiniciosSeguidos == 0 && g.plazoMs() == 60000);
  g.arranque(0, -3);                                          // basura en la memoria: se toma como 0
  VERIFICA(g.reiniciosSeguidos == 0);
  // millis() da la vuelta (2^32 ms): sigue contando bien
  g.arranque(0xFFFFFFFFu - 10000, 0);
  VERIFICA(!g.debeReiniciar(49998) && g.debeReiniciar(49999));     // pasaron 59.999 ms y 60.000 ms, cruzando el cero del contador
  VERIFICA(g.sinExitoMs(5) == 10006);

  // Plazo configurable desde la plataforma: solo de 30 a 600 s; el plazo largo (5 reinicios seguidos) no cambia
  {
    pw::Vigilante h;
    h.arranque(0, 0);
    VERIFICA(!h.fijarPlazoS(29) && !h.fijarPlazoS(601) && !h.fijarPlazoS(0) && h.plazoMs() == 60000);
    VERIFICA(h.fijarPlazoS(30) && h.plazoMs() == 30000 && !h.debeReiniciar(29999) && h.debeReiniciar(30000));
    VERIFICA(h.fijarPlazoS(600) && h.plazoMs() == 600000);
    h.fijarPlazoS(90);
    h.arranque(0, 5);
    VERIFICA(h.plazoMs() == 300000);                            // tras 5 seguidos manda el largo, aunque el configurado sea otro
    h.bien(10);
    VERIFICA(h.plazoMs() == 90000);                             // y la configuración sigue ahí
  }

  printf(fallas ? "test_prueba_wifi: %d FALLAS\n" : "test_prueba_wifi: todo OK\n", fallas);
  return fallas ? 1 : 0;
}
