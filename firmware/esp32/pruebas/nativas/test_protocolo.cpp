// Pruebas nativas (en el PC) del protocolo v1 en C++. Leen los mismos vectores que Python: firmware/vectores-protocolo.txt
// Compilar y correr:  firmware/esp32/pruebas/nativas/correr.sh
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include "protocolo.h"

typedef std::vector<uint8_t> Bytes;
struct Esperada { uint8_t tipo, seq; Bytes payload; };
static int fallos = 0, pruebas = 0;

#define VERIFICAR(cond, ...) do { pruebas++; if (!(cond)) { fallos++; printf("FALLA %s:%d  ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

static Bytes hex(const std::string& s) {
  Bytes b; if (s == "-") return b;
  for (size_t i = 0; i + 1 < s.size(); i += 2) b.push_back((uint8_t)strtoul(s.substr(i, 2).c_str(), nullptr, 16));
  return b;
}

struct Recogidas { std::vector<Esperada> lista; };
static void alRecibir(const proto::Trama& t, void* ctx) {
  static_cast<Recogidas*>(ctx)->lista.push_back({t.tipo, t.seq, Bytes(t.payload, t.payload + t.largo)});
}

static bool iguales(const std::vector<Esperada>& a, const std::vector<Esperada>& b) {
  if (a.size() != b.size()) return false;
  for (size_t i = 0; i < a.size(); i++) if (a[i].tipo != b[i].tipo || a[i].seq != b[i].seq || a[i].payload != b[i].payload) return false;
  return true;
}

static std::vector<Esperada> decodificar(const Bytes& entrada, bool byteAByte, proto::Parser* ps) {
  Recogidas r;
  if (byteAByte) for (uint8_t b : entrada) ps->alimentar(&b, 1, alRecibir, &r);
  else if (!entrada.empty()) ps->alimentar(entrada.data(), entrada.size(), alRecibir, &r);
  return r.lista;
}

int main(int argc, char** argv) {
  const char* ruta = argc > 1 ? argv[1] : "firmware/vectores-protocolo.txt";
  std::ifstream f(ruta);
  if (!f) { printf("No abre %s\n", ruta); return 2; }
  int nTramas = 0, nFlujos = 0, nCrc = 0;
  std::string linea;
  while (std::getline(f, linea)) {
    std::istringstream ss(linea); std::string k; ss >> k;
    if (k.empty() || k[0] == '#') continue;
    if (k == "crc") {
      std::string txt, h; ss >> txt >> h; nCrc++;
      VERIFICAR(proto::crc16((const uint8_t*)txt.data(), txt.size()) == (uint16_t)strtoul(h.c_str(), nullptr, 16), "crc de %s", txt.c_str());
    } else if (k == "trama") {
      std::string nombre, t, s, pl, tr; ss >> nombre >> t >> s >> pl >> tr; nTramas++;
      Bytes payload = hex(pl), trama = hex(tr), salida(proto::MAX_TRAMA);
      const uint8_t tipo = (uint8_t)strtoul(t.c_str(), nullptr, 16), seq = (uint8_t)atoi(s.c_str());
      size_t n = proto::codificar(tipo, seq, payload.data(), payload.size(), salida.data(), salida.size());
      salida.resize(n);
      VERIFICAR(salida == trama, "codificar %s", nombre.c_str());
      proto::Parser ps; auto r = decodificar(trama, false, &ps);
      VERIFICAR(iguales(r, {{tipo, seq, payload}}), "decodificar %s", nombre.c_str());
    } else if (k == "flujo") {
      std::string nombre, entrada, e; ss >> nombre >> entrada; nFlujos++;
      std::vector<Esperada> esperadas;
      while (ss >> e) {
        size_t a = e.find(':'), b = e.find(':', a + 1);
        esperadas.push_back({(uint8_t)strtoul(e.substr(0, a).c_str(), nullptr, 16), (uint8_t)atoi(e.substr(a + 1, b - a - 1).c_str()), hex(e.substr(b + 1).empty() ? "-" : e.substr(b + 1))});
      }
      Bytes in = hex(entrada);
      { proto::Parser ps; VERIFICAR(iguales(decodificar(in, false, &ps), esperadas), "flujo entero %s", nombre.c_str()); }
      { proto::Parser ps; VERIFICAR(iguales(decodificar(in, true, &ps), esperadas), "flujo byte a byte %s", nombre.c_str()); }
    }
  }
  VERIFICAR(nCrc >= 1 && nTramas >= 15 && nFlujos >= 15, "pocos vectores: %d crc, %d tramas, %d flujos", nCrc, nTramas, nFlujos);

  // Límites de codificar
  uint8_t pequeno[8], grande[proto::MAX_TRAMA], datos[1100] = {0};
  VERIFICAR(proto::codificar(proto::PING, 0, nullptr, 0, pequeno, sizeof pequeno) == 7, "PING cabe en 8 bytes");
  VERIFICAR(proto::codificar(proto::TARJETA, 0, datos, 4, pequeno, sizeof pequeno) == 0, "no cabe: devuelve 0");
  VERIFICAR(proto::codificar(0x42, 0, nullptr, 0, grande, sizeof grande) == 0, "tipo desconocido");
  VERIFICAR(proto::codificar(proto::AUDIO, 0, datos, 961, grande, sizeof grande) == 0, "audio de más");
  VERIFICAR(proto::codificar(proto::AUDIO, 0, datos, 960, grande, sizeof grande) == proto::MAX_TRAMA, "audio máximo");
  VERIFICAR(proto::codificar(proto::ROL, 0, datos, 129, grande, sizeof grande) == 0, "control de más");

  // Aleatoria: 300 tramas válidas partidas en trozos irregulares deben salir todas, sin descartar nada
  srand(7);
  Bytes flujo; std::vector<Esperada> enviadas;
  const uint8_t tipos[] = {1,2,3,4,5,6,7,0x81,0x82,0x83,0x84,0x85,0x86,0x87,0x88};
  for (int i = 0; i < 300; i++) {
    uint8_t tipo = tipos[rand() % 15];
    size_t maxl = proto::largoMaximo(tipo) < 200 ? proto::largoMaximo(tipo) : 200, l = (size_t)rand() % (maxl + 1);
    Bytes pl(l); for (auto& b : pl) b = (uint8_t)rand();
    Bytes t(proto::MAX_TRAMA); t.resize(proto::codificar(tipo, (uint8_t)i, pl.data(), pl.size(), t.data(), t.size()));
    flujo.insert(flujo.end(), t.begin(), t.end()); enviadas.push_back({tipo, (uint8_t)i, pl});
  }
  { proto::Parser ps; Recogidas r;
    for (size_t i = 0; i < flujo.size();) { size_t n = 1 + (size_t)rand() % 70; if (i + n > flujo.size()) n = flujo.size() - i; ps.alimentar(flujo.data() + i, n, alRecibir, &r); i += n; }
    VERIFICAR(iguales(r.lista, enviadas), "aleatoria: salieron %zu de %zu", r.lista.size(), enviadas.size());
    VERIFICAR(ps.descartados() + ps.crcMalos() + ps.largoMalo() + ps.tipoMalo() == 0, "aleatoria: no debía descartar nada"); }

  // Basura aleatoria: no revienta (la corrida con sanitizers lo comprueba) y casi nunca inventa tramas
  { proto::Parser ps; Recogidas r; Bytes b(500);
    for (int i = 0; i < 200; i++) { for (auto& x : b) x = (uint8_t)rand(); ps.alimentar(b.data(), b.size(), alRecibir, &r); }
    VERIFICAR(r.lista.size() <= 1, "basura inventó %zu tramas", r.lista.size()); }

  printf("%s: %d verificaciones, %d fallas (%d tramas, %d flujos, %d crc)\n", fallos ? "FALLA" : "OK", pruebas, fallos, nTramas, nFlujos, nCrc);
  return fallos ? 1 : 0;
}
