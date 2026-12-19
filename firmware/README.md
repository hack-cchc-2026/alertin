# Firmware · ESP32

**Lo lleva:** Vicente · **Rama:** `vicente/firmware`

El firmware hace cuatro cosas: lee la tarjeta NFC, avisa cuando se aprietan los botones, manda el audio del micrófono
mientras el botón está apretado y reproduce en el audífono la respuesta que llega del PC. Todo pasa por el PC (el
«puente»), que habla con el agente.

```
[ESP32] ──USB serie (o wifi)──▶ [PC: puente + monitor] ──HTTP──▶ [software/agente]
   ▲                                   │
   └──────── rol, LED, audio ◀─────────┘
```

## Orden de trabajo

1. **Ida y vuelta por USB:** el ESP32 manda `hola` y el PC le contesta `rol`. Con eso ya se puede mostrar el cargo al pasar la tarjeta.
2. **Monitor de señales:** una pantalla en el PC que muestra cada mensaje en vivo (tarjeta, botones, batería, errores).
   Se muestra 5 segundos en la demo y nos dice al tiro dónde falló algo.
3. **Audio:** micrófono → PC mientras el botón está apretado; respuesta del PC → audífono.
4. **Plan B:** desde el monitor se puede disparar a mano cualquier evento (tarjeta, botón, alerta) si el módulo falla en el escenario.

El contrato de mensajes está en [`PROTOCOLO.md`](PROTOCOLO.md). Si lo cambias, cámbialo también en `software/agente`.

## Estructura sugerida

```
firmware/
├── esp32/      Proyecto del ESP32 (PlatformIO o Arduino IDE)
└── monitor/    Puente y monitor en el PC
```
