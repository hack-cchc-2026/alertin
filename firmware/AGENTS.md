# AGENTS.md · firmware

Las instrucciones viven en [`CLAUDE.md`](CLAUDE.md) y [`CONTEXTO.md`](CONTEXTO.md). Léelos antes de programar.

@CLAUDE.md

Resumen mínimo si tu herramienta no sigue el import:

- Manda `plano-conexiones.csv`: un botón (GPIO 27), un LED (GPIO 21), parlante por UDA1334A + PAM8403, MicroSD y RC522 en el mismo SPI.
- Buscar contexto: `python3 docs/contexto/rag/ctx.py buscar "<pregunta>"`. Comprobar citas y pines: `... ctx.py verificar`.
- Solo `firmware/`. Sin secretos en el repo. El módulo capta solo con el botón apretado y nunca transmite por radio.
