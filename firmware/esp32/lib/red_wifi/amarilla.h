// Placa amarilla (pantalla de diagnóstico): líneas «AD|CLAVE|ESTADO|detalle» a 115200 por el pin D32 de esta placa (solo TX).
// Estado: OK, AVISO, FALLA o PEND. Detalle en ASCII, 40 caracteres o menos. Se reenvía todo cada 3 s por si la amarilla se reinicia.
// Se puede llamar desde cualquier tarea (hay un candado).
#pragma once
#include <Arduino.h>
#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"

class Amarilla {
 public:
  static constexpr int PIN_TX = 32;
  static constexpr int MAX_CLAVES = 6;

  void iniciar() {
    candado_ = xSemaphoreCreateMutex();
    serie_.begin(115200, SERIAL_8N1, -1, PIN_TX);
    serie_.println("AD|INICIO");
  }

  void fijar(const char* clave, const char* estado, const String& detalle) {
    String d = detalle;
    d.replace('|', '/');                             // el separador de la línea
    d.replace('\n', ' ');
    if (d.length() > 40) d.remove(40);
    if (!candado_ || xSemaphoreTake(candado_, pdMS_TO_TICKS(50)) != pdTRUE) return;
    int i = buscar(clave);
    if (i >= 0 && (strcmp(estado_[i], estado) || det_[i] != d)) {
      strlcpy(estado_[i], estado, sizeof estado_[i]);
      det_[i] = d;
      linea(i);
    }
    xSemaphoreGive(candado_);
  }

  // Cada vuelta del loop: «VIVO» cada 1 s y el estado completo cada 3 s.
  void paso(uint32_t ms) {
    if (!candado_) return;
    if (ms - tVivo_ >= 1000) { tVivo_ = ms; serie_.println("AD|VIVO"); }
    if (ms - tTodo_ >= 3000) {
      tTodo_ = ms;
      if (xSemaphoreTake(candado_, pdMS_TO_TICKS(50)) == pdTRUE) {
        for (int i = 0; i < n_; i++) if (estado_[i][0]) linea(i);
        xSemaphoreGive(candado_);
      }
    }
  }

  // Un aviso inmediato (antes de reiniciar): sale sin pasar por el estado guardado.
  void avisar(const String& linea, bool esperar = true) {
    serie_.println(linea);
    if (esperar) serie_.flush();
  }

 private:
  int buscar(const char* clave) {
    for (int i = 0; i < n_; i++) if (!strcmp(clave_[i], clave)) return i;
    if (n_ >= MAX_CLAVES) return -1;
    strlcpy(clave_[n_], clave, sizeof clave_[n_]);
    estado_[n_][0] = 0;
    return n_++;
  }
  void linea(int i) { serie_.println("AD|" + String(clave_[i]) + "|" + estado_[i] + "|" + det_[i]); }

  HardwareSerial serie_{2};
  SemaphoreHandle_t candado_ = nullptr;
  char clave_[MAX_CLAVES][12];
  char estado_[MAX_CLAVES][8];
  String det_[MAX_CLAVES];
  int n_ = 0;
  uint32_t tVivo_ = 0, tTodo_ = 0;
};
