// Capa de red del módulo por wifi: una tarea de FreeRTOS que habla con el servidor del agente (docs/arquitectura/FIRMWARE-SERVIDOR.md)
// para que el loop del módulo nunca se quede esperando a la red.
//   loop → red:  encolarTrama()        las tramas de la máquina (HOLA, TARJETA, BOTON, ERROR) se vuelven eventos; ESTADO y AUDIO no
//   red → loop:  sacarSalida()         lo que el servidor contestó (ROL, LED), ya como trama para la máquina
//   telemetría:  cada intervalo_s (el servidor lo pide: 1, 2 o 5 s; antes de eso, 5 s)
//   vigilante:   okCuenta() sube con cada respuesta del servidor (cualquier código menor a 500); el loop la usa para no reiniciar
//
// Reglas que cumple: https solo con certificado raíz cargado (nunca setInsecure); http solo contra la red local; el token viaja en la
// cabecera Authorization y nunca en la URL; el módulo lo fija el token (el cuerpo no lleva `modulo`); un evento perdido se descarta
// (la cola en la SD llega en otro hito) en vez de repetirse tarde: una tarjeta vieja no debe abrir un turno.
#pragma once
#include <Arduino.h>
#include "amarilla.h"
#include "enlace_wifi.h"
#include "cola_sd.h"
#include "ota_flash.h"

namespace red {

struct Config {
  const char* ssid;
  const char* clave;
  const char* url;       // base, sin barra final: http://10.0.0.5:8790 o https://...
  const char* token;     // Bearer de ESTE módulo
  const char* ca;        // certificado raíz en PEM, o "" si la URL es http
  const char* version;   // "MAYOR.MENOR.PARCHE"
  Amarilla* pantalla;    // opcional
  const char* otaClave;  // clave pública ECDSA P-256 (130 hex) con la que se verifica el OTA; vacía = no se acepta ninguna actualización
  bool otaNoConfirmar;   // SOLO compilaciones de prueba (ALERTIN_NO_CONFIRMA=1): la imagen nueva nunca se confirma y debe volver sola a la anterior
};

// Lo que el loop le cuenta a la red para la telemetría (se lee sin candado: son enteros pequeños).
struct Foto {
  volatile uint8_t maquina = 0, led = 0;
  volatile bool boton = false;
  volatile uint32_t reiniciosSeguidos = 0;
  volatile int32_t configVersion = -1;   // versión de la configuración remota guardada (-1 = no reportar)
};

class Red {
 public:
  // `guardada`: la configuración remota que la placa tenía guardada en NVS (versión 0 = nunca configurada).
  bool iniciar(const Config& c, const ew::ConfigRemota& guardada);
  bool encolarTrama(uint8_t tipo, const uint8_t* payload, size_t largo);
  bool sacarSalida(ew::Salida& s);
  Foto foto;

  // Control remoto: lo que la plataforma web mandó en la respuesta a la telemetría.
  bool sacarComando(ew::Comando& c);
  bool sacarConfig(ew::ConfigRemota& c);
  void informarResultado(const char* id, bool ok, const char* motivo);   // viaja en la siguiente telemetría
  uint32_t resultadosPendientes() const { return nResultados_; }
  void adelantarTelemetria() { adelantar_ = true; }

  // Consulta por voz: el loop guardó el audio en la SD y pide mandarlo. La respuesta (WAV de 16 kHz) llega como PCM por `leerVoz`.
  //   NADA → SUBIENDO → LLEGANDO → FIN, o FALLA en cualquier punto. `vozListo()` vuelve a NADA cuando el loop ya lo atendió.
  enum EstadoVoz : uint8_t { V_NADA = 0, V_SUBIENDO, V_LLEGANDO, V_FIN, V_FALLA };
  bool pedirConsulta(const char* rutaSD);
  size_t leerVoz(uint8_t* destino, size_t max);
  uint8_t estadoVoz() const { return estadoVoz_; }
  bool vozSinLeer() const { return sbVoz_ && !xStreamBufferIsEmpty(sbVoz_); }
  void vozListo() { estadoVoz_ = V_NADA; }
  bool sdOcupada() const { return sdOcupada_; }     // el loop no sondea el lector mientras la red lee la SD (mismo bus SPI)

  // Modo sin red. Sin red (o con el servidor caído) la consulta se guarda cifrada en la SD y se manda al volver; mientras tanto suena la
  // frase pregrabada «en_cola». Las frases las baja de la plataforma cuando hay red. Reglas en lib/cola_sd/cola_politica.h.
  void iniciarCola();                                               // tras montar la SD: clave nueva en RAM y carpeta vacía
  void tarjetaPresentada(const uint8_t* uid, size_t n);             // cada lectura del RC522: otra tarjeta borra la cola de la anterior
  void fijarReposo(bool r) { reposo_ = r; }                         // la cola y las frases solo usan la SD cuando nadie la necesita
  size_t consultasEnCola() const { return enCola_; }
  uint32_t entregadas() const { return entregadas_; }

  // Actualización remota (OTA). La orden llega en la respuesta a la telemetría; la placa solo la ejecuta en reposo, con la firma verificada.
  // La imagen nueva arranca «a prueba»: se confirma con wifi + una respuesta 200 del servidor, y si no, vuelve a la anterior.
  bool otaEnCurso() const { return otaEnCurso_; }       // el loop no reinicia la placa mientras se descarga
  bool otaAPrueba() const { return confirmador_.activo(); }

  uint32_t okCuenta() const { return okCuenta_; }
  bool wifiArriba() const;

 private:
  static void tareaEstatica(void* p) { static_cast<Red*>(p)->tarea(); }
  void tarea();
  bool asegurarWifi();
  bool asegurarHora();
  int enviar(const char* ruta, const char* cuerpo, String& respuesta, uint32_t& ms);
  void enviarEvento(const char* json);
  void enviarTelemetria();
  void hacerConsulta();
  bool abrirHttp(const char* ruta);
  bool empujarVoz(Stream& s, uint32_t total, uint32_t& faltan);
  void reproducirFrase(const char* id);
  bool encolarConsulta(uint32_t bytes);
  void vaciarCola();
  void bajarFrases();
  bool bajarFrase(const char* id);
  void notarRespuesta(int codigo);
  void otaArranque();
  void ejecutarOta();
  bool descargarOta(const ota::Orden& o, const char** motivo);
  void confirmarOta();
  void revertirOta();
  void servidor(const char* estado, const String& detalle) { if (c_.pantalla) c_.pantalla->fijar("SERVIDOR", estado, detalle); }

  struct Evento { uint32_t ms; char json[ew::MAX_JSON]; };

  Config c_{};
  bool https_ = false, permitida_ = false;
  QueueHandle_t colaEventos_ = nullptr, colaSalidas_ = nullptr, colaComandos_ = nullptr, colaConfig_ = nullptr;
  portMUX_TYPE candadoRes_ = portMUX_INITIALIZER_UNLOCKED;
  ew::Resultado resultados_[ew::MAX_RESULTADOS];
  volatile uint32_t nResultados_ = 0;
  volatile bool adelantar_ = false;
  StreamBufferHandle_t sbVoz_ = nullptr;
  volatile uint8_t estadoVoz_ = V_NADA;
  volatile bool consultaPendiente_ = false, sdOcupada_ = false;
  char rutaVoz_[24] = {0};
  // Modo sin red. La cola y las frases las toca SOLO la tarea de red (el loop avisa con banderas).
  cola::Politica politica_;
  cola::Almacen* almacen_ = nullptr;
  uint8_t uidActual_[cola::MAX_UID] = {0};
  volatile uint8_t uidActualN_ = 0;
  volatile bool tarjetaNueva_ = false, reposo_ = false;
  volatile uint32_t enCola_ = 0, entregadas_ = 0;
  char idsCola_[cola::MAX_ITEMS][33] = {{0}};
  uint32_t tProximaCola_ = 0, tProximasFrases_ = 0;
  bool frasesAlDia_ = false;
  portMUX_TYPE candadoUid_ = portMUX_INITIALIZER_UNLOCKED;
  ew::ConfigRemota cfgConocida_;
  // OTA: solo la tarea de red lo toca (el loop solo lee `otaEnCurso_`).
  ota::Orden ordenOta_;
  ota::Confirmador confirmador_;
  uint8_t clavePub_[ota::LARGO_PUBLICA] = {0};
  bool hayOrdenOta_ = false, otaLista_ = false;
  volatile bool otaEnCurso_ = false;
  char idOtaVisto_[ota::MAX_ID + 1] = {0}, idPendiente_[ota::MAX_ID + 1] = {0};
  volatile uint32_t okCuenta_ = 0;
  // El loop escribe el HOLA una vez y después enciende `holaValido_`; la tarea lo manda tras cada (re)conexión.
  char holaJson_[ew::MAX_JSON] = {0};
  volatile bool holaValido_ = false;
  // Solo la tarea los toca:
  volatile bool holaEnviado_ = false;
  bool hayRtt_ = false, horaLista_ = false, estabaConectado_ = false;
  uint32_t tIntentoWifi_ = 0, tTelemetria_ = 0, tHola_ = 0, tHora_ = 0, intervaloMs_ = 5000;
  uint32_t seq_ = 0, rtt_ = 0, reconexiones_ = 0, erroresHttp_ = 0, conexionMs_ = 0, descartados_ = 0;
};

}  // namespace red
