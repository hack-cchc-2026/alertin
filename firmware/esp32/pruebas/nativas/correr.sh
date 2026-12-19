#!/usr/bin/env bash
# Compila y corre las pruebas nativas (protocolo, máquina de estados y lógica de la prueba de wifi) con g++, sin PlatformIO ni descargas, con sanitizers.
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

g++ "${opciones[@]}" -I"$lib/prueba_wifi" "$aqui/test_prueba_wifi.cpp" -o "$tmp/alertin-test-prueba-wifi"
"$tmp/alertin-test-prueba-wifi"
