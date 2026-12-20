// Máquina de estados del módulo (firmware/PROTOCOLO.md, «Reglas del módulo»). C++ puro, sin Arduino:
// corre igual en la ESP32 y en el PC (firmware/esp32/pruebas/nativas/test_maquina.cpp).
// Todo lo que toca hardware pasa por `Plataforma`; la máquina solo decide.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include "protocolo.h"

namespace maq {

// Mismos números que `maquina` en ESTADO.
enum Estado : uint8_t { ARRANQUE = 0, REPOSO = 1, CON_TARJETA = 2, CAPTANDO = 3, ESPERANDO = 4, HABLANDO = 5, FALLA = 6 };

// Mismos números que `sonido` en ACUSE.
enum Sonido : uint8_t { S_TE_ESCUCHE = 0, S_ERROR = 1, S_ACEPTADA = 2, S_RECHAZADA = 3, N_SONIDOS = 4 };

// Mismos números que `patron` en LED.
enum Patron : uint8_t { L_APAGADO = 0, L_FIJO = 1, L_LENTO = 2, L_RAPIDO = 3, L_DOBLE = 4, N_PATRONES = 5 };

// `codigo` de ERROR: pieza «enlace» y pieza «mic».
enum CodigoEnlace : uint8_t { E_SIN_RESPUESTA = 1, E_SE_CORTO_LA_VOZ = 2, E_MODO_LOCAL = 3 };
enum CodigoMic : uint8_t { E_MIC_MUDO = 1, E_MIC_TOPE = 2 };

constexpr uint32_t REBOTE_MS = 30;
constexpr uint32_t MISMA_TARJETA_MS = 1500;
constexpr uint32_t TURNO_MS = 30UL * 60 * 1000;     // el servidor cierra el turno a los 30 min (modulo.mjs, TURNO_MS)
constexpr uint32_t TOPE_CAPTURA_MS = 15000;
constexpr uint32_t MIC_MUDO_MS = 500;               // capturando y sin bloques del micrófono
constexpr uint32_t ESPERA_PC_MS = 8000;             // tras AUDIO_FIN, sin respuesta del PC
constexpr uint32_t VOZ_CORTADA_MS = 3000;           // hablando y sin audio nuevo
constexpr uint32_t SIN_PC_MS = 30000;               // sin nada del PC: modo local
constexpr uint32_t PERIODO_ESTADO_MS = 5000;
constexpr uint32_t LED_PC_MS = 5000;               // un patrón pedido por el PC dura 5 s o hasta el próximo cambio de estado
constexpr uint32_t MUESTRAS_POR_S = 16000;

struct Nota { uint16_t hz; uint16_t ms; };          // hz = 0: silencio
const Nota* tonos(Sonido s, size_t* n);
uint32_t duracionMs(Sonido s);

// Nivel del LED (true = encendido) de un patrón en el instante `ms`.
bool ledNivel(uint8_t patron, uint32_t ms);

// Lo que la máquina necesita del mundo.
class Plataforma {
 public:
  virtual ~Plataforma() {}
  virtual void enviar(uint8_t tipo, const uint8_t* payload, size_t largo) = 0;   // pone SEQ y CRC y escribe en el enlace
  virtual void sonar(Sonido s) = 0;                                              // pitido local, sin esperar a nadie
  virtual void volumen(uint8_t pct) = 0;
  virtual void capturar(bool activo) = 0;                                        // abre o cierra la compuerta del micrófono
  virtual void reproducir(const uint8_t* pcm, size_t n) = 0;                     // PCM s16 LE hacia el parlante
  virtual uint32_t memoriaLibre() = 0;
};

class Maquina {
 public:
  Maquina(Plataforma& p, const char* modulo, uint8_t vMayor, uint8_t vMenor, uint8_t vParche)
      : p_(p), modulo_(modulo), vMayor_(vMayor), vMenor_(vMenor), vParche_(vParche) {}

  // Arranque completo: manda HOLA y pasa a reposo (o a FALLA si antes falló una pieza crítica).
  void iniciar(uint32_t ms);
  // Una pieza no arrancó. `critica`: sin ella el módulo no puede cumplir su función (micrófono): queda en FALLA.
  void falla(uint8_t pieza, uint8_t codigo, const char* detalle, bool critica);

  void paso(uint32_t ms);                                    // timers; llamar en cada vuelta del loop
  void boton(bool apretado, uint32_t ms);                    // lectura cruda del pin, ya como «apretado = true»
  void tarjeta(const uint8_t* uid, size_t n, uint32_t ms);   // UID crudo de 4, 7 o 10 bytes
  void audioMic(const int16_t* muestras, size_t n, uint32_t ms);
  void recibir(const proto::Trama& t, uint32_t ms);          // trama válida del PC
  // El servidor contestó (modo wifi): cuenta como «el PC sigue vivo» sin mandar nada. Un PING haría que la máquina responda ESTADO.
  void vivo(uint32_t ms) { tPcVisto_ = ms; modoLocal_ = false; }
  // Cuánto espera la respuesta tras AUDIO_FIN. Por USB el PC contesta en ~1 s (8 s por defecto). Por wifi la respuesta incluye subir el
  // audio, la voz a texto, el agente y el texto a voz: se midieron 5 a 12 s, así que ese modo pide más. Fuera de 2 a 60 s se ignora.
  // Sin red no hay quien conteste: acepta la tarjeta sin esperar los 30 s del silencio del PC (lo llama el firmware cuando sabe que no hay wifi).
  void forzarLocal() { modoLocal_ = true; }
  bool fijarEsperaPc(uint32_t ms) { if (ms < 2000 || ms > 60000) return false; esperaPcMs_ = ms; return true; }

  Estado estado() const { return estado_; }
  uint8_t patronLed() const;
  bool modoLocal() const { return modoLocal_; }
  bool turnoVigente(uint32_t ms) const { return turno_ && (uint32_t)(ms - tTurno_) < TURNO_MS; }
  uint32_t tramasAudioEnviadas() const { return tramasAudio_; }
  uint32_t tramasMalas() const { return tramasMalas_; }

 private:
  void asentarBoton(uint32_t ms);                            // antirrebote
  void pulsar(uint32_t ms);
  void soltar(uint32_t ms);
  void enviarBoton(bool apretado);
  void enviarEstado(uint32_t ms);
  void enviarHola();
  void enviarError(uint8_t pieza, uint8_t codigo, const char* detalle);
  void cambiar(Estado e, uint32_t ms);
  void siguiente(uint32_t ms);                               // fin de respuesta o de error: «con tarjeta» si el turno sigue, si no reposo
  void terminarCaptura(uint8_t motivo, uint32_t ms);
  void atenderRol(const proto::Trama& t, uint32_t ms);

  Plataforma& p_;
  const char* modulo_;
  uint8_t vMayor_, vMenor_, vParche_;

  Estado estado_ = ARRANQUE;
  uint32_t esperaPcMs_ = ESPERA_PC_MS;
  uint8_t ledPc_ = 0xFF;                                     // patrón pedido por el PC; 0xFF = el de la máquina
  uint32_t tEstado_ = 0, tTurno_ = 0, tPcVisto_ = 0, tEstadoPeriodico_ = 0;
  bool turno_ = false, modoLocal_ = false, pingVisto_ = false, falloCritico_ = false;
  uint32_t tLedPc_ = 0;

  bool crudo_ = false, firme_ = false;
  uint32_t tCrudo_ = 0;

  uint8_t uid_[10] = {0};
  uint8_t uidN_ = 0;
  uint32_t tUid_ = 0;
  bool uidValido_ = false;

  uint32_t tPulsacion_ = 0, tCapturaDesde_ = 0, tUltimoBloque_ = 0, muestras_ = 0, tramasAudio_ = 0;
  uint32_t tUltimaVoz_ = 0, tramasMalas_ = 0;
};

}  // namespace maq
