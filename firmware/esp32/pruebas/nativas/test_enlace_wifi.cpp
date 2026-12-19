// Pruebas nativas de la traducción trama ↔ JSON del modo wifi (lib/enlace_wifi). Con g++ y sanitizers, sin placa.
// Los valores esperados vienen de firmware/puente/traduccion.py (mismo contrato por USB y por wifi): ver las cifras en cada caso.
#include <stdio.h>
#include <string.h>
#include <initializer_list>
#include <string>
#include "enlace_wifi.h"

static int fallas = 0;
#define VERIFICA(cond) do { if (!(cond)) { printf("FALLA %s:%d  %s\n", __FILE__, __LINE__, #cond); fallas++; } } while (0)
#define IGUAL(a, b) do { if (strcmp((a), (b)) != 0) { printf("FALLA %s:%d\n   salió:    %s\n   esperaba: %s\n", __FILE__, __LINE__, (a), (b)); fallas++; } } while (0)

static std::string evento(uint8_t tipo, std::initializer_list<uint8_t> p) {
  std::string v(p.begin(), p.end());
  char buf[ew::MAX_JSON];
  size_t n = ew::eventoDeTrama(tipo, (const uint8_t*)v.data(), v.size(), buf, sizeof buf);
  return n ? std::string(buf, n) : std::string("(nada)");
}

int main() {
  // ── Módulo → servidor ──────────────────────────────────────────────────────────────────────
  // HOLA v0.1.0 sin batería (0xFFFF) y con 3700 mV; el nombre «RAD-2» del payload no viaja (lo fija el token)
  IGUAL(evento(proto::HOLA, {1, 0, 1, 0, 0xFF, 0xFF, 'R', 'A', 'D', '-', '2'}).c_str(), "{\"tipo\":\"hola\",\"version\":\"0.1.0\"}");
  IGUAL(evento(proto::HOLA, {1, 0, 1, 0, 0x74, 0x0E, 'R', 'A', 'D', '-', '2'}).c_str(), "{\"tipo\":\"hola\",\"version\":\"0.1.0\",\"bateria_mv\":3700}");
  IGUAL(evento(proto::HOLA, {1, 0, 1}).c_str(), "(nada)");                                   // payload corto: no se manda

  // TARJETA: UID crudo en hex mayúscula, de 4, 7 y 10 bytes; otro largo se descarta
  IGUAL(evento(proto::TARJETA, {0x04, 0xD4, 0x9C, 0x0A}).c_str(), "{\"tipo\":\"tarjeta\",\"uid\":\"04D49C0A\"}");
  IGUAL(evento(proto::TARJETA, {1, 2, 3, 4, 5, 6, 7}).c_str(), "{\"tipo\":\"tarjeta\",\"uid\":\"01020304050607\"}");
  IGUAL(evento(proto::TARJETA, {0xAB, 0xCD, 0xEF, 1, 2, 3, 4, 5, 6, 7}).c_str(), "{\"tipo\":\"tarjeta\",\"uid\":\"ABCDEF01020304050607\"}");
  IGUAL(evento(proto::TARJETA, {1, 2, 3}).c_str(), "(nada)");
  IGUAL(evento(proto::TARJETA, {}).c_str(), "(nada)");

  // BOTON
  IGUAL(evento(proto::BOTON, {1, 1}).c_str(), "{\"tipo\":\"boton\",\"boton\":\"consulta\",\"estado\":\"apretado\"}");
  IGUAL(evento(proto::BOTON, {1, 0}).c_str(), "{\"tipo\":\"boton\",\"boton\":\"consulta\",\"estado\":\"suelto\"}");
  IGUAL(evento(proto::BOTON, {2, 1}).c_str(), "(nada)");                                     // botón que no existe

  // ERROR: pieza con nombre, código y detalle; los bytes no imprimibles se vuelven «?»; el JSON se escapa solo
  IGUAL(evento(proto::ERROR, {1, 1, 'R', 'C', '5', '2', '2', ' ', 'n', 'o'}).c_str(), "{\"tipo\":\"error\",\"pieza\":\"nfc\",\"codigo\":1,\"detalle\":\"RC522 no\"}");
  IGUAL(evento(proto::ERROR, {9, 7, 'x'}).c_str(), "{\"tipo\":\"error\",\"pieza\":9,\"codigo\":7,\"detalle\":\"x\"}");
  IGUAL(evento(proto::ERROR, {2, 1, 'a', '"', 0xC3, '\n', 'b'}).c_str(), "{\"tipo\":\"error\",\"pieza\":\"mic\",\"codigo\":1,\"detalle\":\"a\\\"??b\"}");
  VERIFICA(evento(proto::ERROR, {6}) == "(nada)");

  // Lo que NO se reenvía como evento
  VERIFICA(evento(proto::ESTADO, {1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0}) == "(nada)");
  VERIFICA(evento(proto::AUDIO, {0, 0}) == "(nada)");
  VERIFICA(evento(proto::AUDIO_FIN, {0, 0, 0}) == "(nada)");
  VERIFICA(evento(0x7F, {1}) == "(nada)");

  // Un detalle larguísimo no revienta ni se corta a mitad: se recorta a 80 caracteres
  {
    uint8_t largo[2 + 120];
    largo[0] = 1; largo[1] = 1;
    memset(largo + 2, 'x', 120);
    char buf[ew::MAX_JSON];
    size_t n = ew::eventoDeTrama(proto::ERROR, largo, sizeof largo, buf, sizeof buf);
    VERIFICA(n > 0 && n < ew::MAX_JSON && buf[n - 1] == '}' && buf[n] == 0);
    VERIFICA(strstr(buf, std::string(80, 'x').c_str()) != nullptr && strstr(buf, std::string(81, 'x').c_str()) == nullptr);
  }
  // Búfer chico: devuelve 0 en vez de un JSON cortado
  {
    uint8_t uid[4] = {1, 2, 3, 4};
    char chico[20];
    VERIFICA(ew::eventoDeTrama(proto::TARJETA, uid, 4, chico, sizeof chico) == 0);
  }

  // ── Telemetría ─────────────────────────────────────────────────────────────────────────────
  {
    ew::Telemetria t;
    t.version = "0.1.0"; t.uptimeS = 312; t.heap = 187000; t.rssi = -61; t.maquina = 1; t.seq = 42; t.hayRtt = true; t.rttMs = 88;
    t.led = 2; t.boton = true; t.wifiConexionMs = 2400; t.reconexionesWifi = 3; t.erroresHttp = 1; t.reiniciosSeguidos = 2;
    char buf[ew::MAX_JSON];
    size_t n = ew::telemetriaJson(t, buf, sizeof buf);
    VERIFICA(n > 0);
    IGUAL(buf, "{\"version_firmware\":\"0.1.0\",\"uptime_s\":312,\"heap\":187000,\"wifi_rssi\":-61,\"maquina\":1,\"seq\":42,\"rtt_ms\":88,"
               "\"boton\":1,\"led\":2,\"latencias\":{\"wifi_conexion_ms\":2400},"
               "\"contadores\":{\"reconexiones_wifi\":3,\"errores_http\":1,\"reinicios_seguidos\":2}}");
    // Sin ida y vuelta previa, sin wifi medido y sin tiempo de conexión: esos campos NO se inventan (el servidor los muestra «sin dato»)
    ew::Telemetria v;
    v.version = "0.1.0";
    n = ew::telemetriaJson(v, buf, sizeof buf);
    VERIFICA(n > 0 && !strstr(buf, "rtt_ms") && !strstr(buf, "wifi_rssi") && !strstr(buf, "latencias"));
    // Cabe de sobra en el tope de 4 KB del servidor
    VERIFICA(ew::MAX_JSON < 4096);
  }

  // ── Servidor → módulo ──────────────────────────────────────────────────────────────────────
  auto hex = [](const ew::Salida& s) { std::string h; char b[3]; for (int i = 0; i < s.largo; i++) { snprintf(b, 3, "%02x", s.payload[i]); h += b; } return h; };
  {
    // Respuesta real de /modulo/evento con una tarjeta aceptada (el ejemplo de FIRMWARE-SERVIDOR.md), más un acuse que no se reenvía
    const char* j = "{\"mensajes\":[{\"tipo\":\"rol\",\"cargo\":\"Maestro\",\"nombre\":\"Rosa Díaz\",\"permitido\":true},"
                    "{\"tipo\":\"led\",\"color\":\"azul\",\"modo\":\"fijo\"},{\"tipo\":\"acuse\"}],\"otro\":123}";
    ew::Salida s[ew::MAX_SALIDAS];
    int n = ew::tramasDeRespuesta(j, strlen(j), s, ew::MAX_SALIDAS);
    VERIFICA(n == 2);
    VERIFICA(s[0].tipo == proto::ROL && hex(s[0]) == "01074d61657374726f0a526f73612044c3ad617a");   // = tramas_de_respuesta de traduccion.py
    VERIFICA(s[1].tipo == proto::LED && hex(s[1]) == "01");
  }
  {
    // Tarjeta rechazada: cargo y nombre nulos, LED naranjo que parpadea → parpadeo rápido (3)
    const char* j = "{\"mensajes\":[{\"tipo\":\"rol\",\"cargo\":null,\"nombre\":null,\"permitido\":false},{\"tipo\":\"led\",\"color\":\"naranjo\",\"modo\":\"parpadeo\"}]}";
    ew::Salida s[ew::MAX_SALIDAS];
    int n = ew::tramasDeRespuesta(j, strlen(j), s, ew::MAX_SALIDAS);
    VERIFICA(n == 2 && hex(s[0]) == "000000" && hex(s[1]) == "03");
  }
  {
    // Azul que parpadea → lento (2); apagado → 0; modo raro → lento
    ew::Salida s[ew::MAX_SALIDAS];
    const char* a = "{\"mensajes\":[{\"tipo\":\"led\",\"color\":\"azul\",\"modo\":\"parpadeo\"}]}";
    VERIFICA(ew::tramasDeRespuesta(a, strlen(a), s, ew::MAX_SALIDAS) == 1 && hex(s[0]) == "02");
    const char* b = "{\"mensajes\":[{\"tipo\":\"led\",\"modo\":\"apagado\"}]}";
    VERIFICA(ew::tramasDeRespuesta(b, strlen(b), s, ew::MAX_SALIDAS) == 1 && hex(s[0]) == "00");
    const char* c = "{\"mensajes\":[{\"tipo\":\"led\",\"modo\":\"quien-sabe\"}]}";
    VERIFICA(ew::tramasDeRespuesta(c, strlen(c), s, ew::MAX_SALIDAS) == 1 && hex(s[0]) == "02");
  }
  {
    // Cargo y nombre larguísimos: se recortan y el payload cuadra con lo que valida la máquina (3 + nc + nn == largo ≤ 128)
    std::string j = "{\"mensajes\":[{\"tipo\":\"rol\",\"permitido\":true,\"cargo\":\"" + std::string(200, 'C') + "\",\"nombre\":\"" + std::string(200, 'N') + "\"}]}";
    ew::Salida s[ew::MAX_SALIDAS];
    int n = ew::tramasDeRespuesta(j.c_str(), j.size(), s, ew::MAX_SALIDAS);
    VERIFICA(n == 1 && s[0].largo == 3 + ew::MAX_CARGO + ew::MAX_NOMBRE && s[0].largo <= proto::MAX_CONTROL);
    VERIFICA(s[0].payload[1] == ew::MAX_CARGO && s[0].payload[2 + ew::MAX_CARGO] == ew::MAX_NOMBRE);
  }
  {
    // Respuestas raras: nunca revientan. JSON malo = -1; sin mensajes = 0; más mensajes que lugar = se corta en el tope
    ew::Salida s[2];
    VERIFICA(ew::tramasDeRespuesta("no es json", strlen("no es json"), s, 2) == -1);
    VERIFICA(ew::tramasDeRespuesta("", strlen(""), s, 2) == -1);
    VERIFICA(ew::tramasDeRespuesta("{}", strlen("{}"), s, 2) == 0);
    VERIFICA(ew::tramasDeRespuesta("{\"mensajes\":\"x\"}", strlen("{\"mensajes\":\"x\"}"), s, 2) == 0);
    VERIFICA(ew::tramasDeRespuesta("{\"mensajes\":[1,null,{\"tipo\":7}]}", strlen("{\"mensajes\":[1,null,{\"tipo\":7}]}"), s, 2) == 0);
    const char* tres = "{\"mensajes\":[{\"tipo\":\"led\"},{\"tipo\":\"led\"},{\"tipo\":\"led\"}]}";
    VERIFICA(ew::tramasDeRespuesta(tres, strlen(tres), s, 2) == 2);
  }

  // intervalo_s de la telemetría: solo 1 a 60
  VERIFICA(ew::intervaloDeRespuesta("{\"ok\":true,\"intervalo_s\":2}", strlen("{\"ok\":true,\"intervalo_s\":2}")) == 2);
  VERIFICA(ew::intervaloDeRespuesta("{\"intervalo_s\":5}", strlen("{\"intervalo_s\":5}")) == 5);
  VERIFICA(ew::intervaloDeRespuesta("{\"intervalo_s\":0}", strlen("{\"intervalo_s\":0}")) == 0);
  VERIFICA(ew::intervaloDeRespuesta("{\"intervalo_s\":61}", strlen("{\"intervalo_s\":61}")) == 0);
  VERIFICA(ew::intervaloDeRespuesta("{\"intervalo_s\":\"2\"}", strlen("{\"intervalo_s\":\"2\"}")) == 0);
  VERIFICA(ew::intervaloDeRespuesta("{}", strlen("{}")) == 0);
  VERIFICA(ew::intervaloDeRespuesta("basura", strlen("basura")) == 0);

  // ── Qué URLs se aceptan (el token no viaja en claro fuera de la red local) ─────────────────
  VERIFICA(ew::urlPermitida("http://10.237.238.63:8790", false));
  VERIFICA(ew::urlPermitida("http://192.168.1.20:8790", false));
  VERIFICA(ew::urlPermitida("http://172.16.0.5", false) && ew::urlPermitida("http://172.31.255.1:80/x", false));
  VERIFICA(ew::urlPermitida("http://127.0.0.1:8790", false) && ew::urlPermitida("http://localhost:8790", false));
  VERIFICA(!ew::urlPermitida("http://172.15.0.1", false) && !ew::urlPermitida("http://172.32.0.1", false));     // fuera del rango privado
  VERIFICA(!ew::urlPermitida("http://8.8.8.8", false) && !ew::urlPermitida("http://192.169.1.1", false));
  VERIFICA(!ew::urlPermitida("http://alertin.cl", false) && !ew::urlPermitida("http://miservidor.vercel.app", false));
  VERIFICA(!ew::urlPermitida("http://10.0.0.1.evil.com", false) && !ew::urlPermitida("http://10.0.0.256", false));
  VERIFICA(!ew::urlPermitida("http://usuario@10.0.0.1", false) && !ew::urlPermitida("http://10.0.0.1@evil.com", false));
  VERIFICA(!ew::urlPermitida("http://10.0.0", false) && !ew::urlPermitida("http://10.0.0.1.2", false) && !ew::urlPermitida("http://", false));
  VERIFICA(ew::urlPermitida("https://agente.alertin.cl", true) && ew::urlPermitida("https://agente.alertin.cl:443/x", true));
  VERIFICA(!ew::urlPermitida("https://agente.alertin.cl", false));                                           // https sin certificado: no
  VERIFICA(!ew::urlPermitida("https://", true) && !ew::urlPermitida("https:///x", true));
  VERIFICA(!ew::urlPermitida("ftp://10.0.0.1", true) && !ew::urlPermitida("", true) && !ew::urlPermitida(nullptr, true));

  printf(fallas ? "test_enlace_wifi: %d FALLAS\n" : "test_enlace_wifi: todo OK\n", fallas);
  return fallas ? 1 : 0;
}
