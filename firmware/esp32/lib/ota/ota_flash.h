// OTA en la placa: verificar la firma del manifiesto, escribir en el slot libre calculando el SHA-256, y recién entonces cambiar de slot.
// Solo ESP32 (usa ESP-IDF y PSA Crypto). La política (qué se acepta) está en ota_politica.h, probada en el PC.
//
// Orden de las cosas, a propósito:
//   1. firma del manifiesto  → si no vale, NO se descarga ni un byte
//   2. descarga al slot libre, con el hash calculándose a medida que llega
//   3. el hash tiene que coincidir con el del manifiesto firmado → si no, el slot queda sin usar
//   4. esp_ota_end (valida la imagen) y SOLO ENTONCES esp_ota_set_boot_partition
#pragma once
#include <Arduino.h>
#include <esp_ota_ops.h>
#include <esp_partition.h>
#include <psa/crypto.h>
#include "ota_politica.h"
#include "ota_vector.h"

namespace ota {

constexpr size_t LARGO_PUBLICA = 65;     // punto sin comprimir: 0x04 || X || Y

// La clave pública compilada (130 hex) → 65 bytes. false si falta o está mal escrita: entonces no se acepta NINGUNA actualización.
inline bool leerClavePublica(const char* hex, uint8_t* salida) {
  return hex && hexABytes(hex, LARGO_PUBLICA, salida) && salida[0] == 0x04;
}

// ECDSA P-256 / SHA-256 sobre `mensaje`, firma cruda r||s (64 bytes). Cualquier error de PSA cuenta como «no válida».
inline bool verificarFirmaCruda(const uint8_t* publica, const uint8_t* mensaje, size_t largo, const uint8_t* firma) {
  if (psa_crypto_init() != PSA_SUCCESS) return false;
  psa_key_attributes_t at = PSA_KEY_ATTRIBUTES_INIT;
  psa_set_key_type(&at, PSA_KEY_TYPE_ECC_PUBLIC_KEY(PSA_ECC_FAMILY_SECP_R1));
  psa_set_key_bits(&at, 256);
  psa_set_key_usage_flags(&at, PSA_KEY_USAGE_VERIFY_HASH);
  psa_set_key_algorithm(&at, PSA_ALG_ECDSA(PSA_ALG_SHA_256));
  psa_key_id_t id = PSA_KEY_ID_NULL;
  if (psa_import_key(&at, publica, LARGO_PUBLICA, &id) != PSA_SUCCESS) return false;
  uint8_t h[32]; size_t hl = 0;
  bool ok = psa_hash_compute(PSA_ALG_SHA_256, mensaje, largo, h, sizeof h, &hl) == PSA_SUCCESS && hl == 32 &&
            psa_verify_hash(id, PSA_ALG_ECDSA(PSA_ALG_SHA_256), h, 32, firma, 64) == PSA_SUCCESS;
  psa_destroy_key(id);
  return ok;
}

inline bool verificarOrden(const uint8_t* publica, const Orden& o) {
  char m[160];
  const size_t n = mensajeFirmado(o, m, sizeof m);
  return n > 0 && verificarFirmaCruda(publica, (const uint8_t*)m, n, o.firma);
}

// Al arrancar: ¿la verificación de esta placa acepta lo que firma la herramienta del PC y rechaza lo alterado?
// Usa un vector con clave desechable (ota_vector.h). Si falla, la placa NO acepta actualizaciones (mejor sin OTA que con una verificación rota).
inline bool autopruebaFirma() {
  uint8_t pub[LARGO_PUBLICA];
  Orden o;
  snprintf(o.id, sizeof o.id, "00");
  snprintf(o.version, sizeof o.version, "%s", VECTOR_VERSION);
  o.tam = VECTOR_TAM;
  if (!leerClavePublica(VECTOR_PUBLICA, pub) || !hexABytes(VECTOR_SHA256, 32, o.sha256) || !hexABytes(VECTOR_FIRMA, 64, o.firma)) return false;
  if (!verificarOrden(pub, o)) return false;                     // la buena tiene que pasar
  Orden x = o; x.firma[10] ^= 1;
  if (verificarOrden(pub, x)) return false;                      // firma alterada: no
  x = o; x.sha256[3] ^= 1;
  if (verificarOrden(pub, x)) return false;                      // otro hash con la misma firma: no
  x = o; x.tam++;
  if (verificarOrden(pub, x)) return false;                      // otro tamaño: no
  x = o; snprintf(x.version, sizeof x.version, "9.9.8");
  if (verificarOrden(pub, x)) return false;                      // otra versión: no
  pub[40] ^= 1;
  if (verificarOrden(pub, o)) return false;                      // otra clave (o un punto que no está en la curva): no
  return true;
}

// Escribe la imagen en el slot libre. Un solo uso por descarga.
class Instalador {
 public:
  // false si no hay slot libre. `motivo` (ASCII ≤ 24) dice por qué.
  bool iniciar(const Orden& o, const char** motivo) {
    destino_ = esp_ota_get_next_update_partition(nullptr);
    if (!destino_ || destino_->size < o.tam) { *motivo = "sin_slot"; return false; }
    esperado_ = o.tam;
    memcpy(sha_, o.sha256, 32);
    if (psa_crypto_init() != PSA_SUCCESS) { *motivo = "hash"; return false; }
    hash_ = PSA_HASH_OPERATION_INIT;
    if (psa_hash_setup(&hash_, PSA_ALG_SHA_256) != PSA_SUCCESS) { *motivo = "hash"; return false; }
    hashAbierto_ = true;
    if (esp_ota_begin(destino_, o.tam, &manija_) != ESP_OK) { cerrar(); *motivo = "flash"; return false; }
    abierto_ = true;
    return true;
  }
  bool escribir(const uint8_t* b, size_t n) {
    if (!abierto_ || recibido_ + n > esperado_) return false;   // ni un byte más de lo firmado
    if (psa_hash_update(&hash_, b, n) != PSA_SUCCESS) return false;
    if (esp_ota_write(manija_, b, n) != ESP_OK) return false;
    recibido_ += n;
    return true;
  }
  uint32_t recibido() const { return recibido_; }
  // Cierra: hash exacto → imagen válida → cambia de slot. Devuelve nullptr si todo bien, o el motivo.
  const char* terminar() {
    if (!abierto_) return "flash";
    if (recibido_ != esperado_) { abortar(); return "tam_distinto"; }
    hashAbierto_ = false;                                       // psa_hash_verify cierra la operación pase lo que pase
    if (psa_hash_verify(&hash_, sha_, 32) != PSA_SUCCESS) { esp_ota_abort(manija_); abierto_ = false; return "hash_distinto"; }
    abierto_ = false;
    if (esp_ota_end(manija_) != ESP_OK) return "imagen_mala";
    if (esp_ota_set_boot_partition(destino_) != ESP_OK) return "flash";
    return nullptr;
  }
  void abortar() { cerrar(); }

 private:
  void cerrar() {
    if (abierto_) { esp_ota_abort(manija_); abierto_ = false; }
    if (hashAbierto_) { psa_hash_abort(&hash_); hashAbierto_ = false; }
  }
  const esp_partition_t* destino_ = nullptr;
  esp_ota_handle_t manija_ = 0;
  psa_hash_operation_t hash_ = PSA_HASH_OPERATION_INIT;
  uint8_t sha_[32] = {0};
  uint32_t esperado_ = 0, recibido_ = 0;
  bool abierto_ = false, hashAbierto_ = false;
};

}  // namespace ota
