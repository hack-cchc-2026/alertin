#!/usr/bin/env bash
# Compila y corre las pruebas nativas (protocolo, máquina de estados, lógica de la prueba de wifi y traducción del modo wifi) con g++ y sanitizers.
# No descarga nada. La traducción del modo wifi necesita ArduinoJson: sale de .pio/libdeps (la deja `pio pkg install -e modulo_wifi`) o de ARDUINOJSON_SRC.
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
raiz="$(cd "$aqui/../../../.." && pwd)"
lib="$aqui/../../lib"
tmp="${TMPDIR:-/tmp}"
opciones=(-std=c++17 -Wall -Wextra -Werror -O1 -g -fsanitize=address,undefined -fno-sanitize-recover=undefined)

g++ "${opciones[@]}" -I"$lib/protocolo" "$aqui/test_protocolo.cpp" "$lib/protocolo/protocolo.cpp" -o "$tmp/alertin-test-protocolo"
"$tmp/alertin-test-protocolo" "$raiz/firmware/vectores-protocolo.txt"

g++ "${opciones[@]}" -I"$lib/protocolo" -I"$lib/maquina" "$aqui/test_maquina.cpp" "$lib/maquina/maquina.cpp" "$lib/protocolo/protocolo.cpp" -o "$tmp/alertin-test-maquina"
"$tmp/alertin-test-maquina"

g++ "${opciones[@]}" -I"$lib/prueba_wifi" -I"$lib/enlace_wifi" -I"$lib/ota" "$aqui/test_prueba_wifi.cpp" -o "$tmp/alertin-test-prueba-wifi"
"$tmp/alertin-test-prueba-wifi"

g++ "${opciones[@]}" -I"$lib/cola_sd" "$aqui/test_cola.cpp" -o "$tmp/alertin-test-cola"
"$tmp/alertin-test-cola"

g++ "${opciones[@]}" -I"$lib/ota" "$aqui/test_ota.cpp" -o "$tmp/alertin-test-ota"
"$tmp/alertin-test-ota"

# Traducción trama ↔ JSON del modo wifi: necesita ArduinoJson (se incluye como «sistema» para que sus avisos no frenen la compilación).
json_src="${ARDUINOJSON_SRC:-}"
if [ -z "$json_src" ]; then json_src="$(ls -d "$aqui"/../../.pio/libdeps/*/ArduinoJson/src 2>/dev/null | head -1 || true)"; fi
if [ -z "$json_src" ] || [ ! -f "$json_src/ArduinoJson.h" ]; then
  echo "FALTA ArduinoJson para probar lib/enlace_wifi. Corre:  cd firmware/esp32 && pio pkg install -e modulo_wifi   (o define ARDUINOJSON_SRC)" >&2
  exit 1
fi
g++ "${opciones[@]}" -Wno-maybe-uninitialized -I"$lib/protocolo" -I"$lib/enlace_wifi" -I"$lib/ota" -isystem "$json_src" "$aqui/test_enlace_wifi.cpp" "$lib/protocolo/protocolo.cpp" -o "$tmp/alertin-test-enlace-wifi"
"$tmp/alertin-test-enlace-wifi"
