// Herramienta de línea de comandos sobre lib/enlace_wifi, solo para la prueba de contrato con el servidor real (contrato_servidor.py).
//   ew_cli evento <tipo hex> <payload hex>   imprime el JSON de POST /modulo/evento (o nada si esa trama no se reenvía)
//   ew_cli telemetria <seq>                  imprime una telemetría de ejemplo
//   ew_cli respuesta                         lee la respuesta del servidor por stdin; imprime «tipo:payload» en hex por cada trama
//   ew_cli telemetria <seq> <config_version> <id:ok|id:fallo:motivo>...   igual, con versión de configuración y resultados
//   ew_cli config                            lee la respuesta; imprime «v=3 vol=40 plazo=120» o NINGUNA
//   ew_cli comandos                          lee la respuesta; imprime «id tipo param» por cada comando válido
//   ew_cli intervalo                         lee la respuesta de la telemetría por stdin; imprime intervalo_s (0 = no vino)
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <vector>
#include "enlace_wifi.h"

static std::vector<uint8_t> desdeHex(const char* h) {
  std::vector<uint8_t> v;
  for (size_t i = 0; h[i] && h[i + 1]; i += 2) { char b[3] = {h[i], h[i + 1], 0}; v.push_back((uint8_t)strtoul(b, nullptr, 16)); }
  return v;
}
static void strlcpy_(char* d, const char* s, size_t n) { strncpy(d, s, n - 1); d[n - 1] = 0; }
static std::string leerTodo() { std::string s; char b[512]; size_t n; while ((n = fread(b, 1, sizeof b, stdin)) > 0) s.append(b, n); return s; }

int main(int argc, char** argv) {
  if (argc >= 4 && !strcmp(argv[1], "evento")) {
    std::vector<uint8_t> p = desdeHex(argv[3]);
    char buf[ew::MAX_JSON];
    size_t n = ew::eventoDeTrama((uint8_t)strtoul(argv[2], nullptr, 16), p.data(), p.size(), buf, sizeof buf);
    if (n) puts(buf);
    return 0;
  }
  if (argc >= 3 && !strcmp(argv[1], "telemetria")) {
    ew::Telemetria t;
    t.version = "0.1.0"; t.uptimeS = 120; t.heap = 180000; t.rssi = -58; t.maquina = 1; t.seq = (uint32_t)atoi(argv[2]); t.hayRtt = t.seq > 1; t.rttMs = 40;
    t.wifiConexionMs = 2100;
    ew::Resultado res[ew::MAX_RESULTADOS];
    if (argc >= 4) t.configVersion = atoi(argv[3]);
    for (int i = 4; i < argc && t.nResultados < ew::MAX_RESULTADOS; i++) {      // id:ok  o  id:fallo:motivo
      std::string a = argv[i];
      size_t p1 = a.find(':');
      if (p1 == std::string::npos) continue;
      ew::Resultado& r = res[t.nResultados++];
      strlcpy_(r.id, a.substr(0, p1).c_str(), sizeof r.id);
      r.ok = a.compare(p1 + 1, 2, "ok") == 0;
      size_t p2 = a.find(':', p1 + 1);
      if (p2 != std::string::npos) strlcpy_(r.motivo, a.substr(p2 + 1).c_str(), sizeof r.motivo);
    }
    t.resultados = res;
    char buf[ew::MAX_JSON];
    if (ew::telemetriaJson(t, buf, sizeof buf)) puts(buf);
    return 0;
  }
  if (argc >= 2 && !strcmp(argv[1], "respuesta")) {
    std::string j = leerTodo();
    ew::Salida s[ew::MAX_SALIDAS];
    int n = ew::tramasDeRespuesta(j.c_str(), j.size(), s, ew::MAX_SALIDAS);
    if (n < 0) { puts("JSON-MALO"); return 0; }
    for (int i = 0; i < n; i++) { printf("%02x:", s[i].tipo); for (int k = 0; k < s[i].largo; k++) printf("%02x", s[i].payload[k]); puts(""); }
    return 0;
  }
  if (argc >= 2 && !strcmp(argv[1], "config")) {
    std::string j = leerTodo();
    ew::ConfigRemota c;
    if (ew::configDeRespuesta(j.c_str(), j.size(), c)) printf("v=%u vol=%u plazo=%u\n", (unsigned)c.version, c.volumenPct, (unsigned)c.plazoReinicioS);
    else puts("NINGUNA");
    return 0;
  }
  if (argc >= 2 && !strcmp(argv[1], "comandos")) {
    std::string j = leerTodo();
    ew::Comando cm[ew::MAX_COMANDOS];
    int n = ew::comandosDeRespuesta(j.c_str(), j.size(), cm, ew::MAX_COMANDOS);
    for (int i = 0; i < n; i++) printf("%s %u %u\n", cm[i].id, cm[i].tipo, cm[i].param);
    return 0;
  }
  if (argc >= 2 && !strcmp(argv[1], "intervalo")) {
    std::string j = leerTodo();
    printf("%u\n", (unsigned)ew::intervaloDeRespuesta(j.c_str(), j.size()));
    return 0;
  }
  fputs("uso: ew_cli evento|telemetria|respuesta|intervalo\n", stderr);
  return 2;
}
