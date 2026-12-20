// Política de la actualización remota (OTA). Código PURO: sin Arduino ni ESP-IDF, para probarlo en el PC con mutaciones.
// Lo que toca la flash, el hash y la firma vive aparte (ota_flash.h); aquí solo se decide.
//
// Reglas (docs/arquitectura/FIRMWARE-SERVIDOR.md, sección OTA):
//   · La orden trae versión, tamaño, SHA-256 y una firma ECDSA P-256 del manifiesto. La placa NO descarga nada sin verificar esa firma.
//   · Solo se acepta una versión MAYOR que la que corre y que la mayor ya confirmada (anti-downgrade). Para volver atrás se firma una versión nueva.
//   · El tamaño tiene que caber en el slot libre (1,9 MB).
//   · La imagen nueva arranca «pendiente»: se confirma solo tras wifi + una respuesta 200 del servidor. Si no, se vuelve a la anterior.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <string.h>

namespace ota {

constexpr const char* PLACA = "alertin-modulo-cintura-esp32";   // un binario firmado para otra placa no se instala aquí
constexpr const char* PREFIJO_FIRMA = "alertin-ota-v1";         // separa esta firma de cualquier otra cosa que se firme con la misma clave
constexpr uint32_t TAM_MAX = 0x1E0000;                          // tamaño del slot (min_spiffs.csv)
constexpr uint32_t TAM_MIN = 64 * 1024;                         // menos que esto no es un firmware de este módulo
constexpr uint32_t CONFIRMAR_MIN_MS = 10000;                    // la imagen nueva tiene que vivir 10 s con la red arriba antes de confirmarse
constexpr uint32_t CONFIRMAR_MAX_MS = 120000;                   // a los 120 s sin confirmarse, vuelve a la anterior
constexpr size_t MAX_ID = 16;
constexpr size_t MAX_VERSION = 11;                              // «255.255.255» + fin

struct Version {
  uint16_t a = 0, b = 0, c = 0;
};

// «MAYOR.MENOR.PARCHE», cada uno de 1 a 3 dígitos y hasta 255, sin ceros a la izquierda ni espacios. Todo lo demás se rechaza.
inline bool leerVersion(const char* t, Version& v) {
  if (!t) return false;
  uint16_t partes[3] = {0, 0, 0};
  size_t k = 0, digitos = 0;
  for (const char* p = t;; p++) {
    if (*p >= '0' && *p <= '9') {
      if (digitos == 1 && partes[k] == 0) return false;          // «01»
      partes[k] = (uint16_t)(partes[k] * 10 + (*p - '0'));
      if (++digitos > 3 || partes[k] > 255) return false;
    } else if (*p == '.' || *p == 0) {
      if (digitos == 0) return false;
      if (*p == 0) { if (k != 2) return false; break; }
      if (++k > 2) return false;
      digitos = 0;
    } else {
      return false;
    }
  }
  v.a = partes[0]; v.b = partes[1]; v.c = partes[2];
  return true;
}

inline int comparar(const Version& x, const Version& y) {
  if (x.a != y.a) return x.a < y.a ? -1 : 1;
  if (x.b != y.b) return x.b < y.b ? -1 : 1;
  if (x.c != y.c) return x.c < y.c ? -1 : 1;
  return 0;
}

struct Orden {
  char id[MAX_ID + 1] = {0};
  char version[MAX_VERSION + 1] = {0};
  uint32_t tam = 0;
  uint8_t sha256[32] = {0};
  uint8_t firma[64] = {0};            // r || s, 32 bytes cada uno
};

// 2*n caracteres hexadecimales exactos (mayúsculas o minúsculas) → n bytes. Cualquier otra cosa se rechaza.
inline bool hexABytes(const char* t, size_t n, uint8_t* salida) {
  if (!t) return false;
  for (size_t i = 0; i < 2 * n; i++) {
    const char c = t[i];
    if (!((c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'))) return false;   // también corta si el texto es más corto
  }
  if (t[2 * n] != 0) return false;                                // ni un carácter de más
  auto nibble = [](char c) -> uint8_t { return c <= '9' ? c - '0' : (c | 0x20) - 'a' + 10; };
  for (size_t i = 0; i < n; i++) salida[i] = (uint8_t)((nibble(t[2 * i]) << 4) | nibble(t[2 * i + 1]));
  return true;
}

inline void bytesAHex(const uint8_t* b, size_t n, char* salida) {
  static const char H[] = "0123456789abcdef";
  for (size_t i = 0; i < n; i++) { salida[2 * i] = H[b[i] >> 4]; salida[2 * i + 1] = H[b[i] & 15]; }
  salida[2 * n] = 0;
}

// Lo que firma la herramienta del PC y verifica la placa (herramientas/firmar_ota.py hace exactamente lo mismo):
//   alertin-ota-v1 \n <placa> \n <versión> \n <tamaño> \n <sha256 en hex minúscula>
inline size_t mensajeFirmado(const Orden& o, char* salida, size_t cap) {
  char hex[65];
  bytesAHex(o.sha256, 32, hex);
  const int n = snprintf(salida, cap, "%s\n%s\n%s\n%u\n%s", PREFIJO_FIRMA, PLACA, o.version, (unsigned)o.tam, hex);
  return (n > 0 && (size_t)n < cap) ? (size_t)n : 0;
}

// ¿Esta orden se puede intentar? (la firma se verifica aparte, ANTES de descargar). Devuelve nullptr si sí, o el motivo (ASCII ≤ 24).
//   `actual`: versión que corre. `minima`: la mayor versión ya confirmada en esta placa (NVS), o nullptr si no hay.
//   `idHecho`: id de la última orden ya procesada (NVS), o nullptr.
inline const char* evaluar(const Orden& o, const char* actual, const char* minima, const char* idHecho) {
  if (!o.id[0]) return "id_invalido";
  if (idHecho && idHecho[0] && !strcmp(o.id, idHecho)) return "repetida";
  Version nueva, hoy, piso;
  if (!leerVersion(o.version, nueva)) return "version_invalida";
  if (!leerVersion(actual, hoy)) return "version_actual";
  if (comparar(nueva, hoy) <= 0) return "no_sube";
  if (minima && minima[0]) {
    if (!leerVersion(minima, piso)) return "minima_danada";
    if (comparar(nueva, piso) <= 0) return "bajo_minimo";
  }
  if (o.tam < TAM_MIN || o.tam > TAM_MAX) return "tam_fuera";
  return nullptr;
}

// Después de arrancar con una imagen nueva «pendiente»: ¿se confirma, se espera o se vuelve a la anterior?
class Confirmador {
 public:
  enum Accion : uint8_t { ESPERAR = 0, CONFIRMAR, REVERTIR };
  void iniciar(uint32_t ms) { t0_ = ms; activo_ = true; red_ = false; }
  void servidorContesto() { red_ = true; }                         // una respuesta 200 del servidor a esta imagen
  Accion paso(uint32_t ms, bool wifiArriba) {
    if (!activo_) return ESPERAR;
    const uint32_t vida = ms - t0_;
    if (red_ && wifiArriba && vida >= CONFIRMAR_MIN_MS) { activo_ = false; return CONFIRMAR; }
    if (vida >= CONFIRMAR_MAX_MS) { activo_ = false; return REVERTIR; }
    return ESPERAR;
  }
  bool activo() const { return activo_; }

 private:
  uint32_t t0_ = 0;
  bool activo_ = false, red_ = false;
};

}  // namespace ota
