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

  // ── Configuración remota: todo o nada, con rangos ──────────────────────────────────────────
  {
    ew::ConfigRemota c;
    auto cfg = [&](const char* j) { return ew::configDeRespuesta(j, strlen(j), c); };
    VERIFICA(cfg("{\"config\":{\"version\":3,\"volumen_pct\":40,\"plazo_reinicio_s\":120}}") && c.version == 3 && c.volumenPct == 40 && c.plazoReinicioS == 120);
    VERIFICA(cfg("{\"config\":{\"version\":4,\"volumen_pct\":0}}") && c.version == 4 && c.volumenPct == 0 && c.plazoReinicioS == 120);   // parcial: lo demás queda
    VERIFICA(cfg("{\"config\":{\"version\":5,\"volumen_pct\":60,\"plazo_reinicio_s\":30}}") && c.volumenPct == 60 && c.plazoReinicioS == 30);   // los bordes valen
    VERIFICA(cfg("{\"config\":{\"version\":6,\"plazo_reinicio_s\":600}}") && c.plazoReinicioS == 600);
    const ew::ConfigRemota antes = c;
    const char* malas[] = {
      "{\"config\":{\"version\":7,\"volumen_pct\":61}}", "{\"config\":{\"version\":7,\"volumen_pct\":-1}}", "{\"config\":{\"version\":7,\"volumen_pct\":30.5}}",
      "{\"config\":{\"version\":7,\"volumen_pct\":\"30\"}}", "{\"config\":{\"version\":7,\"volumen_pct\":true}}", "{\"config\":{\"version\":7,\"plazo_reinicio_s\":29}}",
      "{\"config\":{\"version\":7,\"plazo_reinicio_s\":601}}", "{\"config\":{\"version\":7,\"plazo_reinicio_s\":0}}", "{\"config\":{\"version\":7,\"plazo_reinicio_s\":99999999999}}",
      "{\"config\":{\"version\":7,\"volumen_pct\":30,\"plazo_reinicio_s\":9999}}",          // un campo malo anula también el bueno
      "{\"config\":{\"version\":0,\"volumen_pct\":30}}", "{\"config\":{\"version\":-1,\"volumen_pct\":30}}", "{\"config\":{\"version\":\"7\",\"volumen_pct\":30}}",
      "{\"config\":{\"volumen_pct\":30}}", "{\"config\":5}", "{\"config\":null}", "{\"config\":[]}", "{}", "[]", "basura", "",
    };
    for (const char* m : malas) {
      bool ok = ew::configDeRespuesta(m, strlen(m), c);
      if (ok || c.version != antes.version || c.volumenPct != antes.volumenPct || c.plazoReinicioS != antes.plazoReinicioS) { printf("FALLA config mala aceptada o cambió algo: %s\n", m); fallas++; }
    }
  }

  // ── Comandos: lista cerrada ────────────────────────────────────────────────────────────────
  {
    ew::Comando cm[ew::MAX_COMANDOS];
    const char* j = "{\"comandos\":[{\"id\":\"a1b2c3d4\",\"tipo\":\"led\",\"param\":\"parpadeo_rapido\"},{\"id\":\"00ff\",\"tipo\":\"sonido\",\"param\":\"aceptada\"},"
                    "{\"id\":\"beef\",\"tipo\":\"reiniciar\"}]}";
    int n = ew::comandosDeRespuesta(j, strlen(j), cm, ew::MAX_COMANDOS);
    VERIFICA(n == 3);
    VERIFICA(!strcmp(cm[0].id, "a1b2c3d4") && cm[0].tipo == ew::CMD_LED && cm[0].param == 3);
    VERIFICA(!strcmp(cm[1].id, "00ff") && cm[1].tipo == ew::CMD_SONIDO && cm[1].param == 2);
    VERIFICA(!strcmp(cm[2].id, "beef") && cm[2].tipo == ew::CMD_REINICIAR);
    const char* p = "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"ping\"}]}";
    VERIFICA(ew::comandosDeRespuesta(p, strlen(p), cm, ew::MAX_COMANDOS) == 1 && cm[0].tipo == ew::CMD_PING);
    // Todo lo que no está en la lista se descarta, sin adivinar
    const char* raros[] = {
      "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"transmitir\"}]}", "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"ptt\"}]}", "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"audio\"}]}",
      "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"led\"}]}", "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"led\",\"param\":\"rojo\"}]}", "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"sonido\",\"param\":2}]}",
      "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"ping\",\"param\":\"x\"}]}", "{\"comandos\":[{\"id\":\"a1\",\"tipo\":\"reiniciar\",\"param\":\"ya\"}]}",
      "{\"comandos\":[{\"id\":\"A1\",\"tipo\":\"ping\"}]}", "{\"comandos\":[{\"id\":\"\",\"tipo\":\"ping\"}]}", "{\"comandos\":[{\"id\":\"a1b2c3d4e5f6a7b8c\",\"tipo\":\"ping\"}]}",
      "{\"comandos\":[{\"id\":\"a 1\",\"tipo\":\"ping\"}]}", "{\"comandos\":[{\"id\":\"g1\",\"tipo\":\"ping\"}]}", "{\"comandos\":[{\"tipo\":\"ping\"}]}", "{\"comandos\":[{\"id\":\"a1\"}]}",
      "{\"comandos\":[{\"id\":5,\"tipo\":\"ping\"}]}", "{\"comandos\":\"ping\"}", "{\"comandos\":[1,null,\"ping\"]}", "{}", "basura",
    };
    for (const char* m : raros) {
      int k = ew::comandosDeRespuesta(m, strlen(m), cm, ew::MAX_COMANDOS);
      if (k != 0) { printf("FALLA comando raro aceptado: %s\n", m); fallas++; }
    }
    // Un malo entre buenos no tapa a los buenos, y el tope de la lista se respeta
    const char* mezcla = "{\"comandos\":[{\"id\":\"zz\",\"tipo\":\"ptt\"},{\"id\":\"a1\",\"tipo\":\"ping\"},{\"id\":\"a2\",\"tipo\":\"ping\"},{\"id\":\"a3\",\"tipo\":\"ping\"},{\"id\":\"a4\",\"tipo\":\"ping\"}]}";
    VERIFICA(ew::comandosDeRespuesta(mezcla, strlen(mezcla), cm, ew::MAX_COMANDOS) == 3 && !strcmp(cm[0].id, "a1") && !strcmp(cm[2].id, "a3"));
    // Comando → trama que la máquina entiende
    ew::Salida s;
    ew::Comando l; l.tipo = ew::CMD_LED; l.param = 3;
    VERIFICA(ew::tramaDeComando(l, s) && s.tipo == proto::LED && s.largo == 1 && s.payload[0] == 3);
    ew::Comando so; so.tipo = ew::CMD_SONIDO; so.param = 1;
    VERIFICA(ew::tramaDeComando(so, s) && s.tipo == proto::ACUSE && s.payload[0] == 1);
    ew::Comando pi; pi.tipo = ew::CMD_PING;
    VERIFICA(!ew::tramaDeComando(pi, s));
    ew::Comando re; re.tipo = ew::CMD_REINICIAR;
    VERIFICA(!ew::tramaDeComando(re, s));                       // el reinicio nunca es una trama: lo decide el programa principal en reposo
    l.param = 9; so.param = 9;
    VERIFICA(!ew::tramaDeComando(l, s) && !ew::tramaDeComando(so, s));
    // Volumen: con tope aunque pidan más
    VERIFICA(ew::tramaDeVolumen(30).payload[0] == 30 && ew::tramaDeVolumen(100).payload[0] == ew::VOLUMEN_MAX && ew::tramaDeVolumen(30).tipo == proto::VOLUMEN);
  }

  // ── Telemetría con versión de configuración y resultados de comandos ───────────────────────
  {
    ew::Telemetria t;
    t.version = "0.1.0"; t.configVersion = 3;
    ew::Resultado r[3];
    strcpy(r[0].id, "a1b2"); r[0].ok = true;
    strcpy(r[1].id, "c3d4"); r[1].ok = false; strcpy(r[1].motivo, "ocupado");
    strcpy(r[2].id, "e5f6"); r[2].ok = false;
    t.resultados = r; t.nResultados = 3;
    char buf[ew::MAX_JSON];
    VERIFICA(ew::telemetriaJson(t, buf, sizeof buf) > 0);
    VERIFICA(strstr(buf, "\"config_version\":3"));
    VERIFICA(strstr(buf, "\"resultados\":[{\"id\":\"a1b2\",\"ok\":true},{\"id\":\"c3d4\",\"ok\":false,\"motivo\":\"ocupado\"},{\"id\":\"e5f6\",\"ok\":false}]"));
    ew::Telemetria v;
    VERIFICA(ew::telemetriaJson(v, buf, sizeof buf) > 0 && !strstr(buf, "config_version") && !strstr(buf, "resultados"));   // sin dato, no se inventa
    // Con el máximo de resultados y todos los contadores sigue cabiendo con holgura
    ew::Resultado cuatro[4];
    for (int i = 0; i < 4; i++) { strcpy(cuatro[i].id, "0123456789abcdef"); strcpy(cuatro[i].motivo, "motivo de 23 caracteres"); }
    ew::Telemetria g; g.version = "999.999.999"; g.uptimeS = 4000000000u; g.heap = 4000000000u; g.seq = 4000000000u; g.rssi = -100; g.hayRtt = true; g.rttMs = 4000000000u; g.configVersion = 2000000000;
    g.wifiConexionMs = 4000000000u; g.reconexionesWifi = 4000000000u; g.erroresHttp = 4000000000u; g.reiniciosSeguidos = 4000000000u; g.resultados = cuatro; g.nResultados = 4; g.boton = true; g.led = 4; g.maquina = 6;
    VERIFICA(ew::telemetriaJson(g, buf, sizeof buf) > 0);
  }

  // ── WAV de la respuesta de voz: solo se acepta el formato exacto ───────────────────────────
  {
    auto wav = [](uint32_t datos, uint16_t canales, uint32_t tasa, uint16_t bits, uint16_t fmt, uint8_t* h) {
      memset(h, 0, 44);
      memcpy(h, "RIFF", 4); memcpy(h + 8, "WAVE", 4); memcpy(h + 12, "fmt ", 4); memcpy(h + 36, "data", 4);
      auto p32 = [&](int i, uint32_t v) { for (int k = 0; k < 4; k++) h[i + k] = (uint8_t)(v >> (8 * k)); };
      auto p16 = [&](int i, uint16_t v) { h[i] = (uint8_t)v; h[i + 1] = (uint8_t)(v >> 8); };
      p32(4, 36 + datos); p32(16, 16); p16(20, fmt); p16(22, canales); p32(24, tasa); p32(28, tasa * canales * bits / 8); p16(32, canales * bits / 8); p16(34, bits); p32(40, datos);
    };
    uint8_t h[44];
    wav(64000, 1, 16000, 16, 1, h);
    VERIFICA(ew::wavDatos(h, 44) == 64000);
    VERIFICA(ew::wavDatos(h, 43) == 0 && ew::wavDatos(nullptr, 44) == 0);                       // corto o nulo
    wav(64000, 2, 16000, 16, 1, h); VERIFICA(ew::wavDatos(h, 44) == 0);                         // estéreo
    wav(64000, 1, 44100, 16, 1, h); VERIFICA(ew::wavDatos(h, 44) == 0);                         // otra tasa: sonaría a otra velocidad
    wav(64000, 1, 16000, 8, 1, h); VERIFICA(ew::wavDatos(h, 44) == 0);                          // 8 bits
    wav(64000, 1, 16000, 16, 3, h); VERIFICA(ew::wavDatos(h, 44) == 0);                         // no PCM entero
    wav(0, 1, 16000, 16, 1, h); VERIFICA(ew::wavDatos(h, 44) == 0);                             // sin audio
    wav(63999, 1, 16000, 16, 1, h); VERIFICA(ew::wavDatos(h, 44) == 0);                         // medio sample
    wav(ew::MAX_VOZ_BYTES + 2, 1, 16000, 16, 1, h); VERIFICA(ew::wavDatos(h, 44) == 0);         // más de 20 s
    wav(ew::MAX_VOZ_BYTES, 1, 16000, 16, 1, h); VERIFICA(ew::wavDatos(h, 44) == ew::MAX_VOZ_BYTES);
    wav(64000, 1, 16000, 16, 1, h); h[0] = 'X'; VERIFICA(ew::wavDatos(h, 44) == 0);             // no es RIFF
    wav(64000, 1, 16000, 16, 1, h); memcpy(h + 36, "LIST", 4); VERIFICA(ew::wavDatos(h, 44) == 0);   // otro trozo antes de data
    const uint8_t json[] = "{\"error\":\"sin_turno\",\"texto_respuesta\":\"Pasa tu tarjeta primero.\"}  padding padding padding";
    VERIFICA(ew::wavDatos(json, sizeof json) == 0);                                              // un error en JSON no suena
  }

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

  // ── ROL para el registro de tarjetas por la consola ────────────────────────────────────────
  {
    ew::RolLeido r;
    const uint8_t buena[] = {1, 7, 'M', 'a', 'e', 's', 't', 'r', 'o', 10, 'R', 'o', 's', 'a', ' ', 'D', 0xC3, 0xAD, 'a', 'z'};
    VERIFICA(ew::leerRol(buena, sizeof buena, r) && r.permitido && !strcmp(r.cargo, "Maestro") && !strcmp(r.nombre, "Rosa Díaz"));
    const uint8_t no[] = {0, 0, 0};
    VERIFICA(ew::leerRol(no, sizeof no, r) && !r.permitido && !r.cargo[0] && !r.nombre[0]);
    const uint8_t raro[] = {1, 3, 'a', '\n', 'b', 2, 0x1B, 'x'};
    VERIFICA(ew::leerRol(raro, sizeof raro, r) && !strcmp(r.cargo, "a?b") && !strcmp(r.nombre, "?x"));      // sin saltos de línea ni escapes en el registro
    const uint8_t cortado[] = {1, 7, 'M', 'a'};
    VERIFICA(!ew::leerRol(cortado, sizeof cortado, r) && !ew::leerRol(nullptr, 5, r) && !ew::leerRol(buena, 2, r));
    const uint8_t sobra[] = {1, 1, 'a', 1, 'b', 'c'};
    VERIFICA(!ew::leerRol(sobra, sizeof sobra, r));                                                       // largo que no cuadra: la máquina también la descarta
    uint8_t larga[3 + 200 + 200]; larga[0] = 1; larga[1] = 200; memset(larga + 2, 'C', 200); larga[202] = 200; memset(larga + 203, 'N', 200);
    VERIFICA(ew::leerRol(larga, sizeof larga, r) && strlen(r.cargo) == ew::MAX_CARGO && strlen(r.nombre) == ew::MAX_NOMBRE);
  }

  // ── Orden de OTA: se lee entera o no se lee ────────────────────────────────────────────────
  {
    const std::string sha(64, 'a'), firma(128, 'b');
    auto orden = [&](const std::string& campos) { return "{\"ota\":{" + campos + "}}"; };
    const std::string buena = orden("\"id\":\"a1b2\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\"");
    ota::Orden o;
    VERIFICA(ew::otaDeRespuesta(buena.c_str(), buena.size(), o) && !strcmp(o.id, "a1b2") && !strcmp(o.version, "0.1.1") && o.tam == 1200000);
    VERIFICA(o.sha256[0] == 0xaa && o.sha256[31] == 0xaa && o.firma[0] == 0xbb && o.firma[63] == 0xbb);
    const std::string base = "\"id\":\"a1b2\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\"";
    auto sin = [&](const char* campo) {                       // la orden buena sin ese campo
      std::string t = base;
      const size_t a = t.find(std::string("\"") + campo + "\":");
      size_t b = t.find(',', a);
      t.erase(a, b == std::string::npos ? std::string::npos : b - a + 1);
      if (!t.empty() && t.back() == ',') t.pop_back();
      return orden(t);
    };
    const ota::Orden intacta = o;
    auto igual = [](const ota::Orden& a, const ota::Orden& b) {     // campo a campo: la estructura tiene relleno y memcmp no sirve
      return !strcmp(a.id, b.id) && !strcmp(a.version, b.version) && a.tam == b.tam && !memcmp(a.sha256, b.sha256, 32) && !memcmp(a.firma, b.firma, 64);
    };
    const char* campos[] = {"id", "version", "tam", "sha256", "firma"};
    for (const char* c : campos) { auto j = sin(c); VERIFICA(!ew::otaDeRespuesta(j.c_str(), j.size(), o)); }
    std::string malas[] = {
      orden("\"id\":\"A1\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),              // mayúscula
      orden("\"id\":\"\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),
      orden("\"id\":\"0123456789abcdef0\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),   // 17
      orden("\"id\":\"a1\",\"version\":\"0.1.1.1.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),         // versión larga
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":\"1200000\",\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),         // tam texto
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":-5,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":1.5,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":99999999999,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma + "\""),
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha.substr(1) + "\",\"firma\":\"" + firma + "\""),     // hash corto
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "\",\"firma\":\"" + firma.substr(2) + "\""),   // firma corta
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + sha + "00\",\"firma\":\"" + firma + "\""),             // hash largo
      orden("\"id\":\"a1\",\"version\":\"0.1.1\",\"tam\":1200000,\"sha256\":\"" + std::string(64, 'g') + "\",\"firma\":\"" + firma + "\""),
      "{\"ota\":5}", "{\"ota\":null}", "{\"ota\":[]}", "{}", "basura", "",
    };
    for (const auto& m : malas) {
      const bool ok = ew::otaDeRespuesta(m.c_str(), m.size(), o);
      if (ok || !igual(o, intacta)) { printf("FALLA orden de OTA mala aceptada o cambió algo: %s\n", m.c_str()); fallas++; }
    }
  }

  printf(fallas ? "test_enlace_wifi: %d FALLAS\n" : "test_enlace_wifi: todo OK\n", fallas);
  return fallas ? 1 : 0;
}
