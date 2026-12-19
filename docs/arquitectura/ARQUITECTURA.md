# Arquitectura de Alertín

**Versión:** 16-dic-2026, para el Hack CChC (18-20 dic). Es **diseño declarado**: el código se escribe en el evento, en
`software/`, con commits con hora ([`README.md`](../../README.md)).
**Hardware vigente:** el de Martín al 15-dic ([`docs/contexto/DECISIONES.md`](../contexto/DECISIONES.md),
[`hardware/MATERIALES-Y-PINES.md`](../../hardware/MATERIALES-Y-PINES.md)).
Reemplaza al de los tres dispositivos con XIAO ESP32-S3 Sense y PN532 del 12-13 dic
([trabajo previo](../trabajo-previo/README.md)).
**Permisos vigentes:** [`PERMISOS.md`](PERMISOS.md) (matriz de Martín, 17-dic).

---

## 1. En una frase

Una persona aprieta **CONSULTA** en un módulo de cintura, pregunta por voz y escucha la respuesta en su audífono de una
oreja. Antes de que la pregunta llegue al modelo, una **pasarela en código** decide qué puede saber ese cargo en esa obra.
Lo largo llega por WhatsApp. Lo que cambia algo en la obra queda **propuesto** hasta que una persona lo aprueba.

Fuentes: [`README.md`](../../README.md), [`DECISIONES-CONSEJO-2026-12-08.md`](../contexto/DECISIONES-CONSEJO-2026-12-08.md) §b-§c,
[`ORQUESTACION-LANGGRAPH.md`](orquestacion/ORQUESTACION-LANGGRAPH.md) §2.

---

## 2. Contexto (C4 nivel 1)

```mermaid
flowchart LR
    T["Trabajador de terreno<br/>capataz, maestro, subcontrato, bodeguero"]
    O["Oficina<br/>administrador de obra, oficina técnica,<br/>jefe de terreno, prevencionista"]
    A(["Alertín<br/>agente de obra"])
    SW[("Software de obra<br/>modelo BIM e IFC, planos, calidad,<br/>programación, bodega")]
    WA["WhatsApp<br/>vía Twilio"]
    IA["Proveedores de IA<br/>modelo, voz a texto, texto a voz"]
    G["Google<br/>login de oficina"]
    R["Radio de la obra<br/>no se toca: Alertín no transmite"]

    T -- "voz con CONSULTA o REPORTE + tarjeta NFC" --> A
    A -- "respuesta corta al audífono" --> T
    A -- "detalle, planos, aprobaciones" --> WA
    WA --> T
    WA --> O
    O -- "invita, asigna cargos, aprueba, pausa" --> A
    A -- "solo lectura por MCP" --> SW
    A --> IA
    O -- "Continuar con Google" --> G
    T -. "sigue usando su radio igual" .- R
```

Qué **no** hace Alertín (reglas del equipo): no transmite por la radio, no escucha el canal, no escribe en el software
de obra, no usa biometría. Fuentes: [`CONTEXTO-EQUIPO.md`](../contexto/DECISIONES.md) «Hardware», DECISIONES-CONSEJO §b y §e.

---

## 3. Contenedores (C4 nivel 2)

```mermaid
flowchart TB
    subgraph CINTURA["Módulo de cintura · ESP32 clásica WROOM"]
        NFC["Lector NFC RC522<br/>tarjeta MIFARE"]
        MIC["Micrófono I2S INMP441"]
        BTN["Botones CONSULTA y REPORTE<br/>LED azul y naranjo"]
        DAC["DAC I2S PCM5102<br/>jack 3,5 mm a audífono"]
        FW["Firmware<br/>capta solo con botón apretado"]
        NFC --> FW
        MIC --> FW
        BTN --> FW
        FW --> DAC
    end

    subgraph LAPTOP["Laptop de la demo · gateway"]
        GW["Gateway de dispositivos<br/>recibe audio y UID por wifi"]
        API["API de Alertín<br/>turnos, consultas, webhooks"]
        PAS["Pasarela · el portero<br/>matriz cargo × tipo × alcance<br/>denegación por defecto"]
        ORQ["Orquestador<br/>grafos de radio, WhatsApp,<br/>reporte, maestro enseña"]
        BIT["Bitácora · el escribano<br/>solo agrega"]
        DB[("Postgres<br/>aislamiento por obra")]
        POR["Portal web<br/>Personas · Aprobaciones y bitácora"]
        MCPC["Clientes MCP<br/>solo lectura, token por obra"]
    end

    subgraph NUBE["Servicios externos"]
        STT["Voz a texto"]
        LLM["Modelo de lenguaje<br/>ID fijo"]
        TTS["Texto a voz"]
        TW["Twilio WhatsApp<br/>subcuenta Alertín"]
        GOO["Google OAuth"]
        SWO[("Conectores de obra<br/>IFC y BCF abiertos, sandbox")]
    end

    FW -- "wifi · HTTP o WebSocket" --> GW
    GW --> API
    API --> PAS
    PAS --> ORQ
    ORQ --> PAS
    PAS --> MCPC
    MCPC --> SWO
    ORQ --> LLM
    API --> STT
    API --> TTS
    API --> BIT
    BIT --> DB
    PAS --> DB
    API <--> TW
    POR --> API
    POR --> GOO
    GW -- "audio de respuesta" --> FW
```

| Contenedor | Qué hace | Dónde corre en la demo | Fuente |
|---|---|---|---|
| Módulo de cintura | Lee tarjeta, capta voz **solo** con botón, reproduce respuesta | ESP32 clásica del kit | AL-16-DIC «Decidido» |
| Gateway | Recibe audio + UID + botón + batería; devuelve audio | Laptop | AL-16-DIC «Red demo» |
| API | Turnos, consultas, webhooks de WhatsApp, portal | Laptop (túnel para Twilio) | [`software/agente/whatsapp/README.md`](../../software/agente/whatsapp/README.md) |
| Pasarela | Decide qué ve el cargo antes del modelo | Laptop, en código | [`PERMISOS.md`](PERMISOS.md) |
| Orquestador | Grafos por flujo; especialistas como alcance de herramientas | Laptop | [`ORQUESTACION-LANGGRAPH.md`](orquestacion/ORQUESTACION-LANGGRAPH.md) §3 |
| Bitácora | Quién preguntó, fuente, decisión, quién aprobó, costo | Postgres | REFERENCIA-HACK «Modelo de datos» |
| Portal | Personas, aprobaciones, bitácora, botón Pausar | Navegador | REFERENCIA-HACK «Pantallas» |
| Conectores | IFC/BCF abiertos y un sandbox de software de obra, solo lectura | Externos o locales | REFERENCIA-HACK «Conectores para la demo» |

**Por qué laptop y no Raspberry Pi o nube:** el módulo ya habla por wifi con el laptop (decidido 15-dic) y la red del
evento es un riesgo (subterráneo, hasta 170 personas): todo lo que no sea IA corre local. Fuente:
[`docs/estrategia/previo/PLAN-HACK.md`](../estrategia/previo/PLAN-HACK.md) «Riesgos» 2.

---

## 4. Consulta por radio, de punta a punta

Camino crítico de la demo. Presupuesto: **≤ 6 s** del botón suelto a la primera palabra en 18 de 20 intentos
(DECISIONES-CONSEJO §e; ORQUESTACION-LANGGRAPH §7).

```mermaid
sequenceDiagram
    autonumber
    actor P as Persona con guantes
    participant M as Módulo ESP32
    participant G as Gateway laptop
    participant A as API y turnos
    participant S as STT
    participant W as Pasarela
    participant O as Orquestador
    participant C as Conector MCP
    participant L as Modelo
    participant T as TTS
    participant B as Bitácora
    participant WA as WhatsApp

    P->>M: Acerca tarjeta NFC
    M->>G: UID de la tarjeta
    G->>A: abrir turno con UID y módulo
    A->>A: UID a membresía, cargo, obra, frente
    A-->>M: tono y LED Hola capataz
    P->>M: Aprieta CONSULTA y habla
    M->>G: audio PCM mientras el botón está apretado
    P->>M: Suelta CONSULTA
    M-->>P: Recibido, reviso en menos de 1 s
    G->>A: consulta con turno y audio
    A->>B: registrar consulta antes de empezar
    A->>S: audio
    S-->>A: texto con confianza
    A->>W: texto y contexto fijado por el servidor
    W->>W: herramientas permitidas para cargo y obra
    W->>O: pregunta y solo herramientas permitidas
    O->>L: prompt de radio con datos envueltos
    L->>W: pide herramienta bim_lamina
    W->>C: llamada de solo lectura con token de la obra
    C-->>W: filas con fuente
    W->>W: filtrar filas y campos por cargo y alcance
    W-->>L: solo datos permitidos
    L-->>O: responder con voz, whatsapp y fuentes
    O->>W: respuesta propuesta
    W->>W: revalidar turno y cargo, voz de 15 palabras sin montos
    W->>T: texto de voz
    T-->>G: audio
    G-->>M: audio
    M-->>P: respuesta en el audífono
    W->>WA: detalle o recorte de la lámina
    W->>B: decisión, fuente, costo USD, latencia
```

| Tramo | Objetivo | Si falla | Fuente |
|---|---|---|---|
| Acuse | < 1 s, lo dice el módulo o el gateway sin esperar al modelo | — | ORQUESTACION-LANGGRAPH §7 |
| Voz a texto | ~1 s [I] | 2 veces sin entender: «No te entiendo por radio. Pídelo por WhatsApp.» | DECISIONES-CONSEJO §c |
| Pasarela | < 50 ms, sin IA | — | ORQUESTACION-LANGGRAPH §7 |
| Modelo + 1 herramienta | ≤ 3 s [I]; timeout 4 s | «Lo busco y te llega al WhatsApp.» Nunca silencio | REFERENCIA-HACK checklist |
| Texto a voz, primera palabra | ~0,5 s [I], en streaming | — | ORQUESTACION-LANGGRAPH §7 |
| Sin red | Tono «en cola»; se envía al volver | — | DECISIONES-CONSEJO §c |

[I] = inferido; se mide el primer día con p50 y p95 sobre 20 preguntas.

---

## 5. Reporte con aprobación humana

«Alertín propone; una persona decide.» Dos «sí»: quien reporta confirma lo entendido y el jefe de terreno aprueba.
Fuente: ORQUESTACION-LANGGRAPH §3.3.

```mermaid
sequenceDiagram
    autonumber
    actor C as Capataz
    participant M as Módulo
    participant A as API
    participant O as Grafo de reporte
    participant B as Bitácora y propuestas
    participant WA as WhatsApp
    actor J as Jefe de terreno

    C->>M: Aprieta REPORTE y dice terminamos losa piso 7 ejes A a C
    M->>A: audio con turno
    A->>O: texto y contexto
    O->>O: extraer partida, piso, ejes, cantidad contra el catálogo de la obra
    O-->>C: Entendí hormigonado losa piso 7 ejes A a C, correcto
    C->>O: Sí
    O->>B: propuesta tipo avance en estado propuesto
    O->>WA: plantilla de aprobación con botones
    WA->>J: Sí, Corregir, Ver
    Note over O: el grafo queda en pausa, sin proceso corriendo
    J->>WA: Sí
    WA->>A: webhook firmado
    A->>O: reanudar el hilo de esa propuesta
    O->>O: releer estado y permiso del aprobador
    O->>B: confirmado, por quién y cuándo
    O-->>C: Aprobado por el jefe de terreno
```

```mermaid
stateDiagram-v2
    [*] --> propuesto: alguien reporta o enseña
    propuesto --> confirmado: aprueba el cargo que corresponde
    propuesto --> rechazado: rechaza
    propuesto --> corregir: pide corrección
    corregir --> propuesto: se reenvía corregido
    confirmado --> [*]
    rechazado --> [*]
```

Quién aprueba cada tipo de propuesta: [`PERMISOS.md`](PERMISOS.md) §2.1. Alertín nunca escribe en el libro de obra ni en
el software de obra: deja el texto propuesto (DECISIONES-CONSEJO §d).

---

## 6. El maestro enseña una vez

```mermaid
flowchart LR
    G["Maestro explica<br/>grabación"] --> TX["Voz a texto<br/>el audio se borra"]
    TX --> CU["Aprendiz IA<br/>arma la ficha con autor"]
    CU --> RV["Revisión<br/>contradice normativa o trae órdenes escondidas<br/>marca, no borra"]
    RV --> AP{"Jefe de terreno<br/>aprueba"}
    AP -- "sí" --> PU["Publicada en el saber<br/>de la especialidad"]
    AP -- "no" --> RE["Rechazada<br/>queda en bitácora"]
    PU --> CI["Alertín la cita<br/>con autor y fecha"]
```

Fuentes: ORQUESTACION-LANGGRAPH §3.4; DECISIONES-CONSEJO §a (momento M4); trampas K-03 a K-06 en
[`software/agente/datos/obras-ficticias/README.md`](../../software/agente/datos/obras-ficticias/README.md).

---

## 7. Acreditación por WhatsApp (terreno, 3 toques)

El administrador invita por teléfono con un cargo por obra. Nadie elige su cargo. Fuentes: DECISIONES-CONSEJO §b y §c;
[`software/agente/whatsapp/servidor.mjs`](../../software/agente/whatsapp/servidor.mjs) (ya implementa código atado, 10 min, un solo uso, 5 intentos).

```mermaid
sequenceDiagram
    autonumber
    actor AO as Administrador de obra
    participant PO as Portal
    participant A as API
    actor P as Persona invitada
    participant WA as WhatsApp Twilio

    AO->>PO: invitar teléfono con cargo y obra
    PO->>A: crear membresía invitada e invitación de un solo uso
    A-->>P: link o QR firmado
    P->>A: abre el link, toque 1
    A-->>P: Constructora te invitó a Obra como Cargo y aviso de privacidad
    P->>A: Entendido y abrir WhatsApp, toque 2
    A->>A: código atado a persona y obra, vence en 10 min
    A-->>P: abre wa.me con ALERTIN y el código ya escrito
    P->>WA: Enviar, toque 3
    WA->>A: webhook con firma X-Twilio-Signature
    A->>A: verificar firma, número invitado, código vigente, intentos menos de 5
    alt todo calza
        A->>A: membresía activa, número acreditado, invalida número anterior
        A->>WA: Hola nombre, soy Alertín de obra. Tu rol es cargo
        WA-->>P: saludo
    else número distinto, vencido o agotado
        A->>WA: código no válido, pide uno nuevo a tu administrador
        WA-->>P: rechazo
    end
```

---

## 8. Modelo de datos

Base: tablas de REFERENCIA-HACK «Modelo de datos», actualizadas con las clases C0-C5, el alcance
`empresa → obra → frente → cuadrilla → persona` y los cargos del organigrama ([`PERMISOS.md`](PERMISOS.md)).

```mermaid
erDiagram
    EMPRESAS ||--o{ OBRAS : construye
    EMPRESAS ||--o{ MEMBRESIAS : emplea
    OBRAS ||--o{ FRENTES : tiene
    FRENTES ||--o{ CUADRILLAS : tiene
    PERSONAS ||--o{ MEMBRESIAS : tiene
    OBRAS ||--o{ MEMBRESIAS : agrupa
    CARGOS ||--o{ MEMBRESIAS : define
    MEMBRESIAS ||--o{ MEMBRESIA_ALCANCES : limita
    MEMBRESIAS ||--o{ INVITACIONES : recibe
    MEMBRESIAS ||--o{ ACREDITACIONES : acredita
    MEMBRESIAS ||--o{ TARJETAS : porta
    OBRAS ||--o{ DISPOSITIVOS : usa
    TARJETAS ||--o{ TURNOS : abre
    DISPOSITIVOS ||--o{ TURNOS : aloja
    OBRAS ||--o{ CONECTORES_OBRA : conecta
    POLITICAS_PERMISOS ||--o{ CONSULTAS : decide
    MEMBRESIAS ||--o{ CONSULTAS : pregunta
    OBRAS ||--o{ PROPUESTAS : recibe
    MEMBRESIAS ||--o{ PROPUESTAS : crea
    OBRAS ||--o{ CONOCIMIENTO : guarda
    OBRAS ||--o{ TAREAS_DIA : planifica
    CUADRILLAS ||--o{ TAREAS_DIA : ejecuta
    CUADRILLAS ||--o{ TRATOS : cobra
    OBRAS ||--o{ ALERTAS_SEGURIDAD : emite
    TURNOS ||--o{ USOS_INDEBIDOS : detecta

    EMPRESAS {
        uuid id PK
        string nombre
        string tipo "constructora mandante ito proyectista subcontrato"
    }
    OBRAS {
        uuid id PK
        uuid empresa_id FK "constructora"
        string nombre
        string estado "activa pasada"
        bool pausada
        string tipo_contrato "suma_alzada"
    }
    FRENTES {
        uuid id PK
        uuid obra_id FK
        string nombre "piso 8 norte"
    }
    CUADRILLAS {
        uuid id PK
        uuid frente_id FK
        string especialidad "fierro moldaje hormigon tabiqueria"
    }
    PERSONAS {
        uuid id PK
        string nombre
        string correo "opcional"
        string telefono "opcional"
    }
    CARGOS {
        string codigo PK "MAN ITO PRY GP AO OT JT PR CAL ADM BOD CAP MAE SUB"
        string nivel "N1 a N5"
        string nombre_visible "alias por empresa"
    }
    MEMBRESIAS {
        uuid id PK
        uuid persona_id FK
        uuid obra_id FK
        uuid empresa_id FK "empresa de la persona"
        string cargo FK
        string estado "invitada activa revocada"
    }
    MEMBRESIA_ALCANCES {
        uuid membresia_id FK
        string nivel "frente cuadrilla"
        uuid ref_id "frente o cuadrilla"
    }
    INVITACIONES {
        uuid id PK
        uuid membresia_id FK
        string token_hash
        timestamp vence_en
        timestamp usada_en
    }
    ACREDITACIONES {
        uuid membresia_id FK
        string telefono
        string codigo_hash
        timestamp vence_en "10 min"
        int intentos "tope 5"
        timestamp acreditado_en
    }
    TARJETAS {
        string uid_nfc PK
        uuid membresia_id FK
        string tecnologia "mifare_classic en demo"
        string estado "activa revocada perdida"
    }
    DISPOSITIVOS {
        uuid id PK
        uuid obra_id FK
        string tipo "modulo_cintura"
        string nivel_autonomia "observa sugiere actua_con_aprobacion nunca"
        string estado
    }
    TURNOS {
        uuid id PK
        string tarjeta_uid FK
        uuid membresia_id FK
        uuid dispositivo_id FK
        timestamp abierto_en
        timestamp vence_en "30 min sin uso o fin de jornada"
    }
    CONECTORES_OBRA {
        uuid obra_id FK
        string conector
        string credencial_cifrada "por obra, nunca global"
        uuid aprobado_por FK
        timestamp aprobado_en
        string modo "solo_lectura"
    }
    POLITICAS_PERMISOS {
        string version PK "v1-2026-12-16"
        json matriz "cargo por tipo por alcance"
        timestamp vigente_desde
    }
    CONSULTAS {
        uuid id PK
        uuid obra_id FK
        uuid membresia_id FK
        string canal "radio whatsapp app"
        string pregunta
        string respuesta
        string tipo_dato
        string clase "C0 a C5"
        string fuente "lamina y revision, RDI, GUID IFC"
        string decision "respondida denegada solo_whatsapp sin_fuente"
        string version_politica FK
        int latencia_ms
        decimal costo_usd
        timestamp creado_en
    }
    PROPUESTAS {
        uuid id PK
        uuid obra_id FK
        uuid creada_por FK
        string tipo "avance compra conocimiento alerta especialista permiso_conector"
        string texto
        string fuente
        string aprueba_cargo
        string estado "propuesto confirmado rechazado corregir"
        uuid decidido_por FK
        timestamp decidido_en
    }
    CONOCIMIENTO {
        uuid id PK
        uuid obra_id FK
        uuid autor_membresia_id FK
        string especialidad
        string texto_aprobado "el audio se borra"
        string estado "pendiente aprobado rechazado"
        uuid aprobado_por FK
    }
    TAREAS_DIA {
        uuid id PK
        uuid obra_id FK
        uuid cuadrilla_id FK
        uuid persona_id "opcional"
        date fecha
        string texto "incluye el dato del plano que haga falta"
        string riesgos_epp
    }
    TRATOS {
        uuid id PK
        uuid cuadrilla_id FK
        decimal valor "C4 con alcance cuadrilla"
        decimal avance_pct
    }
    ALERTAS_SEGURIDAD {
        uuid id PK
        uuid obra_id FK
        uuid frente_id "nulo si es de toda la obra"
        string texto
        string estado "abierta confirmada descartada"
    }
    USOS_INDEBIDOS {
        uuid id PK
        uuid turno_id FK
        string tipo "doble_modulo fuera_turno tarjeta_bloqueada intentos"
        timestamp creado_en
    }
```

Reglas del modelo:
- **Aislamiento:** toda tabla con `obra_id` se filtra por la membresía activa de la sesión (RLS o equivalente). La obra
  la fija el servidor (turno o sesión), nunca el mensaje ni el modelo. Se siembra una **obra B** y se demuestra una
  denegación cruzada (REFERENCIA-HACK «Aislamiento»).
- **El cargo es por obra:** Luis es capataz en A y bodeguero en B (`obras-ficticias/personas.json`, M-B03).
- **Bitácora ≠ checkpointer:** el estado de los grafos se puede limpiar; `consultas` y `propuestas` solo se agregan
  (ORQUESTACION-LANGGRAPH §6).
- **Datos personales mínimos:** quién usó qué módulo y cuándo es dato personal; lo ven ADM y PR
  (ORGANIGRAMA §6.5, «Datos personales»).
- Los datos de los conectores (planos, avance, costos) **no** se copian a esta base: se leen en vivo y se etiquetan con
  tipo, clase y alcance en la pasarela. Lo que sí vive aquí: tareas del día, tratos y alertas de la demo (simulados).

---

## 9. Identificación en terreno

Decisión para el 18-dic: **camino A**, tarjeta física MIFARE con el RC522 del profe (ORGANIGRAMA §6.5, 17-dic).

| Camino | Estado | Por qué |
|---|---|---|
| **A. Tarjeta física + RC522** | **Demo** | Es el hardware que hay |
| B. Teléfono lee sticker NTAG del módulo | Después | No hay stickers (17-dic) |
| C. App Android con HCE + PN532 | Prioridad después del hack | En obra se usa más Android; el RC522 no habla con teléfonos |

**Quién resuelve el UID:** ORGANIGRAMA §6.5 dice que la tabla UID → perfil «puede vivir en el ESP32». La regla del consejo
y de REFERENCIA-HACK es que el servidor fija cargo y obra y los **revalida al entregar**. Propuesta de arquitectura: el
ESP32 manda el UID y el servidor decide; el ESP32 guarda a lo más una copia para el tono «Hola, capataz». Así revocar
corta en el momento. Ver [`../contexto/DECISIONES.md`](../contexto/DECISIONES.md) (choques).

---

## 10. Contrato del módulo con el gateway (propuesta para el evento)

| Mensaje | Campos | Nota |
|---|---|---|
| `tarjeta` | `modulo_id`, `uid`, `ts`, `bateria` | Abre o cambia turno |
| `audio_inicio` | `modulo_id`, `boton` (`consulta` o `reporte`), `ts` | Solo con botón apretado |
| `audio_trozo` | PCM 16 kHz, 16 bit, mono | Formato a confirmar en el evento; la propuesta del 7-dic decía Opus |
| `audio_fin` | `modulo_id`, `ts` | Dispara el acuse |
| `respuesta_audio` | audio + `tono` (`escucho`, `pienso`, `en_cola`, `negado`) | Un tono por estado, no solo LED |

Fuentes: [`PROPUESTA-ORQUESTACION.md`](orquestacion/PROPUESTA-ORQUESTACION.md) §3 «Entrada de voz»; DECISIONES-CONSEJO §c «Voz y tonos».
Pines y cableado: [`hardware/MATERIALES-Y-PINES.md`](../../hardware/MATERIALES-Y-PINES.md)
(CONSULTA GPIO 32, REPORTE GPIO 4, RC522 por SPI, INMP441 y PCM5102 por I2S).

---

## 11. Defensa contra inyección

- Todo lo que viene de afuera (software de obra, lo que enseñó un maestro, un mensaje, otro agente) entra al modelo
  envuelto como dato: `<datos_herramienta>` escapado; la pregunta de radio en `<transcripcion confianza="…">`
  (REFERENCIA-HACK checklist).
- El modelo responde **solo** por la herramienta `responder` (`decision`, `voz`, `whatsapp`, `fuentes`, `adjuntos`,
  `hallazgo_inyeccion`), que la pasarela revisa antes de hablar
  ([`docs/arquitectura/agente/CONECTOR-BIM.tools.json`](agente/CONECTOR-BIM.tools.json)).
- Canario en el prompt (`{{canario}}`) para detectar fuga (`software/agente/conocimiento/prompts/alertin-radio-v0.md`).
- Las variables del prompt las arma la pasarela, nunca el mensaje.

---

## 12. Lo que se diseña y no se construye primero

| Pieza | Cuándo | Fuente |
|---|---|---|
| Alertín como servidor MCP de solo lectura para otros agentes, A2A Agent Card | Solo si el hilo está verde el sábado 14:00 | DECISIONES-CONSEJO §f |
| Cámara (CAPTURA) y lentes | Fuera del camino crítico; el hardware del 15-dic no trae cámara | AL-16-DIC; [`docs/estrategia/previo/GUION-DEMO.md`](../estrategia/previo/GUION-DEMO.md) §2 |
| Portal: Obra en vivo, Conectores y dispositivos | Si sobra | REFERENCIA-HACK «Pantallas» |
| Cola offline en microSD | Después | CONTEXTO-EQUIPO «Preguntas abiertas» |
