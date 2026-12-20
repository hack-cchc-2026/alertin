#include "red_wifi.h"
#include <HTTPClient.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <SD.h>
#include <Preferences.h>
#include <freertos/stream_buffer.h>
#include <time.h>
#include <esp_sntp.h>
#include <esp_heap_caps.h>

namespace red {

static const uint32_t REINTENTO_WIFI_MS = 15000, MUESTRA_MOTIVO_MS = 8000, VIDA_EVENTO_MS = 10000, REINTENTO_HOLA_MS = 3000;
static const size_t MAX_RESPUESTA = 2048;

static WiFiClient clienteHttp;
static WiFiClientSecure clienteHttps;
static HTTPClient http;
static volatile uint8_t motivoDesconexion = 0;

// Memoria para TLS: se cuenta con MALLOC_CAP_8BIT. ESP.getFreeHeap() suma además IRAM de 32 bits que mbedtls no puede usar, y engaña.
// mbedtls informa una falta de memoria al verificar la firma como «certificado no confiable» (-9984); contar las reservas fallidas lo distingue.
static volatile uint32_t reservasFallidas = 0, ultimaFallida = 0;
static void alFallarReserva(size_t bytes, uint32_t, const char*) { reservasFallidas = reservasFallidas + 1; ultimaFallida = bytes; }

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
  sbVoz_ = xStreamBufferCreate(8192, 1);         // la respuesta de voz espera aquí a que el loop la entregue a la máquina (0,25 s de audio; el TLS necesita la memoria)
  if (!colaEventos_ || !colaSalidas_ || !colaComandos_ || !colaConfig_ || !sbVoz_) return false;
  WiFi.onEvent([](arduino_event_id_t, arduino_event_info_t info) { motivoDesconexion = info.wifi_sta_disconnected.reason; },
               ARDUINO_EVENT_WIFI_STA_DISCONNECTED);
  WiFi.persistent(false);                // la clave no se guarda en la flash del wifi
  WiFi.setAutoReconnect(true);
  heap_caps_register_failed_alloc_callback(alFallarReserva);
  otaArranque();
  return xTaskCreatePinnedToCore(tareaEstatica, "red", 12288, this, 2, nullptr, 1) == pdPASS;   // 16384 → 12288: con el TLS armado sobraban 11 KB sin usar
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

// ---------- consulta por voz ----------

// Diagnóstico de RAM por etapa (el TLS necesita bloques grandes y la consulta los fragmenta).
static void memoriaEtapa(const char* etapa) {
  Serial.printf("[MEM] %s: libre %u B, mayor bloque %u B, minimo historico %u B\n", etapa, (unsigned)heap_caps_get_free_size(MALLOC_CAP_8BIT),
                (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_8BIT), (unsigned)heap_caps_get_minimum_free_size(MALLOC_CAP_8BIT));
}

bool Red::abrirHttp(const char* ruta) {
  const String url = String(c_.url) + ruta;
  bool ok = https_ ? (clienteHttps.setCACert(c_.ca), http.begin(clienteHttps, url)) : http.begin(clienteHttp, url);
  if (!ok) return false;
  http.setReuse(true);
  http.setConnectTimeout(5000);
  http.setTimeout(18000);                         // voz a texto + agente + texto a voz; más que la espera de la máquina (25 s) no tiene sentido
  http.addHeader("Authorization", String("Bearer ") + c_.token);
  return true;
}

// Entrega `total` bytes de PCM del flujo al buffer de voz; el loop los va vaciando a la velocidad del parlante. `faltan` queda en lo que no llegó.
bool Red::empujarVoz(Stream& s, uint32_t total, uint32_t& faltan) {
  uint8_t trozo[960];
  faltan = total;
  uint32_t ultimo = millis();
  size_t sobra = 0;                               // un byte suelto si el trozo leído salió impar: las muestras son de 2 bytes
  while (faltan > 0 && millis() - ultimo < 5000) {
    const size_t quiere = faltan < sizeof trozo - sobra ? faltan : sizeof trozo - sobra;
    const int n = s.readBytes((char*)(trozo + sobra), quiere);
    if (n <= 0) { vTaskDelay(pdMS_TO_TICKS(5)); continue; }
    ultimo = millis();
    faltan -= n;
    size_t util = (sobra + n) & ~(size_t)1;
    size_t enviados = 0;
    while (enviados < util && millis() - ultimo < 5000) {
      const size_t k = xStreamBufferSend(sbVoz_, trozo + enviados, util - enviados, pdMS_TO_TICKS(100));
      if (k) { enviados += k; ultimo = millis(); }
    }
    if (enviados < util) return false;
    sobra = sobra + n - util;
    if (sobra) trozo[0] = trozo[util];
  }
  return faltan == 0;
}

// Una frase pregrabada de la SD (/frases/<id>.pcm) sale por el mismo camino que la voz del servidor. Sin archivo: FALLA (suena el error).
void Red::reproducirFrase(const char* id) {
  char r[32]; snprintf(r, sizeof r, "/frases/%s.pcm", id);
  File f = SD.open(r, FILE_READ);
  if (!f || f.size() < 2) { if (f) f.close(); Serial.printf("[VOZ] sin frase «%s» en la SD\n", id); estadoVoz_ = V_FALLA; return; }
  sdOcupada_ = true;
  xStreamBufferReset(sbVoz_);
  estadoVoz_ = V_LLEGANDO;
  uint32_t faltan = 0;
  const bool ok = empujarVoz(f, f.size() & ~1u, faltan);
  f.close();
  sdOcupada_ = false;
  estadoVoz_ = ok ? V_FIN : V_FALLA;
}

// ¿La consulta no llegó al servidor? Entonces se puede guardar y mandar después sin que se repita nada. Un corte DESPUÉS de subir el audio
// (-5, -11, 504) no cuenta: el servidor pudo haber actuado.
static bool noLlego(int codigo) { return codigo == -1 || codigo == -2 || codigo == -3 || codigo == -4 || codigo == 502 || codigo == 503; }

bool Red::encolarConsulta(uint32_t bytes) {
  if (!almacen_ || !almacen_->listo() || !uidActualN_) return false;
  uint8_t uid[cola::MAX_UID]; size_t n;
  portENTER_CRITICAL(&candadoUid_); n = uidActualN_; memcpy(uid, uidActual_, sizeof uid); portEXIT_CRITICAL(&candadoUid_);
  cola::Politica::Borrados b;
  const int slot = politica_.ofrecer(uid, n, millis(), bytes, b);
  almacen_->borrar(b);
  if (slot < 0) { Serial.println("[COLA] llena (5 consultas): no se guarda"); return false; }
  const uint32_t guardados = almacen_->sellar(slot, rutaVoz_);
  if (guardados != bytes) { politica_.deshacer(slot); almacen_->borrar(slot); Serial.println("[COLA] no se pudo cifrar en la SD"); return false; }
  uint8_t azar[16]; esp_fill_random(azar, sizeof azar);
  for (size_t i = 0; i < 16; i++) snprintf(idsCola_[slot] + i * 2, 3, "%02x", azar[i]);
  enCola_ = politica_.cuantas();
  Serial.printf("[COLA] guardada en la ranura %d (%u bytes cifrados, %u en cola)\n", slot, (unsigned)bytes, (unsigned)enCola_);
  return true;
}

// Manda el audio guardado y entrega la respuesta a medida que llega. Siempre termina en FIN o FALLA y siempre borra el archivo.
void Red::hacerConsulta() {
  consultaPendiente_ = false;
  File f = SD.open(rutaVoz_, FILE_READ);
  const size_t bytes = f ? f.size() : 0;
  auto termina = [&](bool aCola, uint8_t estado, const char* frase) {
    if (aCola && encolarConsulta(bytes)) { SD.remove(rutaVoz_); sdOcupada_ = false; reproducirFrase("en_cola"); return; }
    SD.remove(rutaVoz_); sdOcupada_ = false;
    if (frase) reproducirFrase(frase); else estadoVoz_ = estado;
  };
  if (!f || bytes < 2) { if (f) f.close(); termina(false, V_FALLA, nullptr); return; }

  memoriaEtapa("consulta: antes de abrir");
  // Sin wifi no se intenta: directo a la cola.
  if (!wifiArriba()) { f.close(); Serial.println("[VOZ] sin wifi: la consulta va a la cola"); termina(true, V_FALLA, nullptr); return; }
  if (!abrirHttp("/modulo/audio")) { f.close(); termina(true, V_FALLA, nullptr); return; }
  http.addHeader("Content-Type", "audio/L16;rate=16000");
  http.addHeader("Accept", "audio/wav");
  const char* claves[] = {"Content-Type", "X-Alertin-Ms-Total", "X-Alertin-Respaldo"};
  http.collectHeaders(claves, 3);
  const uint32_t t0 = millis();
  const int codigo = http.sendRequest("POST", &f, bytes);
  f.close();
  const uint32_t msSubida = millis() - t0;
  memoriaEtapa("consulta: tras subir");
  if (codigo < 0 && https_) { http.end(); clienteHttps.stop(); memoriaEtapa("consulta: TLS soltado tras fallo"); }   // libera lo que dejó a medias el handshake
  notarRespuesta(codigo);

  const String tipo = codigo > 0 ? http.header("Content-Type") : String();
  if (codigo != 200 || tipo.indexOf("audio/wav") < 0) {
    Serial.printf("[VOZ] %d (%u bytes enviados, %u ms)\n", codigo, (unsigned)bytes, (unsigned)msSubida);
    // El servidor contesta 403 «sin_turno» cuando no vio la tarjeta; y 200 con JSON cuando su voz falló pero la respuesta va por WhatsApp.
    const String cuerpo = (codigo == 403 || codigo == 200) ? http.getString().substring(0, 400) : String();
    http.end();
    if (noLlego(codigo)) { termina(true, V_FALLA, nullptr); return; }
    if (codigo == 403 && cuerpo.indexOf("\"sin_turno\"") >= 0) { termina(false, V_FALLA, "sin_tarjeta"); return; }
    if (codigo == 200 && cuerpo.indexOf("\"frase_sd\":\"lo_busco\"") >= 0) { termina(false, V_FALLA, "lo_busco"); return; }
    termina(false, V_FALLA, nullptr);
    return;
  }
  SD.remove(rutaVoz_);                            // el audio de la consulta no se conserva
  sdOcupada_ = false;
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
  uint32_t faltan = 0;
  empujarVoz(*flujo, datos, faltan);
  http.end();
  Serial.printf("[VOZ] ok: %u bytes de respuesta, subida+respuesta %u ms\n", (unsigned)(datos - faltan), (unsigned)(millis() - t0));
  estadoVoz_ = faltan == 0 ? V_FIN : V_FALLA;
}

// ---------- modo sin red: cola ----------

void Red::iniciarCola() {
  if (almacen_) return;
  almacen_ = new cola::Almacen();
  if (!almacen_->autoprueba()) { Serial.println("[COLA] FALLA la autoprueba de AES: sin cola"); delete almacen_; almacen_ = nullptr; return; }
  if (!almacen_->iniciar()) { Serial.println("[COLA] no se pudo preparar /cola en la SD"); delete almacen_; almacen_ = nullptr; return; }
  Serial.println("[COLA] lista (AES-GCM, clave solo en RAM, hasta 5 consultas y 10 min)");
}

void Red::tarjetaPresentada(const uint8_t* uid, size_t n) {
  if (n == 0 || n > cola::MAX_UID) return;
  portENTER_CRITICAL(&candadoUid_);
  const bool igual = uidActualN_ == n && memcmp(uidActual_, uid, n) == 0;
  if (!igual) { memcpy(uidActual_, uid, n); uidActualN_ = (uint8_t)n; tarjetaNueva_ = true; }
  portEXIT_CRITICAL(&candadoUid_);
}

// Una consulta de la cola por vuelta. La edad viaja en la cabecera; el servidor descarta lo de más de 10 min y no repite lo que ya hizo (X-Alertin-Id).
void Red::vaciarCola() {
  cola::Politica::Borrados b; int slot = -1;
  const cola::Item* p = politica_.siguiente(millis(), b, slot);
  almacen_->borrar(b);
  enCola_ = politica_.cuantas();
  if (!p) return;
  const cola::Item it = *p;
  sdOcupada_ = true;
  if (!almacen_->verificar(slot, it.bytes)) {
    sdOcupada_ = false; politica_.confirmar(slot); enCola_ = politica_.cuantas();
    Serial.println("[COLA] archivo dañado o de otro arranque: se descarta"); return;
  }
  cola::Almacen::Flujo flujo(*almacen_, slot, it.bytes);
  if (!flujo.ok() || !abrirHttp("/modulo/audio/diferida")) { sdOcupada_ = false; tProximaCola_ = millis() + 10000; return; }
  char uidHex[cola::MAX_UID * 2 + 1];
  for (size_t i = 0; i < it.uidN; i++) snprintf(uidHex + i * 2, 3, "%02X", it.uid[i]);
  http.addHeader("Content-Type", "audio/L16;rate=16000");
  http.addHeader("X-Alertin-Id", idsCola_[slot]);
  http.addHeader("X-Alertin-Tarjeta", uidHex);
  http.addHeader("X-Alertin-Edad", String(cola::Politica::edadS(it, millis())));
  const int codigo = http.sendRequest("POST", &flujo, it.bytes);
  sdOcupada_ = false;
  http.end();
  notarRespuesta(codigo);
  politica_.intento(slot);
  // 200 = hecha (o ya hecha antes). 4xx menos 429 = el servidor la rechaza por regla: reintentar no cambia nada. Lo demás, se reintenta.
  const bool definitivo = codigo == 200 || (codigo >= 400 && codigo < 500 && codigo != 429);
  if (definitivo) {
    politica_.confirmar(slot); almacen_->borrar(slot); enCola_ = politica_.cuantas();
    if (codigo == 200) entregadas_++;
    Serial.printf("[COLA] ranura %d: %d, sale de la cola (%u quedan)\n", slot, codigo, (unsigned)enCola_);
  } else {
    const uint32_t espera = 5000u << (it.intentos < 4 ? it.intentos : 4);       // 5, 10, 20, 40, 80 s
    tProximaCola_ = millis() + espera;
    Serial.printf("[COLA] ranura %d: %d, reintento en %u s\n", slot, codigo, (unsigned)(espera / 1000));
  }
}

// ---------- modo sin red: frases ----------

static const char* const FRASES[] = {"en_cola", "sin_tarjeta", "lo_busco"};

bool Red::bajarFrase(const char* id) {
  if (!abrirHttp((String("/modulo/frases/") + id).c_str())) return false;
  const char* claves[] = {"Content-Type"};
  http.collectHeaders(claves, 1);
  const int codigo = http.GET();
  if (codigo != 200) { Serial.printf("[FRASES] %s: %d\n", id, codigo); http.end(); return false; }
  WiFiClient* flujo = http.getStreamPtr();
  const int total = http.getSize();
  uint8_t cab[ew::WAV_CABECERA]; size_t leidos = 0; uint32_t ultimo = millis();
  while (leidos < sizeof cab && millis() - ultimo < 5000) {
    const int n = flujo->readBytes(cab + leidos, sizeof cab - leidos);
    if (n > 0) { leidos += n; ultimo = millis(); } else vTaskDelay(pdMS_TO_TICKS(5));
  }
  const uint32_t datos = leidos == sizeof cab ? ew::wavDatos(cab, leidos) : 0;
  if (!datos || total <= 0 || (uint32_t)total != ew::WAV_CABECERA + datos || datos > 400000) { Serial.printf("[FRASES] %s: no es el WAV esperado\n", id); http.end(); return false; }
  char tmp[32], fin[32]; snprintf(tmp, sizeof tmp, "/frases/%s.tmp", id); snprintf(fin, sizeof fin, "/frases/%s.pcm", id);
  SD.remove(tmp);
  File f = SD.open(tmp, FILE_WRITE);
  if (!f) { http.end(); return false; }
  uint8_t buf[1024]; uint32_t faltan = datos; ultimo = millis(); bool ok = true;
  while (faltan > 0 && millis() - ultimo < 5000) {
    if (!reposo_) { ok = false; break; }                      // alguien necesita la SD: se retoma después
    const size_t quiere = faltan < sizeof buf ? faltan : sizeof buf;
    const int n = flujo->readBytes(buf, quiere);
    if (n <= 0) { vTaskDelay(pdMS_TO_TICKS(5)); continue; }
    ultimo = millis();
    if (f.write(buf, n) != (size_t)n) { ok = false; break; }
    faltan -= n;
  }
  f.close(); http.end();
  if (!ok || faltan) { SD.remove(tmp); return false; }
  SD.remove(fin);
  if (!SD.rename(tmp, fin)) { SD.remove(tmp); return false; }
  Serial.printf("[FRASES] %s: %u bytes\n", id, (unsigned)datos);
  return true;
}

// Baja las frases una vez por arranque (y otra si cambiaron en la plataforma). Va en pausa si alguien usa el módulo.
void Red::bajarFrases() {
  if (!abrirHttp("/modulo/frases")) return;
  const int codigo = http.GET();
  String cuerpo = codigo == 200 ? http.getString().substring(0, 1000) : String();
  http.end();
  notarRespuesta(codigo);
  if (codigo != 200) { tProximasFrases_ = millis() + 60000; return; }
  const int i = cuerpo.indexOf("\"version\":\"");
  if (i < 0) { tProximasFrases_ = millis() + 300000; return; }
  const String version = cuerpo.substring(i + 11, cuerpo.indexOf('"', i + 11));
  if (version.length() < 4 || version.length() > 16) { tProximasFrases_ = millis() + 300000; return; }
  sdOcupada_ = true;
  SD.mkdir("/frases");
  String guardada;
  if (File v = SD.open("/frases/version.txt", FILE_READ)) { guardada = v.readString(); v.close(); }
  bool todas = guardada == version;
  for (const char* id : FRASES) { char r[32]; snprintf(r, sizeof r, "/frases/%s.pcm", id); if (!SD.exists(r)) todas = false; }
  if (!todas) {
    todas = true;
    for (const char* id : FRASES) { if (!reposo_ || !bajarFrase(id)) { todas = false; break; } }
    if (todas) { SD.remove("/frases/version.txt"); if (File v = SD.open("/frases/version.txt", FILE_WRITE)) { v.print(version); v.close(); } }
  }
  sdOcupada_ = false;
  if (todas) { frasesAlDia_ = true; Serial.printf("[FRASES] al día (versión %s)\n", version.c_str()); }
  else tProximasFrases_ = millis() + 20000;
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

// ── actualización remota (OTA) ───────────────────────────────────────────────────────────────────
// NVS (espacio «alertin»): otapend/otaver = actualización instalada que aún no se confirmó ni informó; otaid = última orden instalada;
// otamin = la mayor versión ya confirmada en esta placa (el piso del anti-downgrade).

static void olvidarPendiente() {
  Preferences p;
  if (!p.begin("alertin", false)) return;
  p.remove("otapend");
  p.remove("otaver");
  p.end();
}

void Red::otaArranque() {
  if (!ota::leerClavePublica(c_.otaClave, clavePub_)) Serial.println("[OTA] sin OTA_CLAVE_PUBLICA en .env.local: no se acepta ninguna actualización");
  else if (!ota::autopruebaFirma()) Serial.println("[OTA] la autoprueba de la firma FALLÓ: no se acepta ninguna actualización");
  else { otaLista_ = true; Serial.println("[OTA] lista (firma ECDSA P-256 verificada con la autoprueba)"); }
  if (c_.otaNoConfirmar) Serial.println("[OTA] PRUEBA: esta imagen NO se confirma nunca (debe volver sola a la anterior)");
  char pend[ota::MAX_ID + 1] = "", ver[ota::MAX_VERSION + 1] = "";
  Preferences p;
  if (p.begin("alertin", true)) { p.getString("otapend", pend, sizeof pend); p.getString("otaver", ver, sizeof ver); p.end(); }
  const esp_partition_t* corre = esp_ota_get_running_partition();
  esp_ota_img_states_t estado = ESP_OTA_IMG_UNDEFINED;
  const bool aPrueba = corre && esp_ota_get_state_partition(corre, &estado) == ESP_OK && estado == ESP_OTA_IMG_PENDING_VERIFY;
  if (aPrueba) {
    strlcpy(idPendiente_, pend, sizeof idPendiente_);
    confirmador_.iniciar(millis());
    Serial.printf("[OTA] imagen nueva v%s a prueba: se confirma con wifi y una respuesta del servidor, o en %u s vuelve a la anterior\n", c_.version, (unsigned)(ota::CONFIRMAR_MAX_MS / 1000));
  } else if (pend[0]) {
    // Arrancó sin estar a prueba y quedó una actualización sin informar: o se confirmó y se cortó antes de avisar, o se revirtió.
    const bool llego = !strcmp(ver, c_.version);
    if (llego) Serial.printf("[OTA] la actualización %s a v%s quedó instalada\n", pend, ver);
    else Serial.printf("[OTA] la actualización %s a v%s se revirtió: sigue la v%s\n", pend, ver, c_.version);
    informarResultado(pend, llego, llego ? nullptr : "revertida");
    olvidarPendiente();
  }
}

void Red::confirmarOta() {
  if (esp_ota_mark_app_valid_cancel_rollback() != ESP_OK) { Serial.println("[OTA] no se pudo confirmar la imagen"); revertirOta(); return; }
  Preferences p;
  if (p.begin("alertin", false)) { p.putString("otamin", c_.version); p.end(); }
  if (idPendiente_[0]) informarResultado(idPendiente_, true, nullptr);
  olvidarPendiente();
  adelantar_ = true;
  Serial.printf("[OTA] v%s confirmada: ya no vuelve a la anterior\n", c_.version);
}

void Red::revertirOta() {
  Serial.println("[OTA] la imagen nueva no se confirmó a tiempo: vuelve a la anterior");
  Serial.flush();
  delay(200);
  esp_ota_mark_app_invalid_rollback_and_reboot();       // no vuelve; si falla, reinicia igual y el bootloader la descarta
  ESP.restart();
}

bool Red::descargarOta(const ota::Orden& o, const char** motivo) {
  static char motivoHttp[ota::MAX_ID + 9];
  ota::Instalador inst;
  if (!inst.iniciar(o, motivo)) return false;           // borra el slot libre ANTES de abrir la conexión: no se deja al servidor esperando
  char ruta[48];
  snprintf(ruta, sizeof ruta, "/modulo/ota/%s", o.version);
  if (!abrirHttp(ruta)) { inst.abortar(); *motivo = "sin_red"; return false; }
  http.setTimeout(15000);
  const int codigo = http.GET();
  if (codigo != 200) { snprintf(motivoHttp, sizeof motivoHttp, "http_%d", codigo); http.end(); inst.abortar(); *motivo = motivoHttp; return false; }
  if (http.getSize() < 0 || (uint32_t)http.getSize() != o.tam) { http.end(); inst.abortar(); *motivo = "tam_distinto"; return false; }
  WiFiClient* flujo = http.getStreamPtr();
  static uint8_t buf[2048];
  const uint32_t inicio = millis();
  uint32_t ultimo = inicio, avisado = 0;
  while (inst.recibido() < o.tam) {
    if (millis() - ultimo > 15000) { http.end(); inst.abortar(); *motivo = "descarga_cortada"; return false; }
    if (millis() - inicio > 240000) { http.end(); inst.abortar(); *motivo = "muy_lenta"; return false; }
    const int hay = flujo->available();
    if (hay <= 0) {
      if (!flujo->connected()) { http.end(); inst.abortar(); *motivo = "descarga_cortada"; return false; }
      vTaskDelay(pdMS_TO_TICKS(5));
      continue;
    }
    const uint32_t quedan = o.tam - inst.recibido();
    size_t quiere = (size_t)hay < sizeof buf ? (size_t)hay : sizeof buf;
    if (quiere > quedan) quiere = quedan;
    const int n = flujo->readBytes(buf, quiere);
    if (n <= 0) { vTaskDelay(pdMS_TO_TICKS(5)); continue; }
    ultimo = millis();
    if (!inst.escribir(buf, (size_t)n)) { http.end(); inst.abortar(); *motivo = "escritura"; return false; }
    const uint32_t pct = (uint32_t)((uint64_t)inst.recibido() * 100 / o.tam);
    if (pct >= avisado + 20) { avisado = pct - pct % 20; Serial.printf("[OTA] %u %%\n", (unsigned)pct); }
  }
  http.end();
  const char* fin = inst.terminar();
  if (fin) { *motivo = fin; return false; }
  return true;
}

void Red::ejecutarOta() {
  const ota::Orden o = ordenOta_;
  hayOrdenOta_ = false;
  strlcpy(idOtaVisto_, o.id, sizeof idOtaVisto_);
  char idHecho[ota::MAX_ID + 1] = "", minima[ota::MAX_VERSION + 1] = "";
  Preferences p;
  if (p.begin("alertin", true)) { p.getString("otaid", idHecho, sizeof idHecho); p.getString("otamin", minima, sizeof minima); p.end(); }
  Serial.printf("[OTA] orden %s: v%s, %u bytes\n", o.id, o.version, (unsigned)o.tam);
  if (idHecho[0] && !strcmp(o.id, idHecho) && !strcmp(o.version, c_.version)) { informarResultado(o.id, true, nullptr); return; }   // ya instalada: el aviso se había perdido
  const char* motivo = nullptr;
  if (!otaLista_) motivo = "sin_clave";
  else motivo = ota::evaluar(o, c_.version, minima, idHecho);
  if (!motivo && !ota::verificarOrden(clavePub_, o)) motivo = "firma_mala";                   // NADA se descarga sin una firma válida
  if (motivo) { Serial.printf("[OTA] rechazada: %s\n", motivo); informarResultado(o.id, false, motivo); return; }
  Serial.println("[OTA] firma válida: descargando a la partición libre");
  otaEnCurso_ = true;
  const bool ok = descargarOta(o, &motivo);
  otaEnCurso_ = false;
  if (!ok) { Serial.printf("[OTA] falló: %s\n", motivo); informarResultado(o.id, false, motivo); return; }
  if (p.begin("alertin", false)) {
    p.putString("otaid", o.id);
    p.putString("otaver", o.version);
    p.putString("otapend", o.id);                      // al final: si se corta la luz antes, la placa sigue en la imagen anterior sin pendiente
    p.end();
  }
  Serial.printf("[OTA] v%s instalada y verificada: reiniciando para probarla\n", o.version);
  Serial.flush();
  delay(300);
  ESP.restart();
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
  // La hora (NTP) sirve para el registro de tarjetas en cualquier modo, con zona de Chile (-04 y -03 en verano); solo el https la espera para validar certificados.
  if (horaLista_) return true;
  if (!tHora_) { tHora_ = millis() ? millis() : 1; configTzTime("<-04>4<-03>,M9.1.6/24,M4.1.6/24", "pool.ntp.org", "time.google.com"); }
  // «Hora lista» = NTP terminó de sincronizar. Solo mirar que la fecha sea posterior a 2023 no basta: la placa puede conservar una hora vieja entre reinicios
  // y el certificado del servidor tiene fecha de inicio (verificarlo con la hora mala da «Certificate verification failed»).
  if (sntp_get_sync_status() == SNTP_SYNC_STATUS_COMPLETED && time(nullptr) > 1700000000) {
    horaLista_ = true;
    char h[26]; const time_t t = time(nullptr); struct tm l; localtime_r(&t, &l); strftime(h, sizeof h, "%d-%m-%Y %H:%M:%S", &l);
    Serial.printf("[RED] hora sincronizada por NTP: %s\n", h);
    return true;
  }
  if (millis() - tHora_ > 15000) { tHora_ = 0; }       // reintenta la consulta
  if (!https_) return true;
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
  const uint32_t t0 = millis(), fallidasAntes = reservasFallidas;
  const bool nueva = https_ && !clienteHttps.connected();
  const int codigo = http.POST((uint8_t*)cuerpo, strlen(cuerpo));
  ms = millis() - t0;
  if (codigo < 0 && https_) clienteHttps.stop();     // suelta la memoria del handshake fallido: el siguiente intento parte limpio
  if (codigo < 0 && https_) {                        // por qué falló el TLS (certificado, hora, memoria); cada 10 s como mucho
    static uint32_t tAviso = 0;
    if (millis() - tAviso > 10000) {
      tAviso = millis();
      char e[96] = "";
      const int n = clienteHttps.lastError(e, sizeof e);
      char h[26]; const time_t t = time(nullptr); struct tm l; localtime_r(&t, &l); strftime(h, sizeof h, "%d-%m-%Y %H:%M:%S", &l);
      Serial.printf("[RED] https fallo %d: TLS %d «%s» · reservas de memoria fallidas %u (ultima %u B) · libre %u B, mayor bloque %u B, minimo historico %u B · hora %s\n",
                    codigo, n, e, (unsigned)(reservasFallidas - fallidasAntes), (unsigned)ultimaFallida, (unsigned)heap_caps_get_free_size(MALLOC_CAP_8BIT),
                    (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_8BIT), (unsigned)heap_caps_get_minimum_free_size(MALLOC_CAP_8BIT), h);
    }
  }
  if (codigo > 0 && nueva)
    Serial.printf("[RED] https conectado en %u ms (%d) · libre %u B, mayor bloque %u B, minimo historico %u B · pila de red sin usar %u B\n", (unsigned)ms, codigo, (unsigned)heap_caps_get_free_size(MALLOC_CAP_8BIT),
                  (unsigned)heap_caps_get_largest_free_block(MALLOC_CAP_8BIT), (unsigned)heap_caps_get_minimum_free_size(MALLOC_CAP_8BIT), (unsigned)uxTaskGetStackHighWaterMark(nullptr));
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
  t.heap = heap_caps_get_free_size(MALLOC_CAP_8BIT);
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
    // Orden de actualizar el firmware: una a la vez, y cada id se atiende una sola vez por arranque (el servidor la repite hasta recibir el resultado).
    ota::Orden oo;
    if (!hayOrdenOta_ && ew::otaDeRespuesta(r.c_str(), r.length(), oo) && strcmp(oo.id, idOtaVisto_)) { ordenOta_ = oo; hayOrdenOta_ = true; }
    if (confirmador_.activo() && !c_.otaNoConfirmar) confirmador_.servidorContesto();   // la imagen nueva habló con el servidor: puede confirmarse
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
    if (tarjetaNueva_ && almacen_) {                      // otra tarjeta: la cola de la anterior se borra (DECISIONES 19-dic)
      tarjetaNueva_ = false;
      cola::Politica::Borrados b;
      uint8_t uid[cola::MAX_UID]; size_t n;
      portENTER_CRITICAL(&candadoUid_); n = uidActualN_; memcpy(uid, uidActual_, sizeof uid); portEXIT_CRITICAL(&candadoUid_);
      politica_.cambioTarjeta(uid, n, b);
      almacen_->borrar(b);
      enCola_ = politica_.cuantas();
      if (b.n) Serial.printf("[COLA] otra tarjeta: se borran %u consultas de la anterior\n", (unsigned)b.n);
    }
    if (confirmador_.activo()) {
      const ota::Confirmador::Accion a = confirmador_.paso(millis(), wifiArriba());
      if (a == ota::Confirmador::CONFIRMAR) confirmarOta();
      else if (a == ota::Confirmador::REVERTIR) revertirOta();
    }
    if (hayOrdenOta_ && !confirmador_.activo() && reposo_ && !consultaPendiente_ && !sdOcupada_ && !politica_.cuantas() && wifiArriba() && holaEnviado_ && millis() > 15000) ejecutarOta();
    if (almacen_ && reposo_ && !sdOcupada_ && !consultaPendiente_ && wifiArriba() && holaEnviado_ && politica_.cuantas() && (int32_t)(millis() - tProximaCola_) >= 0) vaciarCola();
    if (almacen_ && reposo_ && !sdOcupada_ && !consultaPendiente_ && wifiArriba() && holaEnviado_ && !frasesAlDia_ && (int32_t)(millis() - tProximasFrases_) >= 0) bajarFrases();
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
