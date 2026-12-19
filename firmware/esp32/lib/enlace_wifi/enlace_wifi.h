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

namespace ew {

constexpr size_t MAX_JSON = 384;            // cuerpo de un evento o de una telemetría (el servidor acepta hasta 4 KB)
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
