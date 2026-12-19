# Protocolo ESP32 ↔ PC (v0, 18-dic)

Propuesta inicial para que firmware y software partan con el mismo contrato. Vicente la ajusta; si cambia, se actualiza
aquí y en `software/agente`.

## Transporte

- **Principal: USB serie** a 921.600 baudios. No depende del wifi del evento, que va a estar saturado.
- **Alternativa: wifi** con WebSocket al PC (`ws://<ip-del-pc>:8787/modulo`), mismos mensajes.
- Cada mensaje de control es **una línea JSON** terminada en `\n`.
- El audio va en bloques binarios aparte (ver abajo), para no inflar el JSON.

## Del ESP32 al PC

| `tipo` | Campos | Cuándo |
|---|---|---|
| `hola` | `modulo`, `version`, `bateria_mv` | Al encender y cada vez que se reconecta |
| `tarjeta` | `uid` (hex) | Al pasar una tarjeta por el RC522 |
| `boton` | `boton` (`consulta`\|`reporte`), `estado` (`apretado`\|`suelto`) | Al apretar y al soltar |
| `estado` | `bateria_mv`, `wifi_rssi`, `heap`, `uptime_s` | Cada 5 s |
| `error` | `pieza` (`nfc`\|`mic`\|`dac`\|`wifi`), `detalle` | Cuando algo falla |

```json
{"tipo":"tarjeta","uid":"04A2B91C"}
{"tipo":"boton","boton":"consulta","estado":"apretado"}
```

## Del PC al ESP32

| `tipo` | Campos | Qué hace el módulo |
|---|---|---|
| `rol` | `cargo`, `nombre`, `permitido` (bool) | LED azul fijo si está habilitado; naranjo si no |
| `led` | `color` (`azul`\|`naranjo`), `modo` (`fijo`\|`parpadeo`\|`apagado`) | Cambia el LED |
| `acuse` | — | Pitido corto: «te escuché» (en menos de 1 s) |
| `ping` | — | Responde `estado` |

## Audio

- Micrófono: PCM 16 bits, 16 kHz, mono. Mientras el botón está apretado el ESP32 manda bloques
  `0xA1 <largo uint16> <bytes>`; al soltar manda la línea `{"tipo":"audio_fin"}`.
- Respuesta: el PC manda bloques `0xA2 <largo uint16> <bytes>` con el mismo formato y el ESP32 los reproduce por el DAC.

## Lo que muestra el monitor

Una línea por mensaje con hora, tipo y datos; un indicador de conexión; la última tarjeta y su cargo; y botones para
simular `tarjeta`, `boton` y una alerta del oyente de canal (plan B de la demo).
