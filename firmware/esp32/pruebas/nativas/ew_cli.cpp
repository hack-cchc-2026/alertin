// Herramienta de línea de comandos sobre lib/enlace_wifi, solo para la prueba de contrato con el servidor real (contrato_servidor.py).
//   ew_cli evento <tipo hex> <payload hex>   imprime el JSON de POST /modulo/evento (o nada si esa trama no se reenvía)
//   ew_cli telemetria <seq>                  imprime una telemetría de ejemplo
//   ew_cli respuesta                         lee la respuesta del servidor por stdin; imprime «tipo:payload» en hex por cada trama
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
  if (argc >= 2 && !strcmp(argv[1], "intervalo")) {
    std::string j = leerTodo();
    printf("%u\n", (unsigned)ew::intervaloDeRespuesta(j.c_str(), j.size()));
    return 0;
  }
  fputs("uso: ew_cli evento|telemetria|respuesta|intervalo\n", stderr);
  return 2;
}
