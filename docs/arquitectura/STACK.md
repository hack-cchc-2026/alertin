# Stack propuesto para el hack

**Estado:** propuesta, 16-dic-2026. **El stack lo decide el equipo el primer día** (REFERENCIA-HACK, cierre;
[`docs/estrategia/previo/PLAN-HACK.md`](../estrategia/previo/PLAN-HACK.md) «Dom 13»: decide Vicente). Este documento junta lo que ya existe, las
alternativas y una recomendación por pieza. 🟨 = se decide en el evento.

Regla de la rúbrica: «se evalúa la pertinencia de lo elegido, no la cantidad de tecnologías» (bases, citado en
[`DECISIONES-CONSEJO-2026-12-08.md`](../contexto/DECISIONES-CONSEJO-2026-12-08.md) «Resumen» 1). Menos piezas, mejor defendidas.

---

## 1. Lo que ya existe y condiciona

| Pieza existente | Lenguaje | Qué aporta | Fuente |
|---|---|---|---|
| Kit WhatsApp Twilio | Node.js (ESM) | Firma `X-Twilio-Signature`, envío, plantillas, acreditación con código atado, PAUSA/SEGUIR/OBRA, 10 pruebas locales | [`software/agente/whatsapp/README.md`](../../software/agente/whatsapp/README.md) |
| Prototipo navegable | HTML estático | Comportamiento y textos de las pantallas (no es código de producto) | `software/plataforma/frontend/app/index.html`, REFERENCIA-HACK |
| Propuesta de orquestación | — | Caminos A (Agent SDK), B (n8n), C (LangGraph) | [`PROPUESTA-ORQUESTACION.md`](orquestacion/PROPUESTA-ORQUESTACION.md) §4 |
| Diseño LangGraph | Python | 5 grafos, versiones fijadas el 8-dic | [`ORQUESTACION-LANGGRAPH.md`](orquestacion/ORQUESTACION-LANGGRAPH.md) §9 |
| Evals y su corredor | Python | `correr_rol.py`, `hack-30-por-rol.jsonl`, pasarela simulada | `software/agente/conocimiento/evals/` |
| Contrato del conector | JSON Schema | 7 herramientas de solo lectura + `responder` | `docs/arquitectura/agente/CONECTOR-BIM.tools.json` |
| Prompts v0 | Markdown | `alertin-radio-v0`, `alertin-whatsapp-v0` | `software/agente/conocimiento/prompts/` |
| Hardware 15-dic | C++ (Arduino) | ESP32 WROOM, RC522, INMP441, PCM5102, pines definidos | [`hardware/MATERIALES-Y-PINES.md`](../../hardware/MATERIALES-Y-PINES.md) |

---

## 2. Propuesta por pieza

| Pieza | Recomendación | Alternativa | Por qué | Decide |
|---|---|---|---|---|
| **Backend y pasarela** | Python 3.11+ con FastAPI, un solo servicio | Node/TypeScript reusando `twilio.mjs` tal cual | Evals, LangGraph y su documentación están en Python. La firma de Twilio se valida igual en Python (`twilio.request_validator`) | 🟨 Vicente |
| **Orquestación** | Camino C: LangGraph 1.2.x con `create_agent` y middleware de permisos | Camino A: Claude Agent SDK con subagentes y MCP | C trae pausas de horas (`interrupt`), hilos que sobreviven reinicios, paralelo y Studio para el jurado. A tiene menos código de infraestructura. La propuesta del 7-dic recomendaba A y la del 8-dic desarrolla C: **no hay decisión registrada** | 🟨 Vicente |
| **Radio = 1 llamada** | Router por palabras clave en código + 1 vuelta de herramientas (2 llamadas al modelo) | Supervisor con subagentes (4 llamadas) | Presupuesto ≤ 6 s | ORQUESTACION-LANGGRAPH §3.1 |
| **Base de datos** | Postgres local en el laptop (Docker), con RLS por `obra_id` | Postgres administrado en la nube | La red del subterráneo es el riesgo 2 del plan. Local = la demo no depende del wifi del evento | 🟨 Vicente |
| **Hilos de LangGraph** | `langgraph-checkpoint-postgres` en la misma base | Memoria (`InMemorySaver`) solo para pruebas | Bitácora ≠ checkpointer | ORQUESTACION-LANGGRAPH §6 |
| **Login de oficina** | Google OAuth con `authlib` en FastAPI; acceso solo si el correo calza con una invitación | Auth administrado en la nube | Menos piezas. El cliente OAuth era tarea de Vicente para el 14-dic | 🟨 Vicente |
| **WhatsApp** | Twilio, subcuenta propia, sender «Alertín»; sandbox como plan B | Telegram (lo sugirió Martín por rapidez) | Kit probado en sandbox el 12-dic. Plantillas UTILITY: entrega de documento y aprobación con botones | Decidido (11-12 dic) |
| **Túnel para el webhook** | `cloudflared tunnel` hacia el laptop | Deploy en la nube | `PUBLIC_URL` debe ser idéntica a la de Twilio o todo da 403 | whatsapp/README |
| **Modelo por radio** | Modelo rápido con ID fijo en **una constante**, esfuerzo bajo; candidato `claude-haiku-5-5` | Otro proveedor de respaldo con su clave | ≤ 15 palabras y 3 s. Se elige con el eval antes de cambiar nada | 🟨 Equipo con el eval |
| **Modelo por WhatsApp** | Modelo con herramientas, ID fijo; candidatos `claude-sonnet-5-5` u `claude-opus-5-5`, esfuerzo medio | — | Hay tiempo; puede consultar especialistas en paralelo | 🟨 Equipo con el eval |
| **Voz a texto** | Proveedor con español de Chile y vocabulario de obra (lista de palabras: partida, moldaje, enfierradura, traslapo…) | Dos candidatos medidos en p50 y p95 el viernes | Ruido de 85 dB | 🟨 Medir |
| **Texto a voz** | Proveedor con streaming (primera frase sin esperar el resto) y voz latina neutra o chilena | Voz del sistema operativo como respaldo offline | ~0,5 s a la primera palabra | 🟨 Medir |
| **Firmware** | Arduino-ESP32 con PlatformIO; librerías MFRC522 (RC522) e I2S del core | ESP-IDF | Más rápido de armar; Martín y Vicente ya tienen pines | 🟨 Martín |
| **Audio módulo → gateway** | PCM 16 kHz mono por WebSocket o HTTP por trozos | Opus (propuesta del 7-dic) | La ESP32 clásica no comprime Opus con holgura [I] | 🟨 Martín + Vicente |
| **Portal** | Páginas servidas por FastAPI (plantillas + HTMX), estilo del prototipo: blanco, Montserrat | Next.js | Dos superficies en 4 h (Personas, Aprobaciones y bitácora). Menos piezas | 🟨 Vicente |
| **Conectores** | Servidor MCP propio de solo lectura sobre IFC/BCF abiertos + datos de las obras ficticias; un sandbox de software de obra si hay credenciales | MCP oficiales con OAuth de lectura (OnStageObra, Kraaft) si sobra | Nada «integrado» que no se haya llamado en vivo | REFERENCIA-HACK «Conectores» |
| **IFC** | IfcOpenShell para leer elementos y GUID | — | El GUID de V-B8 se copia del IFC, no se inventa | obras-ficticias/README |
| **Visor BIM** (si entra) | three.js con GLB propio, escrito en el evento, sin marca | Reusar un visor existente | Escribirlo en el evento cuenta para el 30 % y evita marcas ajenas | PLAN-HACK pregunta 2 |
| **Trazas** | Ninguna externa por defecto; si se usa LangSmith, solo datos ficticios | LangSmith gratis (5.000 trazas al mes) | Las trazas copian lo que pasa por el modelo | ORQUESTACION-LANGGRAPH §8 |

---

## 3. Versiones ya verificadas (8-dic-2026, PyPI)

| Paquete | Versión |
|---|---|
| `langgraph` | 1.2.25 |
| `langchain[mcp]` | 1.5.2 |
| `langchain-anthropic` | 1.9.0 |
| `langgraph-checkpoint-postgres` | 3.2.1 |
| `langgraph-cli[inmem]` | 0.5.0 |

No usar `create_react_agent` (obsoleto), `langchain-mcp-adapters` (pasó a `langchain.mcp`) ni `langgraph-supervisor`
(sin mantención). Fuente: ORQUESTACION-LANGGRAPH §9.

---

## 4. Estructura de `software/` sugerida

Se crea en el evento, con commits con hora. Adapta la de PROPUESTA-ORQUESTACION §7.

```
hack/
  firmware/        ESP32: tarjeta, botones, audio I2S, wifi, tonos
  gateway/         recibe audio y UID, devuelve audio (puede ir dentro de api/)
  api/             FastAPI: turnos, consultas, webhooks WhatsApp, portal
  pasarela/        política de permisos (JSON versionado), filtro, revalidación
  grafos/          radio, whatsapp, reporte, maestro_enseña
  mcp/             servidor MCP de solo lectura (IFC, obras ficticias)
  datos/           semillas de obra A y B (copia de conocimiento/hack-prep/obras-ficticias/)
  pruebas/         casos de PERMISOS.md §8 + eval hack-30-por-rol
```

---

## 5. Lo que hay que tener antes de las 16:00 del viernes

| Qué | Dueño sugerido | Fuente |
|---|---|---|
| Key de IA del equipo con saldo verificado el 17-dic y tope en USD; proveedor de respaldo | Rodrigo | REFERENCIA-HACK checklist |
| Sender de WhatsApp «Alertín» ONLINE y 2 plantillas aprobadas (`node verificar.mjs`); si no, sandbox unido en los teléfonos de la demo | Rodrigo | whatsapp/README |
| Cliente OAuth de Google | Vicente | DECISIONES-CONSEJO §h |
| Módulo armado en protoboard: CONSULTA graba, NFC lee UID, audífono suena | Martín | martin-materiales-y-armado |
| Router o red propia de 2,4 GHz para ESP32 y laptop | Martín | DECISIONES-CONSEJO §h |
