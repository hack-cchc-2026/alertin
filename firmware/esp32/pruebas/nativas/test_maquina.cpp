// Pruebas nativas (en el PC) de la máquina de estados del módulo, con una plataforma falsa.
// Compilar y correr:  firmware/esp32/pruebas/nativas/correr.sh
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <vector>
#include "maquina.h"

using namespace maq;
typedef std::vector<uint8_t> Bytes;
static int fallos = 0, pruebas = 0;

#define VERIFICAR(cond, ...) do { pruebas++; if (!(cond)) { fallos++; printf("FALLA %s:%d  ", __FILE__, __LINE__); printf(__VA_ARGS__); printf("\n"); } } while (0)

struct Enviada { uint8_t tipo; Bytes payload; uint32_t ms; };
struct Pitido { Sonido s; uint32_t ms; };

// Plataforma falsa: anota todo lo que la máquina le pide.
struct Falsa : Plataforma {
  uint32_t* reloj = nullptr;
  std::vector<Enviada> enviadas;
  std::vector<Pitido> pitidos;
  std::vector<int> volumenes;
  bool capturando = false;
  int capturas = 0;
  size_t bytesReproducidos = 0;
  void enviar(uint8_t tipo, const uint8_t* p, size_t n) override { enviadas.push_back({tipo, Bytes(p, p + n), *reloj}); }
  void sonar(Sonido s) override { pitidos.push_back({s, *reloj}); }
  void volumen(uint8_t pct) override { volumenes.push_back(pct); }
  void capturar(bool a) override { if (a && !capturando) capturas++; capturando = a; }
  void reproducir(const uint8_t*, size_t n) override { bytesReproducidos += n; }
  uint32_t memoriaLibre() override { return 123456; }
  int contar(uint8_t tipo) const { int c = 0; for (auto& e : enviadas) if (e.tipo == tipo) c++; return c; }
  const Enviada* ultima(uint8_t tipo) const { for (size_t i = enviadas.size(); i-- > 0;) if (enviadas[i].tipo == tipo) return &enviadas[i]; return nullptr; }
};

struct Mundo {
  uint32_t t = 1000;
  Falsa f;
  Maquina m;
  Mundo() : m(f, "RAD-2", 0, 1, 0) { f.reloj = &t; }
  void avanzar(uint32_t ms) { for (uint32_t i = 0; i < ms; i += 5) { t += 5; m.paso(t); } }
  void iniciar() { m.iniciar(t); }
  void apretar() { m.boton(true, t); avanzar(40); }
  void soltar() { m.boton(false, t); avanzar(40); }
  void tarjeta4() { const uint8_t u[4] = {0xDE, 0xAD, 0xBE, 0xEF}; m.tarjeta(u, 4, t); }
  void pc(uint8_t tipo, const Bytes& p = Bytes()) {
    proto::Trama tr{tipo, 0, (uint16_t)p.size(), p.data()};
    m.recibir(tr, t);
  }
  void rol(bool permitido) { pc(proto::ROL, Bytes{(uint8_t)permitido, 3, 'a', 'b', 'c', 2, 'x', 'y'}); }
  void bloque() { int16_t b[480]; for (int i = 0; i < 480; i++) b[i] = (int16_t)(i * 40 - 9000); m.audioMic(b, 480, t); }
  // Habla `ms` milisegundos mandando un bloque de 30 ms cada 30 ms.
  void hablar(uint32_t ms) { for (uint32_t i = 0; i < ms; i += 30) { bloque(); avanzar(30); } }
  void consultaLista() { iniciar(); tarjeta4(); rol(true); }
};

static void prueba_arranque() {
  Mundo w;
  VERIFICAR(w.m.estado() == ARRANQUE, "antes de iniciar");
  w.iniciar();
  VERIFICAR(w.m.estado() == REPOSO, "tras iniciar queda en reposo");
  const Enviada* h = w.f.ultima(proto::HOLA);
  VERIFICAR(h && h->payload.size() == 6 + 5 && h->payload[0] == 1 && h->payload[1] == 0 && h->payload[2] == 1 &&
            h->payload[4] == 0xFF && h->payload[5] == 0xFF && memcmp(h->payload.data() + 6, "RAD-2", 5) == 0, "HOLA bien armado");
  VERIFICAR(w.m.patronLed() == L_LENTO, "reposo parpadea lento");
}

static void prueba_falla_critica() {
  Mundo w;
  w.m.falla(proto::P_MIC, 3, "no arranca el I2S", true);
  w.iniciar();
  VERIFICAR(w.m.estado() == FALLA, "con el micrófono muerto queda en FALLA");
  VERIFICAR(w.f.contar(proto::ERROR) == 1, "una trama ERROR");
  w.tarjeta4(); w.rol(true); w.apretar();
  VERIFICAR(w.m.estado() == FALLA && w.f.capturas == 0, "en FALLA nunca capta");
  VERIFICAR(w.f.contar(proto::AUDIO) == 0, "ni una trama AUDIO");
  VERIFICAR(w.m.patronLed() == L_RAPIDO, "FALLA parpadea rápido");
}

static void prueba_tarjeta_y_rol() {
  Mundo w; w.iniciar();
  w.tarjeta4();
  VERIFICAR(w.m.estado() == CON_TARJETA && w.f.contar(proto::TARJETA) == 1, "la tarjeta manda TARJETA y pasa a con tarjeta");
  VERIFICAR(w.f.ultima(proto::TARJETA)->payload == (Bytes{0xDE, 0xAD, 0xBE, 0xEF}), "UID crudo");
  w.avanzar(500); w.tarjeta4();
  VERIFICAR(w.f.contar(proto::TARJETA) == 1, "la misma tarjeta pegada al lector no se repite antes de 1,5 s");
  w.avanzar(2000); w.tarjeta4();
  VERIFICAR(w.f.contar(proto::TARJETA) == 2, "pasada otra vez después de 1,5 s sí cuenta");
  w.rol(true);
  VERIFICAR(w.f.pitidos.size() == 1 && w.f.pitidos[0].s == S_ACEPTADA && w.m.estado() == CON_TARJETA, "ROL permitido: pitido de aceptada");
  w.rol(false);
  VERIFICAR(w.f.pitidos.back().s == S_RECHAZADA && w.m.estado() == REPOSO, "ROL rechazado: pitido y vuelta a reposo");
  const uint8_t malo[5] = {1, 2, 3, 4, 5};
  w.m.tarjeta(malo, 5, w.t);
  VERIFICAR(w.f.contar(proto::TARJETA) == 2, "UID de largo inválido se ignora");
  const uint8_t siete[7] = {1, 2, 3, 4, 5, 6, 7};
  w.m.tarjeta(siete, 7, w.t);
  VERIFICAR(w.f.ultima(proto::TARJETA)->payload.size() == 7, "UID de 7 bytes vale");
  w.pc(proto::ROL, Bytes{1, 9, 'a'});
  VERIFICAR(w.m.tramasMalas() == 1, "ROL con largos que no cuadran es trama mala");
}

static void prueba_consulta_completa() {
  Mundo w; w.consultaLista();
  size_t pitidos0 = w.f.pitidos.size();
  uint32_t t0 = w.t;
  w.m.boton(true, w.t);
  w.avanzar(40);
  VERIFICAR(w.m.estado() == CAPTANDO, "botón con tarjeta: captando");
  VERIFICAR(w.f.pitidos.size() == pitidos0 + 1 && w.f.pitidos.back().s == S_TE_ESCUCHE, "suena «te escuché»");
  VERIFICAR(w.f.pitidos.back().ms - t0 < 100, "acuse local en %u ms (tope 1000)", (unsigned)(w.f.pitidos.back().ms - t0));
  VERIFICAR(w.f.capturando, "compuerta del micrófono abierta");
  w.bloque();   // llega durante el pitido: se descarta
  VERIFICAR(w.f.contar(proto::AUDIO) == 0, "el audio del pitido no se manda");
  w.avanzar(150);
  w.hablar(1200);
  int n = w.f.contar(proto::AUDIO);
  VERIFICAR(n == 40, "1200 ms de voz = 40 tramas de 30 ms (hay %d)", n);
  VERIFICAR(w.f.ultima(proto::AUDIO)->payload.size() == 960, "tramas de 960 bytes");
  w.soltar();
  VERIFICAR(w.m.estado() == ESPERANDO && !w.f.capturando, "al soltar: esperando y micrófono cerrado");
  const Enviada* fin = w.f.ultima(proto::AUDIO_FIN);
  VERIFICAR(fin && fin->payload[0] == 0, "AUDIO_FIN motivo 0 (soltó)");
  unsigned dur = fin ? fin->payload[1] | (fin->payload[2] << 8) : 0;
  VERIFICAR(dur == 1200, "duración %u ms", dur);
  VERIFICAR(w.f.contar(proto::BOTON) == 2, "BOTON al apretar y al soltar");
  w.bloque();
  VERIFICAR(w.f.contar(proto::AUDIO) == n, "con el botón suelto no sale audio aunque el micrófono entregue");
  w.pc(proto::AUDIO_BAJADA, Bytes(960, 1));
  VERIFICAR(w.m.estado() == HABLANDO && w.f.bytesReproducidos == 960, "llega la voz: hablando");
  w.pc(proto::AUDIO_FIN_BAJADA);
  VERIFICAR(w.m.estado() == CON_TARJETA, "fin de la voz: vuelve a con tarjeta (el turno sigue)");
}

static void prueba_sin_tarjeta() {
  Mundo w; w.iniciar();
  w.apretar();
  VERIFICAR(w.m.estado() == REPOSO && w.f.capturas == 0, "sin tarjeta no se capta");
  VERIFICAR(w.f.pitidos.size() == 1 && w.f.pitidos[0].s == S_ERROR, "pitido de error");
  VERIFICAR(w.f.contar(proto::BOTON) == 1, "el monitor igual ve el botón");
  w.bloque();
  VERIFICAR(w.f.contar(proto::AUDIO) == 0 && w.f.contar(proto::AUDIO_FIN) == 0, "ni audio ni fin");
}

static void prueba_toque_corto() {
  Mundo w; w.consultaLista();
  w.apretar(); w.soltar();   // 40 ms: ni alcanza a pasar el pitido
  VERIFICAR(w.m.estado() == CON_TARJETA, "toque muy corto no deja esperando una respuesta que no viene");
  const Enviada* fin = w.f.ultima(proto::AUDIO_FIN);
  VERIFICAR(fin && fin->payload[1] == 0 && fin->payload[2] == 0, "AUDIO_FIN con 0 ms");
}

static void prueba_tope() {
  Mundo w; w.consultaLista();
  w.apretar();
  w.avanzar(150);
  w.hablar(16500);
  VERIFICAR(w.f.contar(proto::AUDIO_FIN) == 1, "un solo AUDIO_FIN al llegar al tope (hay %d)", w.f.contar(proto::AUDIO_FIN));
  const Enviada* fin = w.f.ultima(proto::AUDIO_FIN);
  unsigned dur = fin ? fin->payload[1] | (fin->payload[2] << 8) : 0;
  VERIFICAR(fin && fin->payload[0] == 1 && dur == 15000, "motivo 1, 15000 ms (motivo %d, %u ms)", fin ? fin->payload[0] : -1, dur);
  VERIFICAR(w.f.contar(proto::AUDIO) == 500, "500 tramas = 15 s (hay %d)", w.f.contar(proto::AUDIO));
  VERIFICAR(w.m.estado() == ESPERANDO || w.m.estado() == CON_TARJETA, "tras el tope ya no capta");
  w.soltar();
  VERIFICAR(w.f.contar(proto::AUDIO_FIN) == 1, "soltar después del tope no repite el fin");
}

static void prueba_pc_calla() {
  Mundo w; w.consultaLista();
  w.apretar(); w.avanzar(150); w.hablar(900); w.soltar();
  VERIFICAR(w.m.estado() == ESPERANDO, "esperando");
  w.avanzar(7500);
  VERIFICAR(w.m.estado() == ESPERANDO, "a los ~8 s todavía no");
  size_t p0 = w.f.pitidos.size();
  w.avanzar(1000);
  const Enviada* e = w.f.ultima(proto::ERROR);
  VERIFICAR(e && e->payload[0] == proto::P_ENLACE && e->payload[1] == E_SIN_RESPUESTA, "ERROR enlace «sin respuesta»");
  VERIFICAR(w.f.pitidos.size() == p0 + 1 && w.f.pitidos.back().s == S_ERROR, "pitido de error");
  VERIFICAR(w.m.estado() == CON_TARJETA, "vuelve a con tarjeta (el turno sigue)");
}

static void prueba_espera_configurable() {
  Mundo w; w.consultaLista();
  VERIFICAR(!w.m.fijarEsperaPc(1999) && !w.m.fijarEsperaPc(60001) && !w.m.fijarEsperaPc(0), "fuera de 2 a 60 s se ignora");
  VERIFICAR(w.m.fijarEsperaPc(25000), "25 s vale");
  w.apretar(); w.avanzar(150); w.hablar(900); w.soltar();
  w.avanzar(20000);
  VERIFICAR(w.m.estado() == ESPERANDO && w.f.ultima(proto::ERROR) == nullptr, "a los 20 s sigue esperando (por wifi la voz tarda 5 a 12 s)");
  w.pc(proto::AUDIO_BAJADA, Bytes(960, 1));
  VERIFICAR(w.m.estado() == HABLANDO, "una respuesta que llega a los 20 s se reproduce");
  Mundo v; v.consultaLista();
  v.m.fijarEsperaPc(25000);
  v.apretar(); v.avanzar(150); v.hablar(900); v.soltar();
  v.avanzar(25500);
  const Enviada* e = v.f.ultima(proto::ERROR);
  VERIFICAR(e && e->payload[1] == E_SIN_RESPUESTA && v.m.estado() == CON_TARJETA, "pasado el plazo configurado, error y vuelve a con tarjeta");
  std::string det(e ? (const char*)e->payload.data() + 2 : "", e ? e->payload.size() - 2 : 0);
  VERIFICAR(det.find("25 s") != std::string::npos, "el detalle dice el plazo real («%s»)", det.c_str());
}

static void prueba_voz_cortada() {
  Mundo w; w.consultaLista();
  w.apretar(); w.avanzar(150); w.hablar(900); w.soltar();
  w.pc(proto::AUDIO_BAJADA, Bytes(960, 1));
  w.avanzar(3100);
  const Enviada* e = w.f.ultima(proto::ERROR);
  VERIFICAR(e && e->payload[1] == E_SE_CORTO_LA_VOZ && w.m.estado() == CON_TARJETA, "si el PC deja de mandar voz, avisa y vuelve");
}

static void prueba_voz_sin_audio() {
  Mundo w; w.consultaLista();
  w.apretar(); w.avanzar(150); w.hablar(900); w.soltar();
  w.pc(proto::AUDIO_FIN_BAJADA);
  VERIFICAR(w.m.estado() == CON_TARJETA && w.f.bytesReproducidos == 0, "respuesta sin voz: AUDIO_FIN solo cierra la espera");
}

static void prueba_mic_mudo() {
  Mundo w; w.consultaLista();
  w.apretar();   // y el micrófono no entrega nada
  w.avanzar(700);
  const Enviada* e = w.f.ultima(proto::ERROR);
  VERIFICAR(e && e->payload[0] == proto::P_MIC && e->payload[1] == E_MIC_MUDO, "ERROR mic");
  const Enviada* fin = w.f.ultima(proto::AUDIO_FIN);
  VERIFICAR(fin && fin->payload[0] == 2 && !w.f.capturando, "AUDIO_FIN motivo 2 y micrófono cerrado");
  VERIFICAR(w.m.estado() == CON_TARJETA, "no se queda esperando");
}

static void prueba_rebote() {
  Mundo w; w.consultaLista();
  w.m.boton(true, w.t); w.avanzar(10); w.m.boton(false, w.t); w.avanzar(40);
  VERIFICAR(w.m.estado() == CON_TARJETA && w.f.contar(proto::BOTON) == 0, "un pulso de 10 ms es ruido");
  w.m.boton(true, w.t); w.avanzar(10); w.m.boton(false, w.t); w.avanzar(5); w.m.boton(true, w.t); w.avanzar(40);
  VERIFICAR(w.m.estado() == CAPTANDO && w.f.contar(proto::BOTON) == 1, "rebotes al apretar cuentan como una sola pulsación");
}

static void prueba_ping() {
  Mundo w; w.iniciar();
  w.pc(proto::PING);
  VERIFICAR(w.f.contar(proto::HOLA) == 2 && w.f.contar(proto::ESTADO) == 1, "primer PING: HOLA otra vez y ESTADO");
  w.pc(proto::PING);
  VERIFICAR(w.f.contar(proto::HOLA) == 2 && w.f.contar(proto::ESTADO) == 2, "los siguientes: solo ESTADO");
  const Enviada* e = w.f.ultima(proto::ESTADO);
  VERIFICAR(e && e->payload.size() == 10 && e->payload[0] == REPOSO, "ESTADO con la máquina en reposo");
  uint32_t heap = e ? e->payload[1] | (e->payload[2] << 8) | (e->payload[3] << 16) | ((uint32_t)e->payload[4] << 24) : 0;
  VERIFICAR(heap == 123456, "heap %u", (unsigned)heap);
}

static void prueba_estado_periodico() {
  Mundo w; w.iniciar();
  w.pc(proto::PING);
  int n0 = w.f.contar(proto::ESTADO);
  for (int i = 0; i < 20; i++) { w.avanzar(1000); w.pc(proto::PING); }   // 20 s con el PC vivo
  int n = w.f.contar(proto::ESTADO) - n0 - 20;
  VERIFICAR(n >= 3 && n <= 4, "ESTADO cada 5 s sin contar los PING (hay %d en 20 s)", n);
}

static void prueba_modo_local() {
  Mundo w; w.iniciar();
  w.avanzar(29000);
  VERIFICAR(!w.m.modoLocal(), "a los 29 s aún no");
  w.avanzar(2000);
  VERIFICAR(w.m.modoLocal(), "sin PC por 30 s: modo local");
  const Enviada* e = w.f.ultima(proto::ERROR);
  VERIFICAR(e && e->payload[1] == E_MODO_LOCAL, "avisa una vez");
  int errores = w.f.contar(proto::ERROR);
  w.avanzar(5000);
  VERIFICAR(w.f.contar(proto::ERROR) == errores, "no repite el aviso");
  w.tarjeta4();
  VERIFICAR(w.f.pitidos.size() == 1 && w.f.pitidos[0].s == S_ACEPTADA, "sin PC, la tarjeta se acepta con pitido local");
  w.pc(proto::PING);
  VERIFICAR(!w.m.modoLocal(), "el PC vuelve: sale del modo local");
}

static void prueba_vivo_por_wifi() {
  Mundo w; w.iniciar();
  for (int i = 0; i < 20; i++) { w.avanzar(2000); w.m.vivo(w.t); }                       // 40 s con el servidor contestando la telemetría
  VERIFICAR(!w.m.modoLocal(), "con el servidor vivo no entra al modo local");
  w.avanzar(31000);
  VERIFICAR(w.m.modoLocal(), "si deja de contestar, 30 s después sí");
  int estados = w.f.contar(proto::ESTADO);
  w.m.vivo(w.t);
  VERIFICAR(!w.m.modoLocal(), "vivo() lo saca del modo local");
  VERIFICAR(w.f.contar(proto::ESTADO) == estados, "vivo() no manda nada (un PING respondería ESTADO)");
}

static void prueba_turno() {
  Mundo w; w.consultaLista();
  w.avanzar(30UL * 60 * 1000 - 1000);
  VERIFICAR(w.m.estado() == CON_TARJETA, "a los 29 min el turno sigue");
  w.pc(proto::PING);   // el PC sigue vivo; el turno es de la tarjeta
  w.avanzar(2000);
  VERIFICAR(w.m.estado() == REPOSO, "a los 30 min el turno vence");
  w.apretar();
  VERIFICAR(w.f.capturas == 0, "turno vencido: no capta");
}

static void prueba_led() {
  Mundo w; w.iniciar();
  w.pc(proto::LED, Bytes{L_RAPIDO});
  VERIFICAR(w.m.patronLed() == L_RAPIDO, "el PC fija el patrón");
  w.avanzar(5100);
  VERIFICAR(w.m.patronLed() == L_LENTO, "a los 5 s vuelve al de la máquina");
  w.pc(proto::LED, Bytes{L_APAGADO});
  w.tarjeta4();
  VERIFICAR(w.m.patronLed() == L_FIJO, "un cambio de estado borra el patrón del PC");
  w.pc(proto::LED, Bytes{9});
  VERIFICAR(w.m.tramasMalas() == 1, "patrón inválido es trama mala");
  int enc = 0;
  for (uint32_t ms = 0; ms < 3000; ms++) enc += ledNivel(L_LENTO, ms);
  VERIFICAR(enc == 1500, "lento: 50 %% encendido");
  enc = 0;
  for (uint32_t ms = 0; ms < 3000; ms++) enc += ledNivel(L_RAPIDO, ms);
  VERIFICAR(enc == 1500, "rápido: 50 %% encendido");
  enc = 0;
  for (uint32_t ms = 0; ms < 3000; ms++) enc += ledNivel(L_DOBLE, ms);
  VERIFICAR(enc == 400, "doble destello: 2 x 100 ms cada 1500 ms");
  VERIFICAR(ledNivel(L_FIJO, 123) && !ledNivel(L_APAGADO, 123), "fijo y apagado");
}

static void prueba_acuse_y_volumen() {
  Mundo w; w.iniciar();
  w.pc(proto::ACUSE, Bytes{S_RECHAZADA});
  VERIFICAR(w.f.pitidos.size() == 1 && w.f.pitidos[0].s == S_RECHAZADA, "ACUSE del PC suena");
  w.pc(proto::ACUSE, Bytes{7});
  VERIFICAR(w.f.pitidos.size() == 1 && w.m.tramasMalas() == 1, "ACUSE inválido no suena");
  w.pc(proto::VOLUMEN, Bytes{40});
  w.pc(proto::VOLUMEN, Bytes{101});
  VERIFICAR(w.f.volumenes == std::vector<int>{40} && w.m.tramasMalas() == 2, "VOLUMEN 0..100");
  for (int s = 0; s < N_SONIDOS; s++) VERIFICAR(duracionMs((Sonido)s) > 0 && duracionMs((Sonido)s) < 1000, "sonido %d dura %u ms", s, (unsigned)duracionMs((Sonido)s));
  VERIFICAR(duracionMs(S_TE_ESCUCHE) <= 250, "el «te escuché» es corto: la captura espera a que termine");
}

// Eventos al azar: la regla de oro es que NUNCA sale una trama AUDIO si el botón no estaba apretado.
static void prueba_azar(uint32_t semilla) {
  srand(semilla);
  Mundo w; w.iniciar();
  bool apretado = false; uint32_t tSoltado = 0, tApretado = 0;
  int pulsacionesConCaptura = 0, finesVistos = 0;
  size_t revisadas = 0;
  for (int paso = 0; paso < 60000; paso++) {
    switch (rand() % 10) {
      case 0: apretado = !apretado; if (apretado) tApretado = w.t; else tSoltado = w.t; w.m.boton(apretado, w.t); break;
      case 1: { uint8_t u[10]; for (auto& b : u) b = rand(); static const int L[3] = {4, 7, 10}; w.m.tarjeta(u, L[rand() % 3], w.t); break; }
      case 2: case 3: w.bloque(); break;
      case 4: { Bytes p(rand() % 20); for (auto& b : p) b = rand(); static const uint8_t T[] = {proto::ROL, proto::LED, proto::ACUSE, proto::PING, proto::AUDIO_BAJADA, proto::AUDIO_FIN_BAJADA, proto::FRASE, proto::VOLUMEN, proto::HOLA};
               w.pc(T[rand() % sizeof T], p); break; }
      case 5: w.rol(rand() & 1); break;
      case 6: w.pc(proto::AUDIO_BAJADA, Bytes(2 * (1 + rand() % 480), 3)); break;
      case 7: w.pc(proto::AUDIO_FIN_BAJADA); break;
      default: w.avanzar(5 * (1 + rand() % 40)); if (rand() % 400 == 0) w.avanzar(9000); break;
    }
    w.m.paso(w.t);
    VERIFICAR(w.m.estado() <= FALLA, "estado fuera de rango");
    for (; revisadas < w.f.enviadas.size(); revisadas++) {
      const Enviada& e = w.f.enviadas[revisadas];
      if (e.tipo == proto::AUDIO) {
        bool reciente = apretado || e.ms - tSoltado <= REBOTE_MS + 10;
        VERIFICAR(reciente && e.ms - tApretado < 20000, "AUDIO a los %u ms con el botón suelto desde %u (semilla %u)", (unsigned)e.ms, (unsigned)tSoltado, (unsigned)semilla);
      }
      if (e.tipo == proto::AUDIO_FIN) finesVistos++;
    }
    if (w.f.capturando) VERIFICAR(w.m.estado() == CAPTANDO, "compuerta abierta fuera de CAPTANDO (semilla %u)", (unsigned)semilla);
  }
  pulsacionesConCaptura = w.f.capturas;
  VERIFICAR(finesVistos == pulsacionesConCaptura || finesVistos + 1 == pulsacionesConCaptura, "cada captura termina con un AUDIO_FIN (%d vs %d, semilla %u)", finesVistos, pulsacionesConCaptura, (unsigned)semilla);
}

int main() {
  prueba_arranque();
  prueba_falla_critica();
  prueba_tarjeta_y_rol();
  prueba_consulta_completa();
  prueba_sin_tarjeta();
  prueba_toque_corto();
  prueba_tope();
  prueba_pc_calla();
  prueba_espera_configurable();
  prueba_voz_cortada();
  prueba_voz_sin_audio();
  prueba_mic_mudo();
  prueba_rebote();
  prueba_ping();
  prueba_estado_periodico();
  prueba_modo_local();
  prueba_vivo_por_wifi();
  prueba_turno();
  prueba_led();
  prueba_acuse_y_volumen();
  for (uint32_t s = 1; s <= 20; s++) prueba_azar(s);
  if (fallos) { printf("FALLARON %d de %d verificaciones\n", fallos, pruebas); return 1; }
  printf("OK maquina: %d verificaciones, 0 fallas\n", pruebas);
  return 0;
}
