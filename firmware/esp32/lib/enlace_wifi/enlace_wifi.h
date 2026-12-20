// Traducción entre las tramas del módulo (protocolo v1) y el JSON del servidor (docs/arquitectura/FIRMWARE-SERVIDOR.md).
// Es lo que en el modo USB hace el puente del PC (firmware/puente/traduccion.py), pero dentro de la placa.
// C++ puro más ArduinoJson, sin Arduino ni red: corre igual en la ESP32 y en el PC (pruebas/nativas/test_enlace_wifi.cpp).
//
// Qué NO hace, a propósito:
//   · No manda el nombre del módulo: lo fija el servidor con el token (regla 3 del repo).
//   · No reenvía ESTADO, AUDIO ni AUDIO_FIN: el estado va como telemetría y la voz llega con el hito de voz.
//   · No guarda el cargo ni el nombre de la respuesta: igual que por USB, ROL se arma solo para que la máquina decida el pitido.
#pragma once
#include <ArduinoJson.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#include "protocolo.h"
#include "ota_politica.h"

namespace ew {

constexpr size_t MAX_JSON = 640;            // cuerpo de un evento o de una telemetría (el servidor acepta hasta 4 KB)
constexpr size_t MAX_SALIDAS = 4;           // tramas que se sacan de una respuesta
constexpr size_t MAX_CARGO = 40, MAX_NOMBRE = 60;

// Una trama del servidor ya traducida (lo que antes escribía el puente en el puerto serie).
struct Salida {
  uint8_t tipo = 0;
  uint8_t largo = 0;
  uint8_t payload[proto::MAX_CONTROL];
};

inline const char* nombrePieza(uint8_t p) {
  static const char* n[] = {nullptr, "nfc", "mic", "dac", "wifi", "sd", "enlace", "bateria"};
  return (p >= 1 && p <= 7) ? n[p] : nullptr;
}

// Escribe el documento como JSON compacto. Devuelve su largo, o 0 si no cabe (nunca deja un JSON cortado).
inline size_t escribir(const JsonDocument& d, char* salida, size_t capacidad) {
  size_t n = measureJson(d);
  if (n == 0 || n >= capacidad) return 0;
  serializeJson(d, salida, capacidad);
  return n;
}

// Trama del módulo → cuerpo de POST /modulo/evento. 0 = esa trama no se reenvía como evento.
inline size_t eventoDeTrama(uint8_t tipo, const uint8_t* p, size_t n, char* salida, size_t capacidad) {
  JsonDocument d;
  switch (tipo) {
    case proto::HOLA: {
      if (n < 6) return 0;
      char v[16];
      snprintf(v, sizeof v, "%u.%u.%u", p[1], p[2], p[3]);
      d["tipo"] = "hola";
      d["version"] = v;
      uint16_t bat = (uint16_t)(p[4] | (p[5] << 8));
      if (bat != 0xFFFF) d["bateria_mv"] = bat;           // sin medir: no se manda (el servidor tolera que falte)
      break;
    }
    case proto::TARJETA: {
      if (n != 4 && n != 7 && n != 10) return 0;
      char uid[21];
      for (size_t i = 0; i < n; i++) snprintf(uid + 2 * i, 3, "%02X", p[i]);
      d["tipo"] = "tarjeta";
      d["uid"] = uid;
      break;
    }
    case proto::BOTON: {
      if (n != 2 || p[0] != 1) return 0;                  // hoy solo existe CONSULTA
      d["tipo"] = "boton";
      d["boton"] = "consulta";
      d["estado"] = p[1] == 1 ? "apretado" : "suelto";
      break;
    }
    case proto::ERROR: {
      if (n < 2) return 0;
      char detalle[81];
      size_t k = 0;
      for (size_t i = 2; i < n && k < sizeof detalle - 1; i++) detalle[k++] = (p[i] >= 32 && p[i] < 127) ? (char)p[i] : '?';
      detalle[k] = 0;
      d["tipo"] = "error";
      const char* pieza = nombrePieza(p[0]);
      if (pieza) d["pieza"] = pieza; else d["pieza"] = p[0];
      d["codigo"] = p[1];
      d["detalle"] = detalle;
      break;
    }
    default: return 0;
  }
  return escribir(d, salida, capacidad);
}

// Resultado de un comando recibido de la web, que viaja en la siguiente telemetría.
struct Resultado {
  char id[17] = {0};
  bool ok = false;
  char motivo[24] = {0};           // ASCII corto: «ocupado», «no entiendo»…
};
constexpr size_t MAX_RESULTADOS = 4;

// Lo que la placa reporta cada `intervalo_s` en POST /modulo/telemetria. Todo es opcional para el servidor.
struct Telemetria {
  const char* version = "0.0.0";
  uint32_t uptimeS = 0, heap = 0, seq = 0;
  int rssi = 0;                    // dBm; 0 = sin wifi
  uint8_t maquina = 0;             // maq::Estado
  bool hayRtt = false;             // ida y vuelta de la telemetría anterior
  uint32_t rttMs = 0;
  uint8_t led = 0;                 // maq::Patron
  bool boton = false;
  uint32_t reconexionesWifi = 0, reiniciosSeguidos = 0, wifiConexionMs = 0, erroresHttp = 0;
  int32_t configVersion = -1;      // versión de la configuración remota que tiene la placa (-1 = no reportar)
  const Resultado* resultados = nullptr;
  size_t nResultados = 0;
};

inline size_t telemetriaJson(const Telemetria& t, char* salida, size_t capacidad) {
  JsonDocument d;
  d["version_firmware"] = t.version;
  d["uptime_s"] = t.uptimeS;
  d["heap"] = t.heap;
  if (t.rssi != 0) d["wifi_rssi"] = t.rssi;
  d["maquina"] = t.maquina;
  d["seq"] = t.seq;
  if (t.hayRtt) d["rtt_ms"] = t.rttMs;
  d["boton"] = t.boton ? 1 : 0;
  d["led"] = t.led;
  if (t.wifiConexionMs) d["latencias"]["wifi_conexion_ms"] = t.wifiConexionMs;
  d["contadores"]["reconexiones_wifi"] = t.reconexionesWifi;
  d["contadores"]["errores_http"] = t.erroresHttp;
  d["contadores"]["reinicios_seguidos"] = t.reiniciosSeguidos;
  if (t.configVersion >= 0) d["config_version"] = t.configVersion;
  for (size_t i = 0; i < t.nResultados && i < MAX_RESULTADOS; i++) {
    JsonObject o = d["resultados"].add<JsonObject>();
    o["id"] = t.resultados[i].id;
    o["ok"] = t.resultados[i].ok;
    if (!t.resultados[i].ok && t.resultados[i].motivo[0]) o["motivo"] = t.resultados[i].motivo;
  }
  return escribir(d, salida, capacidad);
}

// El módulo tiene un solo LED: el color del servidor se vuelve patrón (igual que traduccion.patron_de_led).
inline uint8_t patronDeLed(const char* color, const char* modo) {
  if (modo && !strcmp(modo, "fijo")) return 1;
  if (modo && !strcmp(modo, "apagado")) return 0;
  if (modo && !strcmp(modo, "parpadeo") && color && !strcmp(color, "naranjo")) return 3;
  return 2;
}

// Respuesta de /modulo/evento → tramas para la máquina. `acuse` no se reenvía (el módulo ya sonó al apretar el botón).
// Devuelve cuántas tramas puso en `salidas`; -1 si el cuerpo no es un JSON válido.
inline int tramasDeRespuesta(const char* json, size_t n, Salida* salidas, size_t max) {
  JsonDocument d;
  if (deserializeJson(d, json, n)) return -1;
  size_t k = 0;
  for (JsonVariantConst m : d["mensajes"].as<JsonArrayConst>()) {
    if (k >= max) break;
    const char* tipo = m["tipo"] | "";
    Salida& s = salidas[k];
    if (!strcmp(tipo, "rol")) {
      const char* cargo = m["cargo"] | "";
      const char* nombre = m["nombre"] | "";
      size_t nc = strnlen(cargo, MAX_CARGO), nn = strnlen(nombre, MAX_NOMBRE);
      s.tipo = proto::ROL;
      s.payload[0] = m["permitido"] | false ? 1 : 0;
      s.payload[1] = (uint8_t)nc;
      memcpy(s.payload + 2, cargo, nc);
      s.payload[2 + nc] = (uint8_t)nn;
      memcpy(s.payload + 3 + nc, nombre, nn);
      s.largo = (uint8_t)(3 + nc + nn);
      k++;
    } else if (!strcmp(tipo, "led")) {
      s.tipo = proto::LED;
      s.payload[0] = patronDeLed(m["color"] | (const char*)nullptr, m["modo"] | (const char*)nullptr);
      s.largo = 1;
      k++;
    }
  }
  return (int)k;
}

// `intervalo_s` de la respuesta a la telemetría (1 a 60). 0 = no vino o no es válido: se deja el que ya tenía.
inline uint32_t intervaloDeRespuesta(const char* json, size_t n) {
  JsonDocument d;
  if (deserializeJson(d, json, n)) return 0;
  int v = d["intervalo_s"] | 0;
  return (v >= 1 && v <= 60) ? (uint32_t)v : 0;
}

// ── Configuración remota y comandos (los manda la plataforma web en la respuesta a la telemetría) ──────────────────────────
// Todo se vuelve a validar aquí: el servidor tiene sus topes, pero la placa no confía en que no se salte ninguno.
constexpr uint8_t VOLUMEN_MAX = 60;                       // el parlante es de 5 W y va pegado al cuerpo
struct ConfigRemota {
  uint32_t version = 0;            // 0 = nunca configurada desde la web
  uint8_t volumenPct = 25;
  uint32_t plazoReinicioS = 60;
};

// `config` de la respuesta. TODO O NADA: si algún campo viene fuera de rango o no es entero, no se aplica ninguno.
// Devuelve true si había una configuración válida y ya está en `c`.
inline bool configDeRespuesta(const char* json, size_t n, ConfigRemota& c) {
  JsonDocument d;
  if (deserializeJson(d, json, n)) return false;
  JsonVariantConst o = d["config"];
  if (!o.is<JsonObjectConst>()) return false;
  if (!o["version"].is<uint32_t>() || o["version"].as<uint32_t>() < 1) return false;
  ConfigRemota nueva = c;
  nueva.version = o["version"].as<uint32_t>();
  if (!o["volumen_pct"].isNull()) {
    if (!o["volumen_pct"].is<int>()) return false;
    int v = o["volumen_pct"].as<int>();
    if (v < 0 || v > VOLUMEN_MAX) return false;
    nueva.volumenPct = (uint8_t)v;
  }
  if (!o["plazo_reinicio_s"].isNull()) {
    if (!o["plazo_reinicio_s"].is<int>()) return false;
    int v = o["plazo_reinicio_s"].as<int>();
    if (v < 30 || v > 600) return false;
    nueva.plazoReinicioS = (uint32_t)v;
  }
  c = nueva;
  return true;
}

enum TipoComando : uint8_t { CMD_PING = 1, CMD_LED = 2, CMD_SONIDO = 3, CMD_REINICIAR = 4 };
constexpr size_t MAX_COMANDOS = 3;
struct Comando {
  char id[17] = {0};
  uint8_t tipo = 0;
  uint8_t param = 0;               // patrón del LED (0 a 4) o sonido (0 a 3)
};

inline int indiceDe(const char* const* lista, size_t n, const char* v) {
  if (!v) return -1;
  for (size_t i = 0; i < n; i++) if (!strcmp(lista[i], v)) return (int)i;
  return -1;
}

// `comandos` de la respuesta. Lista CERRADA: lo que no se reconoce se descarta, no se intenta adivinar. Ids de 1 a 16 caracteres [0-9a-f].
// Devuelve cuántos comandos válidos puso en `salida`.
inline int comandosDeRespuesta(const char* json, size_t n, Comando* salida, size_t max) {
  static const char* const LEDS[] = {"apagado", "fijo", "parpadeo_lento", "parpadeo_rapido", "doble_destello"};
  static const char* const SONIDOS[] = {"escuche", "error", "aceptada", "rechazada"};
  JsonDocument d;
  if (deserializeJson(d, json, n)) return 0;
  size_t k = 0;
  for (JsonVariantConst m : d["comandos"].as<JsonArrayConst>()) {
    if (k >= max) break;
    const char* id = m["id"] | (const char*)nullptr;
    const char* tipo = m["tipo"] | (const char*)nullptr;
    if (!id || !tipo) continue;
    size_t li = strlen(id);
    bool idOk = li >= 1 && li <= 16;
    for (size_t i = 0; idOk && i < li; i++) idOk = (id[i] >= '0' && id[i] <= '9') || (id[i] >= 'a' && id[i] <= 'f');
    if (!idOk) continue;
    Comando c;
    memcpy(c.id, id, li);
    c.id[li] = 0;
    const char* param = m["param"] | (const char*)nullptr;
    if (!strcmp(tipo, "ping") && !param) c.tipo = CMD_PING;
    else if (!strcmp(tipo, "reiniciar") && !param) c.tipo = CMD_REINICIAR;
    else if (!strcmp(tipo, "led")) { int i = indiceDe(LEDS, 5, param); if (i < 0) continue; c.tipo = CMD_LED; c.param = (uint8_t)i; }
    else if (!strcmp(tipo, "sonido")) { int i = indiceDe(SONIDOS, 4, param); if (i < 0) continue; c.tipo = CMD_SONIDO; c.param = (uint8_t)i; }
    else continue;
    salida[k++] = c;
  }
  return (int)k;
}

// Comando → trama que la máquina ya entiende (LED o ACUSE). PING y REINICIAR no son tramas: los atiende el programa principal.
inline bool tramaDeComando(const Comando& c, Salida& s) {
  if (c.tipo == CMD_LED && c.param < 5) { s.tipo = proto::LED; s.payload[0] = c.param; s.largo = 1; return true; }
  if (c.tipo == CMD_SONIDO && c.param < 4) { s.tipo = proto::ACUSE; s.payload[0] = c.param; s.largo = 1; return true; }
  return false;
}

// El volumen como trama VOLUMEN (la máquina ya tiene tope en el firmware).
inline Salida tramaDeVolumen(uint8_t pct) {
  Salida s;
  s.tipo = proto::VOLUMEN;
  s.payload[0] = pct > VOLUMEN_MAX ? VOLUMEN_MAX : pct;
  s.largo = 1;
  return s;
}

// `ota` de la respuesta: la orden de actualizar el firmware. TODO O NADA y estricta: cualquier campo mal formado la descarta entera.
// Esto solo la LEE; si se instala o no lo decide ota::evaluar y la firma (ota_flash.h). La URL no viaja: la placa arma /modulo/ota/<versión>.
inline bool otaDeRespuesta(const char* json, size_t n, ota::Orden& o) {
  JsonDocument d;
  if (deserializeJson(d, json, n)) return false;
  JsonVariantConst x = d["ota"];
  if (!x.is<JsonObjectConst>()) return false;
  const char* id = x["id"] | (const char*)nullptr;
  const char* version = x["version"] | (const char*)nullptr;
  const char* sha = x["sha256"] | (const char*)nullptr;
  const char* firma = x["firma"] | (const char*)nullptr;
  if (!id || !version || !sha || !firma || !x["tam"].is<uint32_t>()) return false;
  const size_t li = strlen(id);
  if (li < 1 || li > ota::MAX_ID) return false;
  for (size_t i = 0; i < li; i++) if (!((id[i] >= '0' && id[i] <= '9') || (id[i] >= 'a' && id[i] <= 'f'))) return false;
  ota::Version v;
  if (strlen(version) > ota::MAX_VERSION || !ota::leerVersion(version, v)) return false;
  ota::Orden nueva;
  memcpy(nueva.id, id, li);
  memcpy(nueva.version, version, strlen(version) + 1);
  nueva.tam = x["tam"].as<uint32_t>();
  if (!ota::hexABytes(sha, 32, nueva.sha256) || !ota::hexABytes(firma, 64, nueva.firma)) return false;
  o = nueva;
  return true;
}

// ROL (servidor → módulo): [permitido][nc][cargo × nc][nn][nombre × nn]. Mismo formato que valida la máquina. Para el registro por consola:
// cargo y nombre se recortan a su máximo y lo que no se puede imprimir (control, salto de línea) se vuelve «?» (una trama no escribe líneas falsas en el registro).
struct RolLeido {
  bool permitido = false;
  char cargo[MAX_CARGO + 1] = {0};
  char nombre[MAX_NOMBRE + 1] = {0};
};
inline bool leerRol(const uint8_t* p, size_t l, RolLeido& r) {
  if (!p || l < 3) return false;
  const size_t nc = p[1];
  if (2 + nc + 1 > l) return false;
  const size_t nn = p[2 + nc];
  if (3 + nc + nn != l) return false;
  RolLeido x;
  x.permitido = p[0] != 0;
  auto copiar = [](char* d, size_t max, const uint8_t* o, size_t n) {
    const size_t k = n < max ? n : max;
    for (size_t i = 0; i < k; i++) d[i] = (o[i] < 0x20 || o[i] == 0x7F) ? '?' : (char)o[i];
    d[k] = 0;
  };
  copiar(x.cargo, MAX_CARGO, p + 2, nc);
  copiar(x.nombre, MAX_NOMBRE, p + 3 + nc, nn);
  r = x;
  return true;
}

// ── Voz: la respuesta de POST /modulo/audio con `Accept: audio/wav` es un WAV PCM s16 mono de 16 kHz (44 bytes de cabecera) ──────────────
// Se valida la cabecera ANTES de mandar un solo byte al parlante: un cuerpo que no sea ese WAV (un error en JSON, una página de un proxy)
// sonaría como ruido a todo volumen. Devuelve cuántos bytes de audio trae (el campo `data`), o 0 si no es lo esperado.
constexpr size_t WAV_CABECERA = 44;
constexpr uint32_t MAX_VOZ_BYTES = 16000u * 2u * 20u;     // 20 s: más que cualquier respuesta de 15 palabras
inline uint32_t wavDatos(const uint8_t* h, size_t n) {
  if (!h || n < WAV_CABECERA) return 0;
  auto u32 = [&](size_t i) { return (uint32_t)h[i] | ((uint32_t)h[i + 1] << 8) | ((uint32_t)h[i + 2] << 16) | ((uint32_t)h[i + 3] << 24); };
  auto u16 = [&](size_t i) { return (uint16_t)(h[i] | (h[i + 1] << 8)); };
  if (memcmp(h, "RIFF", 4) || memcmp(h + 8, "WAVE", 4) || memcmp(h + 12, "fmt ", 4) || memcmp(h + 36, "data", 4)) return 0;
  if (u32(16) != 16 || u16(20) != 1 || u16(22) != 1 || u32(24) != 16000 || u16(34) != 16) return 0;   // PCM, mono, 16 kHz, 16 bits
  const uint32_t datos = u32(40);
  if (datos < 2 || (datos & 1) || datos > MAX_VOZ_BYTES) return 0;
  return datos;
}

// ¿Se puede hablar con esta URL? El token viaja en una cabecera, así que:
//   · https:// solo si hay certificado raíz cargado (nunca se acepta cualquier certificado).
//   · http:// solo contra la red local de pruebas: localhost o una IPv4 privada (10.x, 172.16-31.x, 192.168.x, 127.x).
//   · Nada de usuario@ en la dirección, ni otros esquemas.
inline bool urlPermitida(const char* url, bool hayCertificado) {
  if (!url) return false;
  if (!strncmp(url, "https://", 8)) return hayCertificado && url[8] != 0 && url[8] != '/' && url[8] != ':';
  if (strncmp(url, "http://", 7)) return false;
  const char* h = url + 7;
  size_t n = 0;
  while (h[n] && h[n] != ':' && h[n] != '/' && h[n] != '?' && h[n] != '#') { if (h[n] == '@') return false; n++; }
  if (n == 0 || n > 15) return false;
  if (n == 9 && !strncmp(h, "localhost", 9)) return true;
  int o[4] = {0, 0, 0, 0}, k = 0, digitos = 0;
  for (size_t i = 0; i < n; i++) {
    char c = h[i];
    if (c >= '0' && c <= '9') { o[k] = o[k] * 10 + (c - '0'); if (++digitos > 3 || o[k] > 255) return false; }
    else if (c == '.' && digitos > 0 && k < 3) { k++; digitos = 0; }
    else return false;
  }
  if (k != 3 || digitos == 0) return false;
  return o[0] == 10 || o[0] == 127 || (o[0] == 192 && o[1] == 168) || (o[0] == 172 && o[1] >= 16 && o[1] <= 31);
}

}  // namespace ew
