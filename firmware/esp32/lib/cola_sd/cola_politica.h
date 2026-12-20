// Reglas de la cola de consultas sin red (docs/contexto/DECISIONES.md, 19-dic): hasta 5 consultas y 10 minutos; se borra al confirmar
// la entrega, al cambiar de tarjeta y al reiniciar. Aquí solo está la decisión (qué entra y qué sale); los archivos cifrados son de cola_sd.h.
// Sin Arduino: se prueba en el PC.
#pragma once
#include <stdint.h>
#include <string.h>
#include <stddef.h>

namespace cola {

constexpr size_t MAX_ITEMS = 5;
constexpr uint32_t VIDA_MS = 10UL * 60UL * 1000UL;
constexpr size_t MAX_UID = 10;

struct Item {
  bool usado = false;
  uint8_t uid[MAX_UID] = {0};
  uint8_t uidN = 0;
  uint32_t tMs = 0;        // cuándo se grabó
  uint32_t bytes = 0;      // PCM sin cifrar
  uint32_t intentos = 0;
};

class Politica {
 public:
  // Ranuras que hay que borrar del disco tras una operación (vencidas, de otra tarjeta, confirmadas).
  struct Borrados { uint8_t slot[MAX_ITEMS]; size_t n = 0; };

  // ¿Cabe una consulta nueva de esta tarjeta? Devuelve la ranura a usar o -1 (cola llena). Purga antes lo vencido y lo de otras tarjetas.
  int ofrecer(const uint8_t* uid, size_t n, uint32_t ahora, uint32_t bytes, Borrados& b) {
    if (n == 0 || n > MAX_UID) return -1;
    purgar(ahora, b);
    ajenas(uid, n, b);
    for (size_t i = 0; i < MAX_ITEMS; i++) {
      if (it_[i].usado) continue;
      it_[i] = Item{};
      it_[i].usado = true; it_[i].uidN = (uint8_t)n; memcpy(it_[i].uid, uid, n);
      it_[i].tMs = ahora; it_[i].bytes = bytes;
      return (int)i;
    }
    return -1;
  }
  // Si el archivo no llegó a escribirse, se devuelve la ranura.
  void deshacer(int slot) { if (slot >= 0 && slot < (int)MAX_ITEMS) it_[slot] = Item{}; }

  // La más antigua que sigue vigente (purga antes lo vencido). nullptr si no hay.
  const Item* siguiente(uint32_t ahora, Borrados& b, int& slot) {
    purgar(ahora, b);
    const Item* mejor = nullptr; slot = -1;
    for (size_t i = 0; i < MAX_ITEMS; i++) {
      if (!it_[i].usado) continue;
      if (!mejor || (uint32_t)(ahora - it_[i].tMs) > (uint32_t)(ahora - mejor->tMs)) { mejor = &it_[i]; slot = (int)i; }   // mayor edad = más antigua (con vuelta de millis)
    }
    return mejor;
  }
  void intento(int slot) { if (slot >= 0 && slot < (int)MAX_ITEMS && it_[slot].usado) it_[slot].intentos++; }
  void confirmar(int slot) { deshacer(slot); }                 // entrega confirmada: sale de la cola

  // Pasó otra tarjeta: lo de las demás personas se va (una consulta no se contesta a otro).
  void cambioTarjeta(const uint8_t* uid, size_t n, Borrados& b) { ajenas(uid, n, b); }
  void vaciar(Borrados& b) { for (size_t i = 0; i < MAX_ITEMS; i++) if (it_[i].usado) { b.slot[b.n++] = (uint8_t)i; it_[i] = Item{}; } }

  size_t cuantas() const { size_t c = 0; for (auto& x : it_) c += x.usado; return c; }
  const Item& item(size_t i) const { return it_[i]; }
  static uint32_t edadS(const Item& i, uint32_t ahora) { return (uint32_t)(ahora - i.tMs) / 1000; }

 private:
  void purgar(uint32_t ahora, Borrados& b) {
    for (size_t i = 0; i < MAX_ITEMS; i++)
      if (it_[i].usado && (uint32_t)(ahora - it_[i].tMs) >= VIDA_MS) { b.slot[b.n++] = (uint8_t)i; it_[i] = Item{}; }
  }
  void ajenas(const uint8_t* uid, size_t n, Borrados& b) {
    for (size_t i = 0; i < MAX_ITEMS; i++)
      if (it_[i].usado && !(it_[i].uidN == n && memcmp(it_[i].uid, uid, n) == 0)) { b.slot[b.n++] = (uint8_t)i; it_[i] = Item{}; }
  }
  Item it_[MAX_ITEMS];
};

}  // namespace cola
