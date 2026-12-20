// Reglas de la cola sin red: 5 consultas, 10 minutos, borrado al cambiar de tarjeta, al confirmar y al vaciar.
#include <stdio.h>
#include "cola_politica.h"
using namespace cola;

static int fallas = 0, total = 0;
#define VERIFICAR(c, ...) do { total++; if (!(c)) { fallas++; printf("FALLA %s:%d: ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

static const uint8_t A[4] = {1, 2, 3, 4}, B[4] = {9, 9, 9, 9};
static const uint8_t A7[7] = {1, 2, 3, 4, 0, 0, 0};

static void prueba_tope_de_cinco() {
  VERIFICAR(MAX_ITEMS == 5 && VIDA_MS == 600000, "las cifras de DECISIONES.md: 5 consultas y 10 min");
  Politica p; Politica::Borrados b;
  for (int i = 0; i < 5; i++) VERIFICAR(p.ofrecer(A, 4, 1000 + i, 100, b) == i, "ranura %d", i);
  VERIFICAR(p.cuantas() == 5, "5 en cola");
  VERIFICAR(p.ofrecer(A, 4, 2000, 100, b) == -1, "la sexta no entra");
  VERIFICAR(p.cuantas() == 5 && b.n == 0, "y no borra nada");
  p.confirmar(2);
  VERIFICAR(p.ofrecer(A, 4, 3000, 100, b) == 2, "al confirmar una, vuelve a caber (ranura 2)");
}

static void prueba_diez_minutos() {
  Politica p; Politica::Borrados b;
  p.ofrecer(A, 4, 0, 100, b);
  p.ofrecer(A, 4, 300000, 100, b);
  int s; Politica::Borrados c;
  VERIFICAR(p.siguiente(VIDA_MS - 1, c, s) && s == 0 && c.n == 0, "a 9:59 sigue vigente");
  Politica::Borrados d;
  const Item* x = p.siguiente(VIDA_MS, d, s);
  VERIFICAR(d.n == 1 && d.slot[0] == 0, "a los 10:00 la primera se borra (%zu)", d.n);
  VERIFICAR(x && s == 1, "queda la segunda");
  Politica::Borrados e;
  VERIFICAR(p.siguiente(VIDA_MS + 300000, e, s) == nullptr && p.cuantas() == 0, "después de 15:00 no queda nada");
  VERIFICAR(e.n == 1, "y se pide borrar la segunda");
}

static void prueba_vencida_libera_lugar() {
  Politica p; Politica::Borrados b;
  for (int i = 0; i < 5; i++) p.ofrecer(A, 4, 0, 100, b);
  Politica::Borrados c;
  VERIFICAR(p.ofrecer(A, 4, VIDA_MS, 100, c) >= 0 && c.n == 5, "las 5 vencidas se purgan y la nueva entra");
}

static void prueba_cambio_de_tarjeta() {
  Politica p; Politica::Borrados b;
  p.ofrecer(A, 4, 0, 100, b); p.ofrecer(A, 4, 10, 100, b);
  Politica::Borrados c;
  p.cambioTarjeta(B, 4, c);
  VERIFICAR(c.n == 2 && p.cuantas() == 0, "otra tarjeta: se borra todo lo de la anterior (%zu)", c.n);
  p.ofrecer(A, 4, 0, 100, b);
  Politica::Borrados d;
  p.cambioTarjeta(A, 4, d);
  VERIFICAR(d.n == 0 && p.cuantas() == 1, "la misma tarjeta no borra");
  Politica::Borrados e;
  p.cambioTarjeta(A7, 7, e);
  VERIFICAR(e.n == 1, "mismo prefijo pero otro largo es otra tarjeta");
  Politica::Borrados f;
  p.ofrecer(A, 4, 5, 100, b);
  int r = p.ofrecer(B, 4, 6, 100, f);
  VERIFICAR(r >= 0 && f.n == 1 && p.cuantas() == 1, "guardar con otra tarjeta borra lo de la anterior");
}

static void prueba_orden_y_vuelta_de_reloj() {
  Politica p; Politica::Borrados b;
  p.ofrecer(A, 4, 1000, 100, b); p.ofrecer(A, 4, 2000, 100, b);
  p.confirmar(0);
  VERIFICAR(p.ofrecer(A, 4, 3000, 100, b) == 0, "la ranura 0 se reutiliza con una consulta más nueva");
  int s; Politica::Borrados c;
  p.siguiente(6000, c, s);
  VERIFICAR(s == 1, "primero la más antigua (tMs 2000, ranura 1), no la primera ranura (%d)", s);
  Politica q;
  q.ofrecer(A, 4, 0xFFFFFF00u, 100, b); q.ofrecer(A, 4, 0x00000100u, 100, b);
  const Item* x = q.siguiente(0x00000200u, c, s);
  VERIFICAR(x && s == 0, "con la vuelta de millis() la de antes de la vuelta es la más antigua (%d)", s);
  VERIFICAR(x && Politica::edadS(*x, 0x00000200u) == (0x200u + 0x100u) / 1000, "edad con la vuelta");
}

static void prueba_malos_argumentos() {
  Politica p; Politica::Borrados b;
  VERIFICAR(p.ofrecer(A, 0, 0, 1, b) == -1 && p.ofrecer(A, 11, 0, 1, b) == -1, "UID de largo 0 u 11 no entra");
  p.deshacer(-1); p.deshacer(99); p.confirmar(7); p.intento(-3);
  VERIFICAR(p.cuantas() == 0, "ranuras fuera de rango se ignoran");
  p.ofrecer(A, 4, 0, 10, b);
  Politica::Borrados c; p.vaciar(c);
  VERIFICAR(c.n == 1 && p.cuantas() == 0, "vaciar borra todo");
  int s; Politica::Borrados d;
  VERIFICAR(p.siguiente(0, d, s) == nullptr && s == -1, "sin nada no hay siguiente");
}

int main() {
  prueba_tope_de_cinco(); prueba_diez_minutos(); prueba_vencida_libera_lugar(); prueba_cambio_de_tarjeta();
  prueba_orden_y_vuelta_de_reloj(); prueba_malos_argumentos();
  if (fallas) printf("test_cola: %d fallas de %d\n", fallas, total); else printf("test_cola: todo OK (%d verificaciones)\n", total);
  return fallas ? 1 : 0;
}
