#!/usr/bin/env bash
# Todas las pruebas que no necesitan la placa: C++ nativo (con sanitizers) y Python. Sale con error si algo falla.
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
"$aqui/esp32/pruebas/nativas/correr.sh"
for t in test_protocolo test_enlace_simulado test_observador test_prueba_sonido test_traduccion test_puente test_servidor_prueba_wifi; do
  echo "== $t"
  python3 -I "$aqui/puente/$t.py" 2>&1 | tail -3
  [ "${PIPESTATUS[0]}" -eq 0 ] || { echo "FALLÓ $t"; exit 1; }
done
echo "TODO OK"
