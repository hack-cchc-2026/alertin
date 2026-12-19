#!/usr/bin/env bash
# Compila y corre las pruebas nativas del protocolo con g++ (sin PlatformIO ni descargas), con sanitizers.
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
raiz="$(cd "$aqui/../../../.." && pwd)"
salida="${TMPDIR:-/tmp}/alertin-test-protocolo"
g++ -std=c++17 -Wall -Wextra -Werror -O1 -g -fsanitize=address,undefined -fno-sanitize-recover=undefined \
  -I"$aqui/../../lib/protocolo" "$aqui/test_protocolo.cpp" "$aqui/../../lib/protocolo/protocolo.cpp" -o "$salida"
"$salida" "$raiz/firmware/vectores-protocolo.txt"
