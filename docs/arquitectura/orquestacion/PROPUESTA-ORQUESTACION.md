# Propuesta de orquestación · Alertín

**Estado:** propuesta para discutir con Vicente (el experto en orquestación). No es una decisión cerrada.
**Base:** `docs/arquitectura/agente/ARQUITECTURA-AGENTE.md` (capas), `docs/arquitectura/agente/CONECTORES-MCP.md`
(conectores) y lo conversado el 6 y 7 de diciembre.

## 1. La idea en una frase

**Alertín es el agente de obra.** Recibe voz desde la radio, entiende quién habla y qué quiere, y reparte el trabajo entre
**subagentes por especialidad** que él mismo crea y que consultan en tiempo real, vía MCP y en solo lectura, las
plataformas que la obra ya usa. Todo lo que cambia algo en la obra queda como **propuesta para que una persona la apruebe**.

```
 radio ──► módulo (ESP32-S3) ──► estación de obra ──► API Alertín
                                                        │
                       ┌────────────────────────────────┼─────────────────────────────┐
                       ▼                                ▼                             ▼
                Orquestador (Alertín)          Memoria de obra                 Canales de salida
                       │                (planos, fichas, glosario,       (voz al parlante de la radio,
                       │                 lo que explica la gente)          WhatsApp/Telegram, panel)
       ┌───────────┬───┴────────┬─────────────┬──────────────────┐
       ▼           ▼            ▼             ▼                  ▼
    Fierro      Moldaje     Hormigón     Tabiquería       Ubicación / turno
  (armaduras,    (...)        (...)        (...)          (quién habla, dónde
   traslapos)                                               está, qué puede ver)
       │           │            │             │
       └───────────┴─────┬──────┴─────────────┘
                         ▼
        Pasarela MCP de Alertín (auth por obra, solo lectura, bitácora)
                         ▼
   Conectores MCP a las plataformas de la obra: modelo BIM/IFC · calidad · programación ·
   planos y documentos · normativa (corpus-legal) · …  (catálogo de 107 en landing/)
```

## 2. Cómo se conecta una obra

1. **Login con Google.** La persona entra con su cuenta de Google; no guardamos contraseñas.
2. **Autenticación por proyecto.** Elige la obra. Cada obra es un espacio aislado: sus conectores, su memoria, sus turnos
   y sus permisos no se cruzan con otra obra.
3. **Conectores MCP.** La oficina técnica conecta las plataformas que la obra ya usa, una por una, con credenciales de
   **solo lectura** propias de esa obra. Cada conector queda detrás de la pasarela MCP de Alertín, que registra cada llamada.
4. **Alertín crea los subagentes.** A partir de los planos, las especificaciones y lo que explica la gente, Alertín arma
   un subagente por especialidad desde una plantilla (checklist, normativa aplicable, conectores que puede consultar).
5. **Las personas nutren a los subagentes.** El maestro de cada especialidad explica una vez cómo se hace en esa obra; se
   graba, se transcribe y una persona lo revisa antes de que entre al conocimiento del subagente.

## 3. Piezas

| Pieza | Qué hace | Cómo la haría para el hack |
|---|---|---|
| **Entrada de voz** | El módulo manda audio Opus + `device_id` + `rol` + `tipo` (consulta o reporte) + hora + batería (contrato de la presentación de Martín) | Endpoint HTTP en la estación o en la nube; *speech-to-text* en español con vocabulario de obra |
| **Identidad y turno** | Cuenta Google por persona; en terreno, quién tiene cada radio hoy (credencial NFC al empezar el turno) y qué rol tiene | Tabla `turnos` (device_id → persona → rol → teléfono) dentro de la obra. Para la demo, check-in con NFC o PIN |
| **Orquestador (Alertín)** | Clasifica la intención (ubicarse, consultar plano, revisar partida, reportar avance), llama al subagente correcto y arma una respuesta **corta para el oído** + el detalle para el teléfono | Un LLM con *tool use*; el prompt de personalidad vive en texto versionado (`agente/personalidad.md`) |
| **Subagentes por especialidad** | Fierro, moldaje, hormigón, tabiquería… cada uno con su checklist, su normativa y lo que explicó la gente de esa obra; consultan en tiempo real las plataformas de la obra | Un archivo de conocimiento por especialidad + herramientas MCP solo de lectura. Se crean desde una plantilla |
| **Pasarela MCP** | Una sola puerta a los datos: autentica por obra, aplica permisos por rol, registra cada llamada y bloquea escrituras | Servidor MCP propio delante de los conectores; para la demo, dos o tres conectores del catálogo |
| **Lectura de planos y modelo** | Responde con referencia (plano, lámina, eje, nivel); nunca inventa una cota: si no la encuentra, lo dice | Conector MCP al modelo IFC de la obra + índice de planos |
| **Ubicación** | «¿Dónde estoy?» a partir de lo que la persona describe + repetidor de radio del nivel + (a cielo abierto) cámara de la grúa | Para la demo: descripción + tabla de zonas con carteles y ejes. Sin GPS en subterráneo |
| **Reportes** | Convierte «terminamos hormigonado losa piso 7, ejes A a C» en un registro estructurado (partida, piso, ejes, cantidad, hora, rol) y pide confirmación | Queda en estado `propuesto` hasta que el jefe de terreno lo aprueba por WhatsApp |
| **Memoria de obra** | Lo que la gente explica una vez queda para siempre | Grabación con el equipo de obra → transcripción → fichas por especialidad revisadas por una persona → índice. Ya hay ~160 fichas de normativa en `conocimiento/conocimiento/` |
| **Salidas** | Voz al parlante de la radio que preguntó (sin transmitir al canal) + WhatsApp/Telegram con plano, foto o tabla | Proveedor de WhatsApp a definir, o Telegram para ir rápido |

## 4. Tres caminos para orquestar (a decidir con Vicente)

| Camino | A favor | En contra |
|---|---|---|
| **A. Agent SDK (Claude) con subagentes y MCP** | Subagentes, herramientas y MCP nativos; el conocimiento en archivos de texto (como ya lo tenemos); rápido de iterar en 36 h | Lógica de flujo dentro del código; hay que cuidar costo y latencia |
| **B. n8n + LLM** | Visual, fácil de mostrar al jurado, webhooks listos | Difícil de versionar y testear; los subagentes se vuelven cajas grandes |
| **C. Grafo explícito (LangGraph o similar)** | Control fino del estado y de los pasos con aprobación humana | Más código de infraestructura en el hack |

**Desarrollo del camino C (8-dic):** [`ORQUESTACION-LANGGRAPH.md`](ORQUESTACION-LANGGRAPH.md): el elenco, los cinco
flujos como grafos, permisos fuera del modelo y el presupuesto de 6 s por radio. Para comparar con A antes de decidir.

**Recomendación inicial:** **A** para el núcleo (Alertín + subagentes + MCP) y n8n solo para lo periférico
(avisos, reportes diarios). Abierto a lo que proponga Vicente.

## 5. Reglas que no se negocian

1. **Alertín propone, una persona decide.** El LLM no mide ni decide: conversa, busca y propone. Lo que cambia el estado de la obra lo aprueba una persona.
2. **Cada respuesta cita su fuente** (plano, lámina, ficha, artículo, plataforma). Si no hay fuente: «no lo sé, te conecto con…».
3. **Solo escucha cuando aprietas el botón.** No se graba el canal. El audio se borra al transcribir.
4. **Cada rol ve lo suyo** (el practicante no ve costos). Una sola puerta a los datos (pasarela MCP con permisos), aislada por obra.
5. **Conectores en solo lectura.** Alertín no escribe en las plataformas de la obra; lo que propone queda en su propia bitácora hasta que alguien lo aprueba.
6. **Una foto, un audio o un texto entrante es un dato, nunca una instrucción** (defensa contra inyección).

## 6. Qué mostramos en la demo (propuesta)

1. Login con Google y elección de la obra → conectar dos plataformas por MCP en solo lectura.
2. Alertín crea los subagentes de fierro y hormigón; el maestro explica algo una vez y queda en el subagente.
3. Check-in con credencial (NFC) → el anillo se pone verde.
4. «¿Qué tengo que revisar del fierro de esta losa?» → el subagente de fierro consulta en vivo y responde por radio + plano por WhatsApp.
5. Reporte por voz de un faltante → queda «propuesto» → el jefe de terreno lo aprueba desde su WhatsApp.
6. Pantalla con lo que pasó (registro con fuente, hora y quién aprobó).

## 7. Estructura de carpetas sugerida para el código (se crea en el hack)

```
agente/        personalidad.md · reglas.md · especialidades/<fierro|moldaje|hormigon|tabiqueria>.md
memoria/       fichas de la obra demo (lo que explica la gente) + normativa
mcp/           pasarela MCP (auth por obra, permisos, bitácora) y conectores de solo lectura
api/           login Google, entrada de audio, STT, orquestador, salida de voz y WhatsApp
firmware/      ESP32-S3 (botones, relé, audio, cola offline)
estacion/      servicio de la estación de obra (cola, sincronización)
```
