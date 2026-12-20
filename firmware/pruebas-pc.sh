#!/usr/bin/env bash
# Todas las pruebas que no necesitan la placa: C++ nativo (con sanitizers), Python y el contrato con el servidor real. Sale con error si algo falla.
set -euo pipefail
aqui="$(cd "$(dirname "$0")" && pwd)"
"$aqui/esp32/pruebas/nativas/correr.sh"
python3 -I "$aqui/herramientas/test_firmar_ota.py" 2>&1 | tail -3
for t in test_protocolo test_enlace_simulado test_observador test_prueba_sonido test_traduccion test_puente test_servidor_prueba_wifi; do
  echo "== $t"
  python3 -I "$aqui/puente/$t.py" 2>&1 | tail -3
  [ "${PIPESTATUS[0]}" -eq 0 ] || { echo "FALLÓ $t"; exit 1; }
done
# Contrato con el servidor REAL del agente (necesita Node 20+, `npm ci` en software/agente/servidor y ArduinoJson). Sin eso sale 77: se dice, no se da por verde.
echo "== contrato_servidor"
set +e
python3 -I "$aqui/esp32/pruebas/nativas/contrato_servidor.py" 2>&1 | tail -4
codigo="${PIPESTATUS[0]}"
set -e
if [ "$codigo" -eq 77 ]; then OMITIDAS="contrato con el servidor real"; elif [ "$codigo" -ne 0 ]; then echo "FALLÓ contrato_servidor"; exit 1; fi
if [ -n "${OMITIDAS:-}" ]; then echo "TODO OK (omitida: $OMITIDAS)"; else echo "TODO OK"; fi
