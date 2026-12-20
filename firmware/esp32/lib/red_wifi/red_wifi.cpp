#include "red_wifi.h"
#include <HTTPClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <SD.h>
#include <freertos/stream_buffer.h>
#include <time.h>

namespace red {

static const uint32_t REINTENTO_WIFI_MS = 15000, MUESTRA_MOTIVO_MS = 8000, VIDA_EVENTO_MS = 10000, REINTENTO_HOLA_MS = 3000;
static const size_t MAX_RESPUESTA = 2048;

static WiFiClient clienteHttp;
static WiFiClientSecure clienteHttps;
static HTTPClient http;
static volatile uint8_t motivoDesconexion = 0;

static String textoMotivo(uint8_t r) {
  switch (r) {
    case 201: return "no ve la red (2,4 GHz?)";
    case 202: case 15: case 204: case 2: return "clave mala?";
    case 203: case 205: return "la red la rechaza";
    case 0: return "sin respuesta";
    default: return "motivo " + String(r);
  }
}

bool Red::wifiArriba() const { return WiFi.status() == WL_CONNECTED; }

bool Red::iniciar(const Config& c, const ew::ConfigRemota& guardada) {
  c_ = c;
  cfgConocida_ = guardada;
  const bool hayCa = c.ca && c.ca[0];
  https_ = c.url && !strncmp(c.url, "https://", 8);
  permitida_ = ew::urlPermitida(c.url, hayCa);
  colaEventos_ = xQueueCreate(6, sizeof(Evento));
  colaSalidas_ = xQueueCreate(6, sizeof(ew::Salida));
  colaComandos_ = xQueueCreate(4, sizeof(ew::Comando));
  colaConfig_ = xQueueCreate(1, sizeof(ew::ConfigRemota));
  sbVoz_ = xStreamBufferCreate(16384, 1);        // la respuesta de voz espera aquí a que el loop la entregue a la máquina (0,5 s de audio)
  if (!colaEventos_ || !colaSalidas_ || !colaComandos_ || !colaConfig_ || !sbVoz_) return false;
  WiFi.onEvent([](arduino_event_id_t, arduino_event_info_t info) { motivoDesconexion = info.wifi_sta_disconnected.reason; },
               ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  WiFi.persistent(false);                // la clave no se guarda en la flash del wifi
  WiFi.setAutoReconnect(true);
  return xTaskCreatePinnedToCore(tareaEstatica, "red", 16384, this, 2, nullptr, 1) == pdPASS;
}

bool Red::encolarTrama(uint8_t tipo, const uint8_t* payload, size_t largo) {
  Evento e;
  size_t n = ew::eventoDeTrama(tipo, payload, largo, e.json, sizeof e.json);
  if (!n) return true;                   // ESTADO, AUDIO y compañía no son eventos: no hay nada que mandar
  if (tipo == proto::HOLA) {
    holaValido_ = false;
    memcpy(holaJson_, e.json, n + 1);
    holaValido_ = true;
    holaEnviado_ = false;                // lo manda la tarea en cuanto haya servidor
    return true;
  }
  e.ms = millis();
  if (xQueueSend(colaEventos_, &e, 0) == pdTRUE) return true;
  Evento viejo;
  xQueueReceive(colaEventos_, &viejo, 0);   // cola llena: se descarta el más viejo, el nuevo es el que importa
  descartados_++;
  return xQueueSend(colaEventos_, &e, 0) == pdTRUE;
}

bool Red::sacarSalida(ew::Salida& s) { return xQueueReceive(colaSalidas_, &s, 0) == pdTRUE; }
bool Red::pedirConsulta(const char* rutaSD) {
  if (estadoVoz_ != V_NADA || consultaPendiente_) return false;
  strlcpy(rutaVoz_, rutaSD, sizeof rutaVoz_);
  xStreamBufferReset(sbVoz_);
  estadoVoz_ = V_SUBIENDO;
  sdOcupada_ = true;                              // desde ya: el loop no toca el bus SPI hasta que la tarea termine de leer
  consultaPendiente_ = true;
  return true;
}

size_t Red::leerVoz(uint8_t* destino, size_t max) { return xStreamBufferReceive(sbVoz_, destino, max, 0); }

// Manda el audio guardado y entrega la respuesta a medida que llega. Siempre termina en FIN o FALLA y siempre borra el archivo.
void Red::hacerConsulta() {
  consultaPendiente_ = false;
  File f = SD.open(rutaVoz_, FILE_READ);
  const size_t bytes = f ? f.size() : 0;
  if (!f || bytes < 2) { if (f) f.close(); SD.remove(rutaVoz_); sdOcupada_ = false; estadoVoz_ = V_FALLA; return; }

  bool ok = https_ ? (clienteHttps.setCACert(c_.ca), http.begin(clienteHttps, String(c_.url) + "/modulo/audio")) : http.begin(clienteHttp, String(c_.url) + "/modulo/audio");
  if (!ok) { f.close(); SD.remove(rutaVoz_); sdOcupada_ = false; estadoVoz_ = V_FALLA; return; }
  http.setReuse(true);
  http.setConnectTimeout(5000);
  http.setTimeout(20000);                         // voz a texto + agente + texto a voz: el servidor corta solo a los 6 s con su frase de respaldo
  http.addHeader("Authorization", String("Bearer ") + c_.token);
  http.addHeader("Content-Type", "audio/L16;rate=16000");
  http.addHeader("Accept", "audio/wav");
  const char* claves[] = {"Content-Type", "X-Alertin-Ms-Total", "X-Alertin-Respaldo"};
  http.collectHeaders(claves, 3);
  const uint32_t t0 = millis();
  const int codigo = http.sendRequest("POST", &f, bytes);
  f.close();
  SD.remove(rutaVoz_);                            // el audio de la consulta no se conserva
  sdOcupada_ = false;
  const uint32_t msSubida = millis() - t0;
  notarRespuesta(codigo);

  const String tipo = codigo > 0 ? http.header("Content-Type") : String();
  if (codigo != 200 || tipo.indexOf("audio/wav") < 0) {
    Serial.printf("[VOZ] %d (%u bytes enviados, %u ms)\n", codigo, (unsigned)bytes, (unsigned)msSubida);
    http.end();
    estadoVoz_ = V_FALLA;
    return;
  }
  WiFiClient* flujo = http.getStreamPtr();
  const int total = http.getSize();
  uint8_t cab[ew::WAV_CABECERA];
  size_t leidos = 0;
  uint32_t ultimo = millis();
  while (leidos < sizeof cab && millis() - ultimo < 5000) {
    const int n = flujo->readBytes(cab + leidos, sizeof cab - leidos);
    if (n > 0) { leidos += n; ultimo = millis(); } else vTaskDelay(pdMS_TO_TICKS(5));
  }
  const uint32_t datos = leidos == sizeof cab ? ew::wavDatos(cab, leidos) : 0;
  if (!datos || (total > 0 && (uint32_t)total != ew::WAV_CABECERA + datos)) {
    Serial.println("[VOZ] la respuesta no es el WAV esperado");
    http.end();
    estadoVoz_ = V_FALLA;
    return;
  }
  estadoVoz_ = V_LLEGANDO;
  uint8_t trozo[960];
  uint32_t faltan = datos;
  ultimo = millis();
  size_t sobra = 0;                               // un byte suelto si el trozo leído salió impar: las muestras son de 2 bytes
  while (faltan > 0 && millis() - ultimo < 5000) {
    const size_t quiere = faltan < sizeof trozo - sobra ? faltan : sizeof trozo - sobra;
    const int n = flujo->readBytes(trozo + sobra, quiere);
    if (n <= 0) { vTaskDelay(pdMS_TO_TICKS(5)); continue; }
    ultimo = millis();
    faltan -= n;
    size_t util = (sobra + n) & ~(size_t)1;
    size_t enviados = 0;
    while (enviados < util && millis() - ultimo < 5000) {     // el loop la va vaciando a la velocidad del parlante
      const size_t k = xStreamBufferSend(sbVoz_, trozo + enviados, util - enviados, pdMS_TO_TICKS(100));
      if (k) { enviados += k; ultimo = millis(); }
    }
    if (enviados < util) break;
    sobra = sobra + n - util;
    if (sobra) trozo[0] = trozo[util];
  }
  http.end();
  Serial.printf("[VOZ] ok: %u bytes de respuesta, subida+respuesta %u ms\n", (unsigned)(datos - faltan), (unsigned)(millis() - t0));
  estadoVoz_ = faltan == 0 ? V_FIN : V_FALLA;
}

bool Red::sacarComando(ew::Comando& c) { return xQueueReceive(colaComandos_, &c, 0) == pdTRUE; }
bool Red::sacarConfig(ew::ConfigRemota& c) { return xQueueReceive(colaConfig_, &c, 0) == pdTRUE; }

// Los resultados esperan aquí hasta que una telemetría llega al servidor. Si se acumulan más de 4, se pierde el más viejo.
void Red::informarResultado(const char* id, bool ok, const char* motivo) {
  portENTER_CRITICAL(&candadoRes_);
  if (nResultados_ >= ew::MAX_RESULTADOS) {
    for (size_t i = 1; i < ew::MAX_RESULTADOS; i++) resultados_[i - 1] = resultados_[i];
    nResultados_ = ew::MAX_RESULTADOS - 1;
  }
  ew::Resultado& r = resultados_[nResultados_];
  strlcpy(r.id, id, sizeof r.id);
  r.ok = ok;
  strlcpy(r.motivo, motivo ? motivo : "", sizeof r.motivo);
  nResultados_ = nResultados_ + 1;
  portEXIT_CRITICAL(&candadoRes_);
}

// ── wifi ─────────────────────────────────────────────────────────────────────────────────────────

bool Red::asegurarWifi() {
  const uint32_t ahora = millis();
  if (WiFi.status() == WL_CONNECTED) {
    if (!estabaConectado_) {
      estabaConectado_ = true;
      conexionMs_ = ahora - tIntentoWifi_;
      holaEnviado_ = false;              // el servidor se entera de cada reconexión
      Serial.printf("[RED] wifi ok %s, %d dBm (%u ms)\n", WiFi.localIP().toString().c_str(), WiFi.RSSI(), (unsigned)conexionMs_);
    }
    return true;
  }
  if (estabaConectado_) { estabaConectado_ = false; reconexiones_++; tIntentoWifi_ = ahora; Serial.println("[RED] se cayó el wifi"); }
  const uint32_t desde = ahora - tIntentoWifi_;
  if (tIntentoWifi_ == 0 || desde > REINTENTO_WIFI_MS) {
    Serial.printf("[RED] conectando a «%s»\n", c_.ssid);
    motivoDesconexion = 0;
    WiFi.disconnect(true);
    delay(100);
    WiFi.mode(WIFI_STA);
    WiFi.begin(c_.ssid, c_.clave);
    tIntentoWifi_ = ahora ? ahora : 1;
  } else if (c_.pantalla) {
    if (desde > MUESTRA_MOTIVO_MS) c_.pantalla->fijar("WIFI", "FALLA", textoMotivo(motivoDesconexion));
    else c_.pantalla->fijar("WIFI", "PEND", String("conectando a ") + c_.ssid);
  }
  return false;
}

// https necesita la hora para validar el certificado (fechas de validez).
bool Red::asegurarHora() {
  if (!https_ || horaLista_) return true;
  if (!tHora_) { tHora_ = millis() ? millis() : 1; configTime(0, 0, "pool.ntp.org", "time.google.com"); }
  if (time(nullptr) > 1700000000) { horaLista_ = true; return true; }
  if (millis() - tHora_ > 15000) { tHora_ = 0; }       // reintenta la consulta
  servidor("PEND", "esperando la hora (NTP)");
  return false;
}

// ── HTTP ─────────────────────────────────────────────────────────────────────────────────────────

// Devuelve el código HTTP (negativo = no se pudo hablar con el servidor).
int Red::enviar(const char* ruta, const char* cuerpo, String& respuesta, uint32_t& ms) {
  const String url = String(c_.url) + ruta;
  bool ok;
  if (https_) { clienteHttps.setCACert(c_.ca); ok = http.begin(clienteHttps, url); }
  else ok = http.begin(clienteHttp, url);
  if (!ok) return -100;
  http.setReuse(true);                   // mantiene la conexión (y el TLS) entre peticiones
  http.setConnectTimeout(5000);
  http.setTimeout(8000);
  http.addHeader("Authorization", String("Bearer ") + c_.token);
  http.addHeader("Content-Type", "application/json");
  const uint32_t t0 = millis();
  const int codigo = http.POST((uint8_t*)cuerpo, strlen(cuerpo));
  ms = millis() - t0;
  respuesta = "";
  if (codigo > 0 && http.getSize() <= (int)MAX_RESPUESTA) {
    respuesta = http.getString();
    if (respuesta.length() > MAX_RESPUESTA) respuesta = "";
  }
  http.end();
  return codigo;
}

// Para el vigilante: cualquier respuesta del servidor menor a 500 prueba que el enlace funciona (un 401 no se arregla reiniciando).
void Red::notarRespuesta(int codigo) {
  if (codigo >= 200 && codigo < 500) okCuenta_ = okCuenta_ + 1;
  if (codigo >= 500 || codigo <= 0) erroresHttp_++;
  if (codigo >= 200 && codigo < 300) {
    servidor("OK", String("rtt ") + rtt_ + " ms  v" + c_.version);
  } else if (codigo == 401 || codigo == 403) {
    servidor("FALLA", "token rechazado (" + String(codigo) + ")");
  } else if (codigo == 429) {
    servidor("AVISO", "demasiado seguido (429)");
  } else if (codigo >= 400 && codigo < 500) {
    servidor("AVISO", "el servidor dijo " + String(codigo));
  } else if (codigo >= 500) {
    servidor("FALLA", "servidor con error " + String(codigo));
  } else {
    servidor("FALLA", "sin respuesta (" + String(codigo) + ")");
  }
}

void Red::enviarEvento(const char* json) {
  String r;
  uint32_t ms = 0;
  const int codigo = enviar("/modulo/evento", json, r, ms);
  if (codigo >= 200 && codigo < 300) rtt_ = ms;
  notarRespuesta(codigo);
  if (codigo != 200) { Serial.printf("[RED] evento -> %d\n", codigo); return; }
  ew::Salida s[ew::MAX_SALIDAS];
  const int n = ew::tramasDeRespuesta(r.c_str(), r.length(), s, ew::MAX_SALIDAS);
  for (int i = 0; i < n; i++) xQueueSend(colaSalidas_, &s[i], 0);
}

void Red::enviarTelemetria() {
  ew::Telemetria t;
  t.version = c_.version;
  t.uptimeS = millis() / 1000;
  t.heap = ESP.getFreeHeap();
  t.rssi = WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0;
  t.maquina = foto.maquina;
  t.led = foto.led;
  t.boton = foto.boton;
  t.seq = ++seq_;
  t.hayRtt = hayRtt_;
  t.rttMs = rtt_;
  t.wifiConexionMs = conexionMs_;
  t.reconexionesWifi = reconexiones_;
  t.erroresHttp = erroresHttp_;
  t.reiniciosSeguidos = foto.reiniciosSeguidos;
  t.configVersion = foto.configVersion;
  ew::Resultado enviados[ew::MAX_RESULTADOS];
  portENTER_CRITICAL(&candadoRes_);
  const size_t nEnviados = nResultados_;
  for (size_t i = 0; i < nEnviados; i++) enviados[i] = resultados_[i];
  portEXIT_CRITICAL(&candadoRes_);
  t.resultados = enviados;
  t.nResultados = nEnviados;
  char cuerpo[ew::MAX_JSON];
  if (!ew::telemetriaJson(t, cuerpo, sizeof cuerpo)) return;
  String r;
  uint32_t ms = 0;
  const int codigo = enviar("/modulo/telemetria", cuerpo, r, ms);
  if (codigo >= 200 && codigo < 300) { rtt_ = ms; hayRtt_ = true; }
  notarRespuesta(codigo);
  if (codigo == 200) {
    const uint32_t s = ew::intervaloDeRespuesta(r.c_str(), r.length());
    if (s) intervaloMs_ = s * 1000;
    // El servidor recibió los resultados: se sacan de la lista (los que se agregaron mientras tanto se quedan).
    portENTER_CRITICAL(&candadoRes_);
    const size_t quedan = nResultados_ > nEnviados ? nResultados_ - nEnviados : 0;
    for (size_t i = 0; i < quedan; i++) resultados_[i] = resultados_[nEnviados + i];
    nResultados_ = quedan;
    portEXIT_CRITICAL(&candadoRes_);
    // Configuración nueva (todo o nada) y comandos: pasan al loop, que es quien toca la placa.
    ew::ConfigRemota nueva = cfgConocida_;
    if (ew::configDeRespuesta(r.c_str(), r.length(), nueva) && nueva.version != cfgConocida_.version) {
      cfgConocida_ = nueva;
      xQueueOverwrite(colaConfig_, &nueva);
    }
    ew::Comando cm[ew::MAX_COMANDOS];
    const int nc = ew::comandosDeRespuesta(r.c_str(), r.length(), cm, ew::MAX_COMANDOS);
    for (int i = 0; i < nc; i++) xQueueSend(colaComandos_, &cm[i], 0);
  } else {
    Serial.printf("[RED] telemetria -> %d\n", codigo);
  }
  if (c_.pantalla && WiFi.status() == WL_CONNECTED) {
    String sufijo = foto.reiniciosSeguidos ? " R" + String(foto.reiniciosSeguidos) : "";
    c_.pantalla->fijar("WIFI", "OK", WiFi.localIP().toString() + " " + String(WiFi.RSSI()) + " dBm" + sufijo);
  }
}

// ── tarea ────────────────────────────────────────────────────────────────────────────────────────

void Red::tarea() {
  for (;;) {
    if (!c_.ssid || !c_.ssid[0]) {
      if (c_.pantalla) c_.pantalla->fijar("WIFI", "FALLA", "sin wifi en .env.local");
      vTaskDelay(pdMS_TO_TICKS(2000));
      continue;
    }
    if (!permitida_) {
      servidor("FALLA", https_ ? "https sin certificado: SERVIDOR_CA" : "SERVIDOR_URL no valida o no local");
      vTaskDelay(pdMS_TO_TICKS(2000));
      continue;
    }
    if (!c_.token || strlen(c_.token) < 24) {
      servidor("FALLA", "falta TOKEN_MODULO (24+ caracteres)");
      vTaskDelay(pdMS_TO_TICKS(2000));
      continue;
    }
    if (!asegurarWifi() || !asegurarHora()) { vTaskDelay(pdMS_TO_TICKS(200)); continue; }

    if (holaValido_ && !holaEnviado_ && millis() - tHola_ >= REINTENTO_HOLA_MS) {
      tHola_ = millis();
      const uint32_t antes = okCuenta_;
      enviarEvento(holaJson_);
      holaEnviado_ = okCuenta_ != antes;     // si el servidor contestó (aunque sea con error de cliente), no se insiste
    }
    if (consultaPendiente_) hacerConsulta();
    Evento e;
    while (xQueueReceive(colaEventos_, &e, 0) == pdTRUE) {
      if (millis() - e.ms > VIDA_EVENTO_MS) { descartados_++; continue; }   // una tarjeta de hace 10 s no abre un turno
      enviarEvento(e.json);
    }
    if (adelantar_ || millis() - tTelemetria_ >= intervaloMs_) {
      adelantar_ = false;
      if (millis() - tTelemetria_ >= 1100) { tTelemetria_ = millis(); enviarTelemetria(); }   // el servidor deja 1 por segundo
    }
    vTaskDelay(pdMS_TO_TICKS(20));
  }
}

}  // namespace red
