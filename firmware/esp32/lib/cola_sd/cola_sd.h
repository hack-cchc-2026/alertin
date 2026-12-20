// Archivos cifrados de la cola de consultas sin red, en la MicroSD (/cola/<ranura>.bin). Las reglas de qué entra y qué sale están en
// cola_politica.h (probadas en el PC); aquí solo se cifra y se lee.
//
// Cifrado: AES-128-GCM por PSA Crypto (acelerado por hardware en la ESP32). La clave es nueva en CADA arranque y vive solo en RAM: ni en la MicroSD ni en
// la flash. Una tarjeta SD sacada del módulo, o la misma después de reiniciar, no se puede descifrar; y al arrancar se borra todo lo que
// haya en /cola (así se cumple «se borra al reiniciar»). Si alguien tiene la placa en la mano y la memoria encendida, esto no la protege:
// no es un módulo de seguridad, es para que el audio de una consulta no quede legible en una tarjeta que se pierde.
//
// Formato del archivo: IV (12 bytes, aleatorio por archivo) · texto cifrado · etiqueta GCM (16 bytes). Antes de mandar un archivo se
// comprueba la etiqueta completa (`verificar`): GCM entrega texto antes de comprobarla y no se manda audio manipulado ni a medias.
#pragma once
#include <Arduino.h>
#include <SD.h>
#include <esp_random.h>
#include <psa/crypto.h>      // mbedtls 4: GCM ya no es API pública; se usa PSA Crypto (AEAD por partes)
#include "cola_politica.h"

namespace cola {

constexpr const char* DIR = "/cola";
constexpr size_t IV_N = 12, TAG_N = 16, TROZO = 1024;

class Almacen {
 public:
  ~Almacen() { if (clave_ != PSA_KEY_ID_NULL) psa_destroy_key(clave_); }

  // Clave nueva en RAM y carpeta vacía. Devuelve false si la SD no está.
  bool iniciar() {
    listo_ = false;
    if (clave_ != PSA_KEY_ID_NULL) { psa_destroy_key(clave_); clave_ = PSA_KEY_ID_NULL; }
    if (!iniciarClave()) return false;
    File d = SD.open(DIR);
    if (d && d.isDirectory()) {
      for (File f = d.openNextFile(); f; f = d.openNextFile()) { String n = String(DIR) + "/" + f.name(); f.close(); SD.remove(n); }
      d.close();
    } else {
      if (d) d.close();
      if (!SD.mkdir(DIR)) return false;
    }
    listo_ = true;
    return true;
  }
  bool listo() const { return listo_; }

  static void ruta(int slot, char* d, size_t n) { snprintf(d, n, "%s/%d.bin", DIR, slot); }
  void borrar(int slot) { char r[24]; ruta(slot, r, sizeof r); SD.remove(r); }
  void borrar(const Politica::Borrados& b) { for (size_t i = 0; i < b.n; i++) borrar(b.slot[i]); }

  // Cifra `origen` (PCM en claro) en la ranura. El archivo de origen no se toca. → bytes en claro, o 0 si falló (no deja archivo a medias).
  uint32_t sellar(int slot, const char* origen) {
    if (!listo_) return 0;
    File en = SD.open(origen, FILE_READ);
    if (!en) return 0;
    char r[24]; ruta(slot, r, sizeof r);
    SD.remove(r);
    File sal = SD.open(r, FILE_WRITE);
    if (!sal) { en.close(); return 0; }
    uint8_t iv[IV_N]; esp_fill_random(iv, sizeof iv);
    psa_aead_operation_t op = PSA_AEAD_OPERATION_INIT;
    bool ok = psa_aead_encrypt_setup(&op, clave_, PSA_ALG_GCM) == PSA_SUCCESS && psa_aead_set_nonce(&op, iv, sizeof iv) == PSA_SUCCESS && sal.write(iv, sizeof iv) == sizeof iv;
    uint32_t total = 0;
    while (ok) {
      const int n = en.read(claro_, TROZO);
      if (n <= 0) break;
      size_t olen = 0;
      ok = psa_aead_update(&op, claro_, n, cifrado_, sizeof cifrado_, &olen) == PSA_SUCCESS && olen == (size_t)n && sal.write(cifrado_, n) == (size_t)n;
      total += n;
    }
    uint8_t tag[TAG_N], resto[16]; size_t olen = 0, tlen = 0;
    ok = ok && psa_aead_finish(&op, resto, sizeof resto, &olen, tag, sizeof tag, &tlen) == PSA_SUCCESS && olen == 0 && tlen == TAG_N && sal.write(tag, sizeof tag) == sizeof tag;
    if (!ok) psa_aead_abort(&op);
    en.close(); sal.close();
    if (!ok || total == 0) { SD.remove(r); return 0; }
    return total;
  }

  // Lee todo el archivo y comprueba la etiqueta. Un archivo cortado, cambiado o de otro arranque no pasa (y se borra).
  bool verificar(int slot, uint32_t esperados) {
    if (!listo_) return false;
    char r[24]; ruta(slot, r, sizeof r);
    File f = SD.open(r, FILE_READ);
    if (!f) return false;
    bool ok = f.size() == IV_N + esperados + TAG_N;
    uint8_t iv[IV_N], tag[TAG_N];
    psa_aead_operation_t op = PSA_AEAD_OPERATION_INIT;
    ok = ok && f.read(iv, IV_N) == (int)IV_N && psa_aead_decrypt_setup(&op, clave_, PSA_ALG_GCM) == PSA_SUCCESS && psa_aead_set_nonce(&op, iv, IV_N) == PSA_SUCCESS;
    uint32_t faltan = esperados;
    while (ok && faltan) {
      const size_t k = faltan < TROZO ? faltan : TROZO;
      ok = f.read(cifrado_, k) == (int)k;
      size_t olen = 0;
      ok = ok && psa_aead_update(&op, cifrado_, k, claro_, sizeof claro_, &olen) == PSA_SUCCESS && olen == k;
      faltan -= k;
    }
    size_t olen = 0; uint8_t resto[16];
    ok = ok && f.read(tag, TAG_N) == (int)TAG_N && psa_aead_verify(&op, resto, sizeof resto, &olen, tag, TAG_N) == PSA_SUCCESS;   // aquí se comprueba la etiqueta
    if (!ok) psa_aead_abort(&op);
    f.close();
    if (!ok) SD.remove(r);
    return ok;
  }

  // Autoprueba al arrancar (sin SD): cifra y descifra 100 bytes, y comprueba que un bit cambiado se detecta.
  bool autoprueba() {
    if (clave_ == PSA_KEY_ID_NULL && !iniciarClave()) return false;
    uint8_t m[100], c[100], d[100], iv[IV_N], t[TAG_N], r[16];
    for (size_t i = 0; i < sizeof m; i++) m[i] = (uint8_t)(i * 7 + 3);
    esp_fill_random(iv, sizeof iv);
    size_t o = 0, tl = 0;
    psa_aead_operation_t op = PSA_AEAD_OPERATION_INIT;
    if (psa_aead_encrypt_setup(&op, clave_, PSA_ALG_GCM) || psa_aead_set_nonce(&op, iv, sizeof iv) || psa_aead_update(&op, m, sizeof m, c, sizeof c, &o) || o != sizeof m ||
        psa_aead_finish(&op, r, sizeof r, &o, t, sizeof t, &tl) || tl != TAG_N) { psa_aead_abort(&op); return false; }
    if (!memcmp(c, m, sizeof m)) return false;                       // tiene que verse distinto
    op = PSA_AEAD_OPERATION_INIT;
    if (psa_aead_decrypt_setup(&op, clave_, PSA_ALG_GCM) || psa_aead_set_nonce(&op, iv, sizeof iv) || psa_aead_update(&op, c, sizeof c, d, sizeof d, &o) || o != sizeof c ||
        psa_aead_verify(&op, r, sizeof r, &o, t, TAG_N)) { psa_aead_abort(&op); return false; }
    if (memcmp(d, m, sizeof m)) return false;
    c[50] ^= 1;                                                      // un bit cambiado: la etiqueta ya no coincide
    op = PSA_AEAD_OPERATION_INIT;
    if (psa_aead_decrypt_setup(&op, clave_, PSA_ALG_GCM) || psa_aead_set_nonce(&op, iv, sizeof iv) || psa_aead_update(&op, c, sizeof c, d, sizeof d, &o)) { psa_aead_abort(&op); return false; }
    const bool detecta = psa_aead_verify(&op, r, sizeof r, &o, t, TAG_N) != PSA_SUCCESS;
    if (detecta) psa_aead_abort(&op);
    return detecta;
  }

  // Flujo que descifra a medida que HTTPClient lo lee. Hay que haber llamado `verificar` antes. Un solo flujo a la vez.
  class Flujo : public Stream {
   public:
    Flujo(Almacen& a, int slot, uint32_t bytes) : a_(a), falta_(bytes) {
      char r[24]; ruta(slot, r, sizeof r);
      f_ = SD.open(r, FILE_READ);
      uint8_t iv[IV_N];
      ok_ = f_ && f_.read(iv, IV_N) == (int)IV_N && psa_aead_decrypt_setup(&op_, a_.clave_, PSA_ALG_GCM) == PSA_SUCCESS && psa_aead_set_nonce(&op_, iv, IV_N) == PSA_SUCCESS;
      if (!ok_) falta_ = 0;
    }
    ~Flujo() { psa_aead_abort(&op_); if (f_) f_.close(); }
    bool ok() const { return ok_; }
    int available() override { return ok_ ? (int)falta_ : -1; }
    int read() override { uint8_t b; return readBytes((char*)&b, 1) == 1 ? b : -1; }
    int peek() override { return -1; }
    size_t write(uint8_t) override { return 0; }
    void flush() override {}
    size_t readBytes(char* destino, size_t n) override {
      if (!ok_ || !falta_) return 0;
      size_t k = n < TROZO ? n : TROZO;
      if (k > falta_) k = falta_;
      if (f_.read(a_.cifrado_, k) != (int)k) { ok_ = false; falta_ = 0; return 0; }
      size_t olen = 0;
      if (psa_aead_update(&op_, a_.cifrado_, k, (uint8_t*)destino, k, &olen) != PSA_SUCCESS || olen != k) { ok_ = false; falta_ = 0; return 0; }
      falta_ -= k;
      if (!falta_ && f_) f_.close();                 // el cuerpo ya salió entero: la SD queda libre aunque la respuesta tarde
      return k;
    }
    size_t readBytes(uint8_t* destino, size_t n) override { return readBytes((char*)destino, n); }
    bool terminado() const { return ok_ && falta_ == 0; }
   private:
    Almacen& a_; File f_; uint32_t falta_; bool ok_ = false; psa_aead_operation_t op_ = PSA_AEAD_OPERATION_INIT;
  };

 private:
  bool iniciarClave() {
    if (psa_crypto_init() != PSA_SUCCESS) return false;
    uint8_t bruta[16]; esp_fill_random(bruta, sizeof bruta);
    psa_key_attributes_t at = PSA_KEY_ATTRIBUTES_INIT;
    psa_set_key_usage_flags(&at, PSA_KEY_USAGE_ENCRYPT | PSA_KEY_USAGE_DECRYPT);
    psa_set_key_algorithm(&at, PSA_ALG_GCM);
    psa_set_key_type(&at, PSA_KEY_TYPE_AES);
    psa_set_key_bits(&at, 128);
    const psa_status_t st = psa_import_key(&at, bruta, sizeof bruta, &clave_);
    memset(bruta, 0, sizeof bruta);
    if (st != PSA_SUCCESS) { clave_ = PSA_KEY_ID_NULL; return false; }
    return true;
  }
  mbedtls_svc_key_id_t clave_ = PSA_KEY_ID_NULL;
  uint8_t claro_[TROZO], cifrado_[TROZO];
  bool listo_ = false;
};

}  // namespace cola
