// Reglas del OTA: versiones, anti-downgrade, tamaño, manifiesto firmado y confirmación de la imagen nueva.
#include <stdio.h>
#include "ota_politica.h"
using namespace ota;

static int fallas = 0, total = 0;
#define VERIFICAR(c, ...) do { total++; if (!(c)) { fallas++; printf("FALLA %s:%d: ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

static Orden orden(const char* version, uint32_t tam = 1200000, const char* id = "a1b2") {
  Orden o;
  snprintf(o.id, sizeof o.id, "%s", id);
  snprintf(o.version, sizeof o.version, "%s", version);
  o.tam = tam;
  for (int i = 0; i < 32; i++) o.sha256[i] = (uint8_t)(i * 7 + 1);
  return o;
}

static void prueba_leer_version() {
  Version v;
  VERIFICAR(leerVersion("0.1.0", v) && v.a == 0 && v.b == 1 && v.c == 0, "0.1.0");
  VERIFICAR(leerVersion("255.255.255", v) && v.a == 255 && v.c == 255, "tope 255");
  const char* malas[] = {"", "1", "1.2", "1.2.3.4", "1..3", ".1.2", "1.2.", "01.2.3", "1.02.3", "256.0.0", "1.2.3 ", " 1.2.3", "1.2.x", "-1.0.0", "1.2.3-rc1", "1000.0.0", "1,2,3"};
  for (const char* m : malas) VERIFICAR(!leerVersion(m, v), "«%s» no es una versión", m);
  VERIFICAR(!leerVersion(nullptr, v), "nullptr");
}

static void prueba_comparar() {
  Version a, b;
  leerVersion("0.1.9", a); leerVersion("0.1.10", b);
  VERIFICAR(comparar(a, b) < 0 && comparar(b, a) > 0, "0.1.9 < 0.1.10 (numérico, no de texto)");
  leerVersion("0.2.0", a); leerVersion("0.1.255", b);
  VERIFICAR(comparar(a, b) > 0, "0.2.0 > 0.1.255");
  leerVersion("1.0.0", a); leerVersion("0.255.255", b);
  VERIFICAR(comparar(a, b) > 0, "1.0.0 > 0.255.255");
  VERIFICAR(comparar(a, a) == 0, "igual");
}

static void prueba_evaluar() {
  VERIFICAR(evaluar(orden("0.1.1"), "0.1.0", nullptr, nullptr) == nullptr, "sube de 0.1.0 a 0.1.1");
  VERIFICAR(!strcmp(evaluar(orden("0.1.0"), "0.1.0", nullptr, nullptr), "no_sube"), "la misma versión no se instala");
  VERIFICAR(!strcmp(evaluar(orden("0.0.9"), "0.1.0", nullptr, nullptr), "no_sube"), "una anterior tampoco");
  VERIFICAR(!strcmp(evaluar(orden("0.1.2"), "0.1.0", "0.1.2", nullptr), "bajo_minimo"), "no supera la mayor ya confirmada");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1"), "0.1.0", "0.2.0", nullptr), "bajo_minimo"), "placa grabada por USB con una vieja: el piso la protege");
  VERIFICAR(evaluar(orden("0.2.1"), "0.1.0", "0.2.0", nullptr) == nullptr, "por encima del piso sí");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1", 1200000, "aa"), "0.1.0", nullptr, "aa"), "repetida"), "misma orden ya procesada");
  VERIFICAR(evaluar(orden("0.1.1", 1200000, "ab"), "0.1.0", nullptr, "aa") == nullptr, "otra orden distinta sí");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1", 1200000, ""), "0.1.0", nullptr, nullptr), "id_invalido"), "sin id");
  VERIFICAR(!strcmp(evaluar(orden("0.1"), "0.1.0", nullptr, nullptr), "version_invalida"), "versión mal escrita");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1"), "basura", nullptr, nullptr), "version_actual"), "la versión propia dañada");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1"), "0.1.0", "x.y", nullptr), "minima_danada"), "el piso guardado dañado no se ignora");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1", TAM_MAX + 1), "0.1.0", nullptr, nullptr), "tam_fuera"), "no cabe en el slot");
  VERIFICAR(evaluar(orden("0.1.1", TAM_MAX), "0.1.0", nullptr, nullptr) == nullptr, "justo en el tope sí");
  VERIFICAR(evaluar(orden("0.1.1", TAM_MIN), "0.1.0", nullptr, nullptr) == nullptr, "justo en el mínimo sí");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1", TAM_MIN - 1), "0.1.0", nullptr, nullptr), "tam_fuera"), "demasiado chico");
  VERIFICAR(!strcmp(evaluar(orden("0.1.1", 0), "0.1.0", nullptr, nullptr), "tam_fuera"), "tamaño 0");
  VERIFICAR(TAM_MAX == 0x1E0000 && TAM_MIN == 65536, "las cifras del slot (min_spiffs.csv)");
}

static void prueba_hex() {
  uint8_t b[4];
  VERIFICAR(hexABytes("00ff10Ab", 4, b) && b[0] == 0 && b[1] == 0xff && b[2] == 0x10 && b[3] == 0xab, "hex mixto");
  VERIFICAR(!hexABytes("00ff10", 4, b), "corto");
  VERIFICAR(!hexABytes("00ff10ab00", 4, b), "largo");
  VERIFICAR(!hexABytes("00ff10zz", 4, b), "no hex");
  VERIFICAR(!hexABytes("00ff 0ab", 4, b), "espacio");
  VERIFICAR(!hexABytes(nullptr, 4, b), "nullptr");
  char h[9];
  bytesAHex(b, 4, h);
  VERIFICAR(!strcmp(h, "00ff10ab"), "ida y vuelta (%s)", h);
}

static void prueba_mensaje_firmado() {
  Orden o = orden("0.1.1", 1234567);
  char m[256];
  const size_t n = mensajeFirmado(o, m, sizeof m);
  char esperado[256];
  snprintf(esperado, sizeof esperado, "alertin-ota-v1\nalertin-modulo-cintura-esp32\n0.1.1\n1234567\n%s",
           "01080f161d242b323940474e555c636a71787f868d949ba2a9b0b7bec5ccd3da");
  VERIFICAR(n == strlen(esperado) && !strcmp(m, esperado), "el texto firmado es exactamente el que firma la herramienta del PC:\n%s", m);
  // Cualquier campo distinto cambia lo firmado: no hay forma de mover la firma a otra versión, tamaño o hash.
  char m2[256];
  Orden p = o; snprintf(p.version, sizeof p.version, "0.1.2");
  mensajeFirmado(p, m2, sizeof m2); VERIFICAR(strcmp(m, m2) != 0, "otra versión");
  p = o; p.tam++;
  mensajeFirmado(p, m2, sizeof m2); VERIFICAR(strcmp(m, m2) != 0, "otro tamaño");
  p = o; p.sha256[31] ^= 1;
  mensajeFirmado(p, m2, sizeof m2); VERIFICAR(strcmp(m, m2) != 0, "otro hash");
  char chico[10];
  VERIFICAR(mensajeFirmado(o, chico, sizeof chico) == 0, "un buffer chico no se trunca en silencio");
}

static void prueba_confirmador() {
  Confirmador c;
  VERIFICAR(c.paso(1000, true) == Confirmador::ESPERAR, "sin iniciar no hace nada");
  c.iniciar(1000);
  VERIFICAR(c.paso(1100, true) == Confirmador::ESPERAR, "recién arrancó");
  c.servidorContesto();
  VERIFICAR(c.paso(1000 + CONFIRMAR_MIN_MS - 1, true) == Confirmador::ESPERAR, "tiene que vivir 10 s antes");
  VERIFICAR(c.paso(1000 + CONFIRMAR_MIN_MS, false) == Confirmador::ESPERAR, "sin wifi no confirma");
  VERIFICAR(c.paso(1000 + CONFIRMAR_MIN_MS, true) == Confirmador::CONFIRMAR, "con wifi, servidor y 10 s: confirma");
  VERIFICAR(c.paso(1000 + CONFIRMAR_MIN_MS + 1, true) == Confirmador::ESPERAR && !c.activo(), "y solo una vez");

  Confirmador d;
  d.iniciar(0);
  VERIFICAR(d.paso(CONFIRMAR_MAX_MS - 1, true) == Confirmador::ESPERAR, "sin servidor: espera hasta el plazo");
  VERIFICAR(d.paso(CONFIRMAR_MAX_MS, true) == Confirmador::REVERTIR, "a los 120 s sin servidor vuelve a la anterior");

  Confirmador e;                                           // respuesta del servidor DESPUÉS del plazo: ya es tarde
  e.iniciar(0);
  VERIFICAR(e.paso(CONFIRMAR_MAX_MS, true) == Confirmador::REVERTIR, "plazo cumplido");
  e.servidorContesto();
  VERIFICAR(e.paso(CONFIRMAR_MAX_MS + 1, true) == Confirmador::ESPERAR, "no se resucita");

  Confirmador f;                                           // vuelta del reloj de millis() (49 días): la resta sin signo la aguanta
  f.iniciar(0xFFFFFF00u);
  f.servidorContesto();
  VERIFICAR(f.paso(0xFFFFFF00u + CONFIRMAR_MIN_MS, true) == Confirmador::CONFIRMAR, "con la vuelta de millis()");
  VERIFICAR(CONFIRMAR_MIN_MS == 10000 && CONFIRMAR_MAX_MS == 120000, "las cifras del diseño");
}

int main() {
  prueba_leer_version(); prueba_comparar(); prueba_evaluar(); prueba_hex(); prueba_mensaje_firmado(); prueba_confirmador();
  if (fallas) printf("test_ota: %d fallas de %d\n", fallas, total); else printf("test_ota: todo OK (%d verificaciones)\n", total);
  return fallas ? 1 : 0;
}
