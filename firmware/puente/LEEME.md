# Puente del módulo (hito 3)

Python en el PC de la demo. Lee el módulo por USB (protocolo v1), habla con el servidor del agente (`POST /modulo/evento`) y levanta un
monitor web local para mirar y disparar a mano.

```bash
# 1. servidor del agente (Rodrigo):  cd software/agente/servidor && SIMULAR=todo npm start     (Node 20 o más)
# 2. puente + monitor:
python3 -I firmware/puente/puente.py            # monitor en http://127.0.0.1:8791/
```

Opciones: `--puerto /dev/ttyUSB0`, `--servidor http://127.0.0.1:8790`, `--monitor 8791`. `ALERTIN_TOKEN` si el servidor no es local.
Si el cable se suelta o el servidor se cae, el puente lo dice en el monitor y reintenta; el módulo sigue en modo local.

## Qué hace hoy

| Del módulo | Al servidor | Del servidor al módulo |
|---|---|---|
| `HOLA` | `hola` | `LED` |
| `TARJETA` | `tarjeta` con el UID **ficticio** (alias) | `ROL` y `LED` |
| `BOTON` | `boton` | nada (el módulo ya sonó solo) |
| `AUDIO` … `AUDIO_FIN` | nada todavía: se guarda la captura | `AUDIO_FIN` vacío: el módulo no se queda esperando |
| `ESTADO`, `ERROR` | `estado`, `error` | — |

Sin voz todavía: la transcripción (hito 4) y la voz de respuesta (hito 5) se enchufan en `Puente.stt` y `Puente.voz`. Mientras tanto la
consulta se escribe en el panel («plan B»). Un `PING` cada 10 s mantiene al módulo fuera del modo local.

## Tarjetas reales → tarjetas ficticias

Las tarjetas reales **no se escriben en el repo**. Crea `~/.config/alertin/alias-uid.json` (o apunta `ALERTIN_ALIAS` a otro archivo):

```json
{ "_nota": "UID real → UID ficticio de la demo (servidor.mjs, TARJETAS_DEMO)",
  "<UID real en hexadecimal>": "04D49C" }
```

Sin alias, el servidor recibe `SIN-ALIAS` y rechaza la tarjeta. Las pantallas y la bitácora muestran solo `****xx`.
El monitor es solo `127.0.0.1`, pide token en cada llamada y revisa el `Host`.

## Pruebas (sin placa ni servidor real)

`firmware/pruebas-pc.sh` corre todo: protocolo y máquina en C++ (con sanitizers), protocolo, enlace simulado, observador, traducción,
puente y monitor, y la prueba del script de sonido. Las pruebas del puente usan un servidor de mentira que copia los mensajes de `modulo.mjs`;
`test_traduccion.py` avisa si `modulo.mjs` o las tarjetas de la demo cambian.
