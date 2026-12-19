# CLAUDE.md · firmware

Aplica a `firmware/`. Las reglas generales están en [`../CLAUDE.md`](../CLAUDE.md); no las repito.

1. Lee [`CONTEXTO.md`](CONTEXTO.md) antes de programar: pinout, buses, protocolo, tiempos y lo que sigue abierto.
2. **Manda el plano** ([`plano-conexiones.csv`](plano-conexiones.csv)). Un solo botón (CONSULTA, GPIO 27) y un solo LED (GPIO 21).
   `hardware/MATERIALES-Y-PINES.md` está reemplazado en pinout.
3. Para cualquier otro dato: `python3 docs/contexto/rag/ctx.py buscar "<pregunta>"`. Si el resultado dice `reemplazado` o `archivo`,
   no lo uses sin confirmar. Sin resultado: «no lo sé»; pregunta.
4. Los pines viven en un solo archivo, `esp32/include/pines.h`, con los nombres de `ctx.py` (`PIN_BOTON`, `PIN_LED`…).
   Después de tocar pines o `CONTEXTO.md`: `python3 docs/contexto/rag/ctx.py verificar`.
5. Nada de wifi, contraseñas ni llaves en el código: van en `.env.local` o en un archivo ignorado por git.
6. Alcance: no se edita `software/` ni `hardware/`. Si el contrato con el servidor tiene que cambiar, se avisa a su dueño.
7. Hoy la placa va solo por USB (el 5 V del módulo 18650 está desconectado). Cuando se conecte, desconéctalo antes de grabar:
   no pueden alimentar la placa a la vez que el USB.
