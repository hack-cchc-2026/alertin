#include "maquina.h"
#include <stdio.h>
#include <string.h>

namespace maq {

// ---------- tonos y LED ----------

static const Nota T_TE_ESCUCHE[] = {{880, 100}, {0, 20}};
static const Nota T_ERROR[] = {{300, 150}, {0, 50}, {300, 150}};
static const Nota T_ACEPTADA[] = {{660, 90}, {990, 120}};
static const Nota T_RECHAZADA[] = {{400, 120}, {250, 200}};

const Nota* tonos(Sonido s, size_t* n) {
  switch (s) {
    case S_TE_ESCUCHE: *n = sizeof T_TE_ESCUCHE / sizeof(Nota); return T_TE_ESCUCHE;
    case S_ERROR: *n = sizeof T_ERROR / sizeof(Nota); return T_ERROR;
    case S_ACEPTADA: *n = sizeof T_ACEPTADA / sizeof(Nota); return T_ACEPTADA;
    case S_RECHAZADA: *n = sizeof T_RECHAZADA / sizeof(Nota); return T_RECHAZADA;
    default: *n = 0; return nullptr;
  }
}

uint32_t duracionMs(Sonido s) {
  size_t n = 0;
  const Nota* t = tonos(s, &n);
  uint32_t total = 0;
  for (size_t i = 0; i < n; i++) total += t[i].ms;
  return total;
}

bool ledNivel(uint8_t patron, uint32_t ms) {
  switch (patron) {
    case L_FIJO: return true;
    case L_LENTO: return (ms % 1000) < 500;
    case L_RAPIDO: return (ms % 250) < 125;
    case L_DOBLE: { uint32_t t = ms % 1500; return t < 100 || (t >= 200 && t < 300); }
    default: return false;
  }
}

// ---------- tramas ----------

static void u32le(uint8_t* d, uint32_t v) { d[0] = v; d[1] = v >> 8; d[2] = v >> 16; d[3] = v >> 24; }

void Maquina::enviarHola() {
  uint8_t p[6 + 24];
  p[0] = proto::VERSION_PROTO; p[1] = vMayor_; p[2] = vMenor_; p[3] = vParche_;
  p[4] = 0xFF; p[5] = 0xFF;                       // batería sin medir: el plano no tiene divisor de tensión
  size_t n = strlen(modulo_);
  if (n > 24) n = 24;
  memcpy(p + 6, modulo_, n);
  p_.enviar(proto::HOLA, p, 6 + n);
}

void Maquina::enviarEstado(uint32_t ms) {
  uint8_t p[10];
  p[0] = estado_;
  u32le(p + 1, p_.memoriaLibre());
  u32le(p + 5, ms / 1000);
  p[9] = 0;                                       // wifi_rssi: sin wifi todavía
  p_.enviar(proto::ESTADO, p, sizeof p);
}

void Maquina::enviarError(uint8_t pieza, uint8_t codigo, const char* detalle) {
  uint8_t p[2 + 100];
  p[0] = pieza; p[1] = codigo;
  size_t n = detalle ? strlen(detalle) : 0;
  if (n > 100) n = 100;
  if (n) memcpy(p + 2, detalle, n);
  p_.enviar(proto::ERROR, p, 2 + n);
}

void Maquina::enviarBoton(bool apretado) {
  const uint8_t p[2] = {1, (uint8_t)(apretado ? 1 : 0)};
  p_.enviar(proto::BOTON, p, sizeof p);
}

// ---------- estados ----------

void Maquina::cambiar(Estado e, uint32_t ms) {
  estado_ = e;
  tEstado_ = ms;
  ledPc_ = 0xFF;
}

void Maquina::siguiente(uint32_t ms) {
  if (estado_ == FALLA) return;
  cambiar(turnoVigente(ms) ? CON_TARJETA : REPOSO, ms);
}

uint8_t Maquina::patronLed() const {
  if (ledPc_ < N_PATRONES) return ledPc_;
  switch (estado_) {
    case ARRANQUE: return L_RAPIDO;
    case REPOSO: return L_LENTO;
    case CON_TARJETA: return L_FIJO;
    case CAPTANDO: return L_FIJO;
    case ESPERANDO: return L_DOBLE;
    case HABLANDO: return L_FIJO;
    default: return L_RAPIDO;   // FALLA
  }
}

void Maquina::iniciar(uint32_t ms) {
  tPcVisto_ = ms;
  tEstadoPeriodico_ = ms;
  enviarHola();
  cambiar(falloCritico_ ? FALLA : REPOSO, ms);
}

void Maquina::falla(uint8_t pieza, uint8_t codigo, const char* detalle, bool critica) {
  enviarError(pieza, codigo, detalle);
  if (critica) {
    falloCritico_ = true;
    if (estado_ != ARRANQUE) cambiar(FALLA, tEstado_);
  }
}

// ---------- botón ----------

void Maquina::boton(bool apretado, uint32_t ms) {
  if (apretado != crudo_) { crudo_ = apretado; tCrudo_ = ms; }
  asentarBoton(ms);
}

void Maquina::asentarBoton(uint32_t ms) {
  if (crudo_ == firme_ || (uint32_t)(ms - tCrudo_) < REBOTE_MS) return;
  firme_ = crudo_;
  if (firme_) pulsar(ms); else soltar(ms);
}

void Maquina::pulsar(uint32_t ms) {
  if (estado_ == CON_TARJETA && turnoVigente(ms)) {
    p_.sonar(S_TE_ESCUCHE);                       // el acuse no espera a nadie: <1 s siempre
    enviarBoton(true);
    tPulsacion_ = ms;
    tCapturaDesde_ = ms + duracionMs(S_TE_ESCUCHE);   // el micrófono oiría el pitido: esos bloques se tiran
    tUltimoBloque_ = ms;
    muestras_ = 0;
    p_.capturar(true);
    cambiar(CAPTANDO, ms);
    return;
  }
  if (estado_ == REPOSO || estado_ == FALLA) p_.sonar(S_ERROR);   // sin tarjeta no se capta
  enviarBoton(true);
}

void Maquina::soltar(uint32_t ms) {
  enviarBoton(false);
  if (estado_ == CAPTANDO) terminarCaptura(0, ms);
}

void Maquina::terminarCaptura(uint8_t motivo, uint32_t ms) {
  p_.capturar(false);
  uint32_t dur = (uint32_t)((uint64_t)muestras_ * 1000 / MUESTRAS_POR_S);
  if (dur > 0xFFFF) dur = 0xFFFF;
  const uint8_t p[3] = {motivo, (uint8_t)dur, (uint8_t)(dur >> 8)};
  p_.enviar(proto::AUDIO_FIN, p, sizeof p);
  if (motivo == 2) p_.sonar(S_ERROR);
  if (motivo == 2 || muestras_ == 0) siguiente(ms);   // error o toque tan corto que no hay nada que preguntar
  else cambiar(ESPERANDO, ms);
}

// ---------- micrófono ----------

void Maquina::audioMic(const int16_t* m, size_t n, uint32_t ms) {
  if (estado_ != CAPTANDO) return;                // regla 8: sin captura no sale ni una trama AUDIO
  tUltimoBloque_ = ms;
  if ((int32_t)(ms - tCapturaDesde_) < 0) return;
  const uint32_t tope = TOPE_CAPTURA_MS * (MUESTRAS_POR_S / 1000);
  while (n > 0 && muestras_ < tope) {
    size_t k = n > proto::MAX_AUDIO / 2 ? proto::MAX_AUDIO / 2 : n;
    if (muestras_ + k > tope) k = tope - muestras_;
    uint8_t p[proto::MAX_AUDIO];
    for (size_t i = 0; i < k; i++) { p[2 * i] = (uint8_t)m[i]; p[2 * i + 1] = (uint8_t)((uint16_t)m[i] >> 8); }
    p_.enviar(proto::AUDIO, p, 2 * k);
    tramasAudio_++;
    muestras_ += k;
    m += k; n -= k;
  }
  if (muestras_ >= tope) terminarCaptura(1, ms);
}

// ---------- tarjeta ----------

void Maquina::tarjeta(const uint8_t* uid, size_t n, uint32_t ms) {
  if (n != 4 && n != 7 && n != 10) return;
  bool igual = uidValido_ && n == uidN_ && memcmp(uid, uid_, n) == 0;
  if (igual && (uint32_t)(ms - tUid_) < MISMA_TARJETA_MS) { tUid_ = ms; return; }   // tarjeta que sigue pegada al lector
  if (estado_ == CAPTANDO || estado_ == ESPERANDO || estado_ == HABLANDO) { tUid_ = ms; return; }
  memcpy(uid_, uid, n); uidN_ = (uint8_t)n; uidValido_ = true; tUid_ = ms;
  p_.enviar(proto::TARJETA, uid, n);
  if (estado_ == REPOSO || estado_ == CON_TARJETA) {
    turno_ = true; tTurno_ = ms;
    cambiar(CON_TARJETA, ms);
    if (modoLocal_) p_.sonar(S_ACEPTADA);         // sin PC nadie va a contestar: se acepta localmente
  }
}

// ---------- PC ----------

void Maquina::atenderRol(const proto::Trama& t, uint32_t ms) {
  const uint8_t* p = t.payload;
  size_t l = t.largo;
  bool ok = l >= 3;
  if (ok) { size_t nc = p[1]; ok = 2 + nc + 1 <= l; if (ok) { size_t nn = p[2 + nc]; ok = 3 + nc + nn == l; } }
  if (!ok) { tramasMalas_++; return; }
  if (estado_ != CON_TARJETA) return;
  if (p[0]) { tTurno_ = ms; p_.sonar(S_ACEPTADA); }
  else { turno_ = false; cambiar(REPOSO, ms); p_.sonar(S_RECHAZADA); }
}

void Maquina::recibir(const proto::Trama& t, uint32_t ms) {
  tPcVisto_ = ms;
  modoLocal_ = false;
  switch (t.tipo) {
    case proto::ROL: atenderRol(t, ms); break;
    case proto::LED:
      if (t.largo == 1 && t.payload[0] < N_PATRONES) { ledPc_ = t.payload[0]; tLedPc_ = ms; } else tramasMalas_++;
      break;
    case proto::ACUSE:
      if (t.largo == 1 && t.payload[0] < N_SONIDOS) p_.sonar((Sonido)t.payload[0]); else tramasMalas_++;
      break;
    case proto::PING:
      if (!pingVisto_) { pingVisto_ = true; enviarHola(); }   // el HOLA de arranque pudo perderse: el PC lo pide
      enviarEstado(ms);
      break;
    case proto::AUDIO_BAJADA:
      if (t.largo < 2 || (t.largo & 1)) { tramasMalas_++; break; }
      if (estado_ == ESPERANDO) cambiar(HABLANDO, ms);
      if (estado_ == HABLANDO) { tUltimaVoz_ = ms; p_.reproducir(t.payload, t.largo); }
      break;
    case proto::AUDIO_FIN_BAJADA:
      if (estado_ == ESPERANDO || estado_ == HABLANDO) siguiente(ms);   // sin audio previo: la respuesta no traía voz
      break;
    case proto::VOLUMEN:
      if (t.largo == 1 && t.payload[0] <= 100) p_.volumen(t.payload[0]); else tramasMalas_++;
      break;
    default: break;                               // FRASE llega con el hito de la SD; los tipos del módulo no se esperan de vuelta
  }
}

// ---------- tiempo ----------

void Maquina::paso(uint32_t ms) {
  asentarBoton(ms);

  if (turno_ && !turnoVigente(ms)) { turno_ = false; if (estado_ == CON_TARJETA) cambiar(REPOSO, ms); }
  if (ledPc_ != 0xFF && (uint32_t)(ms - tLedPc_) >= LED_PC_MS) ledPc_ = 0xFF;

  switch (estado_) {
    case CAPTANDO:
      if ((uint32_t)(ms - tUltimoBloque_) > MIC_MUDO_MS) {
        enviarError(proto::P_MIC, E_MIC_MUDO, "el microfono no entrega audio");
        terminarCaptura(2, ms);
      }
      break;
    case ESPERANDO:
      if ((uint32_t)(ms - tEstado_) >= esperaPcMs_) {
        char detalle[40];
        snprintf(detalle, sizeof detalle, "el PC no respondio en %u s", (unsigned)(esperaPcMs_ / 1000));
        enviarError(proto::P_ENLACE, E_SIN_RESPUESTA, detalle);
        p_.sonar(S_ERROR);
        siguiente(ms);
      }
      break;
    case HABLANDO:
      if ((uint32_t)(ms - tUltimaVoz_) >= VOZ_CORTADA_MS) {
        enviarError(proto::P_ENLACE, E_SE_CORTO_LA_VOZ, "la voz se corto: no llega audio del PC");
        siguiente(ms);
      }
      break;
    default: break;
  }

  if (estado_ != ARRANQUE && !modoLocal_ && (uint32_t)(ms - tPcVisto_) >= SIN_PC_MS) {
    modoLocal_ = true;
    enviarError(proto::P_ENLACE, E_MODO_LOCAL, "sin respuesta del PC: modo local");
  }
  if (estado_ != ARRANQUE && (uint32_t)(ms - tEstadoPeriodico_) >= PERIODO_ESTADO_MS) {
    tEstadoPeriodico_ = ms;
    enviarEstado(ms);
  }
}

}  // namespace maq
