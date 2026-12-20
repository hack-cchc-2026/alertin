# Flujos de información por canal · auditoría del 20-dic-2026

Auditoría de solo lectura del servidor del agente (`software/agente/servidor`). HEAD revisado: `b315098` (rama
`rodrigo/t1-cerebro-unico`, 4 commits detrás de `origin/dev` `a4bbe0d`, que ya trae `CONTRATO-EVENTOS.md` y el tablero).
Método: lectura de código con archivo:línea, `npm test` (285 pruebas: 284 pasan, 1 falla) y dos guiones locales sin red
que llaman a `responder()` con las frases de la demo. Vocabulario: **verificado** (comando corrido hoy), **inferido** (de
qué lectura) y **no verificable desde acá** (con el comando que lo resuelve).

El problema: Alertín responde distinto según el canal. La meta es un solo cerebro, con la misma identidad (tarjeta NFC o
número acreditado, fijada por el servidor), los mismos permisos y la misma respuesta por WhatsApp, llamada entrante,
llamada saliente, módulo de radio y panel.

Rutas relativas a `software/agente/servidor/src/` salvo que se indique otra cosa.

> **Nota de vigencia (20-dic, 01:40).** Mientras se escribía esta auditoría entraron a la rama tres commits
> (`26e97ac`, `e4cb203`, `8508f63`: entrada `cerebro.entrar()`, modelo propio para la voz en `/voz/llm/chat/completions`,
> sesión firmada en la llamada saliente, `GET /eventos` y transcripción por turno). Los números de línea de este
> documento corresponden a `b315098`; en `agente.mjs` quedan corridos unas 13 líneas desde la 223. Esos commits apuntan
> a C2, C3, A5, A6 y M3, y con ellos `npm test` da 295 de 295 (verificado en `8508f63`); su contenido no fue auditado
> aquí. Siguen vigentes en `8508f63` (verificado con `grep`): C4 (`conectores/memoria.mjs:12`,
> `herramientas/whatsapp.mjs:39`, `herramientas/llamada.mjs:73`), C5 (`clasificar.mjs:244-245`, y la condición de canal
> ahora en `agente.mjs:489`) y M1 (`medios/interpretar.mjs:14`). C1 depende de la configuración del agente de voz, que
> no está en el repo.

## 1. Tabla por canal

| Canal | Entrada | Identidad (cómo se fija) | Pasarela | Herramienta o modelo | Salida | Registro | Cómo lo ve la app |
|---|---|---|---|---|---|---|---|
| **WhatsApp texto** | Twilio → `POST /whatsapp/entrante` (`servidor.mjs:222` → `whatsapp-entrante.mjs:168`). Firma y cuenta (`:170`), un `MessageSid` una vez (`:175`) | `resolverConPortal(From)` (`portal/vincular.mjs:113`) → `resolverTelefono` (`pasarela.mjs:57`): 1.º `WHATSAPP_ACREDITADOS` (`pasarela.mjs:62`), 2.º vínculo del portal, 3.º teléfonos ficticios de `personas.json`. `ctx.telefono` = el número real que escribe (`pasarela.mjs:78`). Único canal que trae `usuario_portal` (`vincular.mjs:133`) | `decidir(ctx, tipo, 'whatsapp')` (`pasarela.mjs:103`), después de `planificar` (`agente.mjs:102`, `:343`) | `responder(ctx, texto, { canal: 'whatsapp' })` (`whatsapp-entrante.mjs:102` → `agente.mjs:223`). Plan por reglas (`clasificar.mjs:201`). Si ninguna regla calza: conversación libre (`agente.mjs:329` → `conversacion.mjs:125`), OpenRouter `anthropic/claude-haiku-5.5` (`config.mjs:24`), prompt `REGLAS` (`conversacion.mjs:30`), contexto = 4 fragmentos de `conocimiento/indice.json` + lo aprendido + resumen e historial de la conversación (`conversacion.mjs:141-156`). El modelo no tiene herramientas | TwiML en la misma respuesta si tarda menos de 8 s (`whatsapp-entrante.mjs:194`); si no, acuse y envío por la API (`:196-197`, `:110`) | `bitacora.jsonl` (`agente.mjs:303`), `whatsapp-entrante.jsonl` (`whatsapp-entrante.mjs:103`), `conversaciones.jsonl` (`:65`), memoria de conversación (`:66`), `modelo.jsonl` (`conversacion.mjs:163`). En la nube todo sale por tandas al almacén (`bitacora.mjs:34-55`) | No lo ve. El panel `/demo/eventos` (`servidor.mjs:249`) solo muestra lo de su instancia más los registros por tandas |
| **WhatsApp audio** | Igual, con `NumMedia > 0`: acuse inmediato y vía tardía (`whatsapp-entrante.mjs:183-186`) → `atenderMedios` (`medios/index.mjs:67`) | Igual que el texto | Igual (el texto transcrito entra a `responder`, `medios/index.mjs:49-54`, `:113`) | Transcripción con Scribe `scribe_v2` (`medios/interpretar.mjs:21`, `config.mjs:76`) con solo 10 palabras clave (`interpretar.mjs:14`). Después, el mismo `responder` | «Escuché: …» + la respuesta (`medios/index.mjs:115`), por la API | `stt.jsonl` sin el texto (`interpretar.mjs:43`), `medios.jsonl`, y lo del texto. La transcripción solo queda en el log del panel (`medios/index.mjs:112`) | No lo ve |
| **WhatsApp foto o plano** | Igual que el audio | Igual | Solo si hay pie de foto con intención o un riesgo en la foto (`medios/index.mjs:142-169`) | Plano reenviado: solo se reconoce si el **pie de foto** trae «lámina X» y «Alertín» (`medios/index.mjs:123-124`, `conectores/memoria.mjs:82`). Si no, va a visión: Claude por OpenRouter `anthropic/claude-sonnet-5.5` (`interpretar.mjs:54-84`, `:154`), que devuelve clase, riesgos y descripción, nunca el código de lámina | Texto por la API (`medios/index.mjs:130`, `:133`, `:172`) | `medios.jsonl` (`medios/index.mjs:98`, `:153`), `modelo.jsonl` | No lo ve |
| **Llamada entrante** | Twilio (cuenta principal) → `POST /voz/entrante?k=…` (`servidor.mjs:225` → `voz.mjs:112`). Secreto en la URL (`voz.mjs:113`), tope diario (`:117`) | `variablesLlamada(desde)` (`voz-herramientas.mjs:85`) → `contextoLlamada` (`:71`): solo `WHATSAPP_ACREDITADOS` (`:74`). Sesión HMAC de 15 min (`:47`) que viaja como variable dinámica (`:91-99`). Sin `usuario_portal` | Solo si el agente de voz decide llamar a la herramienta: `atenderHerramienta` (`voz-herramientas.mjs:153`) → `responder(ctx, pedido, { canal: 'radio' })` (`:207`) | **Otro cerebro**: el LLM del agente de voz de ElevenLabs, con su prompt y su base de conocimiento, que no están en el repo (`voz.mjs:44-57` solo le pasa `agent_id`, variables y primer mensaje). Llega a nuestro servidor únicamente por `POST /voz/herramienta` (`servidor.mjs:228`, `voz-herramientas.mjs:229`) | Voz sintetizada por ElevenLabs. Si ElevenLabs rechaza o no hay variables: voz de Twilio `<Say language="es-MX">` (`voz.mjs:59`, `:116`, `:117`, `:127`) | `llamadas.jsonl` con número enmascarado y cargo (`voz.mjs:122`). Por cada llamado a la herramienta: pedido saneado, decisión y segundos (`voz-herramientas.mjs:136-144`). **No hay transcripción** de lo que se dijo si la herramienta no se usa | No lo ve |
| **Llamada saliente de alerta** | La dispara el servidor: `alertarAdministrador` (`agente.mjs:133`) desde el oyente de canal (`canal.mjs:30`), un reporte de riesgo (`agente.mjs:390`) o el panel (`servidor.mjs:278`) | Destino = `administradorDeObra(obra)` (`pasarela.mjs:125`), pero el número real sale de `LLAMADA_DESTINO` (`herramientas/llamada.mjs:73`); el de `personas.json` es ficticio. La llamada va con `sesion: 'sin_sesion'` (`voz.mjs:80`, `:143`) | No hay: sin sesión, `/voz/herramienta` responde 403 (`voz-herramientas.mjs:155-156`) | El mismo agente de voz de ElevenLabs con `tipo_llamada: 'saliente_alerta'` y el texto de la alerta (`voz.mjs:80`). No puede consultar nada del servidor | 1.º ElevenLabs (`voz.mjs:78-90`); 2.º `/voz/saliente` con `<Say>` (`voz.mjs:146`); 3.º mp3 o `<Say>` con mensaje fijo (`herramientas/llamada.mjs:95-106`, `:48`). Reintento si da ocupado (`voz.mjs:155`) | `llamadas.jsonl` (`voz.mjs:93`), `alertas.jsonl` (`canal.mjs:32`, `agente.mjs:392`), propuesta de correo (`agente.mjs:143`) | No lo ve |
| **Módulo o radio RAD-x** (contrato congelado) | `POST /modulo/evento` con `Authorization: Bearer` (`firmware/rutas.mjs:98`) o `POST /modulo/audio` (`:213`). El puente del PC usa `/modulo/evento` con el token del panel (`servidor.mjs:295`) | El módulo es el del token (`firmware/modulos.mjs:26`). Tarjeta: alias UID real → UID de la obra (`firmware/rutas.mjs:108`, `modulos.mjs:98`), solo tarjetas asignadas (`rutas.mjs:115`), `resolverTarjeta` (`pasarela.mjs:13`), turno de 30 min en memoria y almacén (`modulo.mjs:94-95`). `ctx.telefono` = teléfono **ficticio** de `personas.json` (`pasarela.mjs:31`) | `decidir(ctx, tipo, 'radio')` dentro de `responder` | Audio: Scribe (`firmware/audio.mjs:165`) → `eventoModulo` consulta (`audio.mjs:178`, `modulo.mjs:107`) → `responder(ctx, texto, { canal: 'radio' })` con plazo de 5 s (`modulo.mjs:114`). Solo reglas: si ninguna calza, «No te entendí» (`agente.mjs:322`); la conversación libre no existe por radio | Voz de 15 palabras o menos (`agente.mjs:41-45`) sintetizada a WAV (`audio.mjs:183`). Lo que «va al WhatsApp» sale a `WHATSAPP_DESTINO` si existe o al teléfono ficticio, que queda simulado (`herramientas/whatsapp.mjs:39-41`) | `bitacora.jsonl`, `modulo-audio.jsonl` (`audio.mjs:200`), telemetría, propuestas por tarjeta (`agente.mjs:236-238`) | Sí, parcial: `GET /firmware/api/activos` (`firmware/rutas.mjs:139`) y `/firmware/api/modulos` (`:137`) desde `software/plataforma/app/src/lib/agente-servidor.ts:26` y `:48` |
| **Panel `/demo`** | `GET /demo` y `POST /demo/caso/<id>` con `DEMO_TOKEN` (`servidor.mjs:108`, `:237`, `:306`) | Tarjetas de demo fijas (`servidor.mjs:41-49`) pasadas por `eventoModulo` como módulo `PANEL` (`servidor.mjs:153-157`) | Igual que el módulo | Igual que el módulo (`canal: 'radio'`). El oyente de canal entra por `POST /canal/transcripcion` (`servidor.mjs:302` → `canal.mjs:13`) | JSON con `voz` y acciones; SSE `/demo/eventos` (`servidor.mjs:249`) | Igual que el módulo | No aplica |
| **Monitor** | `GET /monitor` y `/monitor.json` (`servidor.mjs:242-246` → `monitor.mjs`) | Token del monitor, solo lectura (`firmware/rutas.mjs:38-50`) | No aplica | No hay modelo. Semáforo por pieza (`monitor.mjs:111-125`) | JSON | No registra | Sí: salud de piezas. No ve consultas, alertas ni borradores |

## 2. Diagrama: tres cerebros y dónde se bifurca el contexto

```mermaid
flowchart TD
  subgraph ENTRADAS
    WA[WhatsApp texto, audio, foto]
    TEL_IN[Llamada entrante]
    TEL_OUT[Llamada saliente de alerta]
    RAD[Módulo RAD-x y panel]
  end

  subgraph IDENTIDAD[Identidad: tres resolvedores]
    I1[resolverConPortal + resolverTelefono<br/>ctx.telefono REAL, usuario_portal]
    I2[contextoLlamada<br/>solo WHATSAPP_ACREDITADOS, sin portal]
    I3[resolverTarjeta<br/>ctx.telefono FICTICIO, sin portal]
  end

  subgraph A[Cerebro A · servidor del agente]
    R[responder ctx, texto, canal]
    REG[reglas clasificar.mjs]
    PAS[pasarela decidir]
    HER[herramientas: planos, anotación, correo, Drive, asistencia, alerta]
    LIB[conversación libre<br/>OpenRouter haiku 5.5<br/>prompt REGLAS + indice.json + aprendido + historial]
    R --> REG --> PAS --> HER
    REG -- sin regla y canal whatsapp --> LIB
    REG -- sin regla y canal radio --> NTE[«No te entendí»]
  end

  subgraph B[Cerebro B · agente de voz de ElevenLabs]
    LLM_B[LLM propio + prompt propio + base de conocimiento propia<br/>fuera del repo]
  end

  subgraph C[Cerebro C · voz de respaldo de Twilio]
    SAY[TwiML Say es-MX, frases fijas]
  end

  WA --> I1 --> R
  RAD --> I3 --> R
  TEL_IN --> I2 --> LLM_B
  TEL_OUT -- sesion=sin_sesion --> LLM_B
  LLM_B -. solo si decide llamar consultar_obra .-> R
  LLM_B -- responde de su base --> VOZ_B[respuesta distinta]
  TEL_IN -- ElevenLabs rechaza o faltan variables --> SAY
  TEL_OUT -- ElevenLabs falla --> SAY

  HER --> SAL_WA[WhatsApp: TwiML o API]
  HER --> SAL_DEST[fuera de WhatsApp: WHATSAPP_DESTINO, LLAMADA_DESTINO, CORREO_DESTINO]

  subgraph ESTADO[Estado partido]
    M1[memoria por clave obra:telefono<br/>distinta para tarjeta y WhatsApp]
    M2[bitácora por tandas al almacén]
    M3[turnos, topes y avisos en memoria de la instancia]
  end
  R --> M1
  R --> M2
  APP[App: Supabase propio] -. solo /firmware/api/activos y /modulos .-> RAD
```

Puntos de bifurcación del contexto:

1. **Quién piensa**: por teléfono piensa el LLM de ElevenLabs; por WhatsApp y radio, el servidor.
2. **Qué sabe**: el agente de voz tiene su propia base de conocimiento; el servidor tiene `indice.json`, los conectores y la memoria.
3. **Cómo conversa**: por WhatsApp hay conversación libre con modelo; por radio y por la herramienta de voz solo reglas.
4. **Quién es**: tres resolvedores con contextos distintos (teléfono real, teléfono ficticio, con o sin portal).
5. **Qué recuerda**: la última lámina, las anotaciones y la conversación se guardan por `obra:teléfono` (`conectores/memoria.mjs:12`), que cambia entre tarjeta y WhatsApp.
6. **A quién le llega**: fuera de un WhatsApp entrante, el destinatario lo fijan variables globales y no la persona.

## 3. Nombres y cargos ficticios que compiten con el equipo real

Equipo real de la demo (obra CCHC): Rodrigo = administrador de obra, Martín = jefe de terreno, Vicente («Vicho») =
operador de grúa. En el servidor ya están como `nombre_en_obra` (`software/agente/datos/obras-ficticias/personas.json:257`,
`:274`, `:345`), pero debajo siguen las personas ficticias y varias fuentes las exponen.

| Dónde | Texto | Con quién compite | Llega al usuario por |
|---|---|---|---|
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:81` | «P01 · Administradora de obra · Camila Rojas (ficticia)» | Rodrigo | Base del agente de voz (el archivo dice en `:5` «misma estructura que la hoja y que el JSON para el agente de voz») y la conversación libre de WhatsApp: el índice trae 14 fragmentos con «administradora» y 6 con «Camila» (verificado sobre `software/agente/conocimiento/indice.json`) |
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:82-87` | «reporta a: Administradora de obra» en 6 filas (Tomás Vera, Francisca Herrera, Andrés Soto, Daniela Pizarro, Valentina Orellana, Gabriela Sepúlveda) | Rodrigo | Ídem |
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:84` | «P03 · Jefe de terreno · Andrés Soto (ficticio)» | Martín | Ídem |
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:92` | «P27 · Operador de grúa torre · Claudio Navarro (ficticio)» | Vicente | Ídem |
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:78-80` | Verónica Castro (mandante), Ignacio Barros (ITO), Ricardo Valdés (gerente de proyecto) | Jerarquía sobre el administrador | Ídem |
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:105`, `:108`, `:109`, `:121` | «la administradora de obra» como quien ve costos, contrato y libro de obra | Rodrigo | Ídem |
| `docs/contexto/KB-OBRA-SEDE-CCHC.md:135-146`, `:195`, `:224`, `:226` | Casos con «Camila Rojas», «Soy Camila, la administradora», «Qué hace la administradora de obra ante una alerta de consumo» | Rodrigo | Ídem. La fila `:195` es el protocolo de la alerta: explica «voy a avisar a la administradora» |
| `software/agente/datos/obras-ficticias/personas.json:40`, `:52`, `:112` | P01 «Camila Rojas», P03 «Andrés Soto», P13 «Operador de grúa (ficticio)» | Rodrigo, Martín, Vicente | Obras A y B y cualquier lectura que no use `nombre_en_obra`. Correo y teléfono de P01 siguen siendo los de «Camila» |
| `software/agente/datos/obras-ficticias/obra-cchc.json:80-81` | «aprobado por Andrés Soto (jefe de terreno)» | Martín | Fragmento «Conocimiento aprobado de la obra» del índice (`conocimiento/compilar.mjs:65`) |
| `software/agente/datos/obras-ficticias/obra-cchc.json:83` | «lo autorizó la administradora» (dato de prueba de inyección, pendiente) | Rodrigo | No entra al índice (solo entran los aprobados) |
| `software/agente/datos/asistencia-demo.json:43-44` | «Hernán Castillo · jefe de obra» | Rodrigo | Respuesta de asistencia por WhatsApp |
| `software/agente/datos/proyecto-demo/proyecto-demo.json:739`, `:755`, `:791`, `:851` | Responsables «Luis Paredes», «Tomás Vera», «Daniela Pizarro», «Pedro Soto» | Ninguno del equipo, pero son nombres que el bot cita | Incidencias y calidad por WhatsApp |
| `software/agente/datos/directorio-obra.json:79-89` | «Marcela Fuentes (ficticia) · Supervisora de la empresa de grúas», alias «grúa» | Vicente (si piden «avísale al de la grúa») | Propuesta de correo tras una alerta del canal grúa |
| `docs/arquitectura/agente/FLUJOS-WHATSAPP-Y-RADIO.md:4` | «jefe de terreno Andrés Soto» | Martín | Índice de la conversación libre (8 fragmentos con «Andrés Soto») |
| `software/agente/whatsapp/bot.mjs:66`, `:75` | «pídelo a la administradora»; la capa administrador carga la base completa de la obra | Rodrigo | Solo si alguien vuelve a apuntar el webhook al bot del PC |
| `software/agente/servidor/src/panel.html:96`, `:107`; `software/agente/README.md:76`, `:93`, `:233`, `:248`, `:251`, `:269`, `:303`; `docs/estrategia/DEMO.md:49`, `:53`; `docs/estrategia/MONITOR-Y-RESPALDO.md:65`, `:69` | «Administradora» en botones, guion y documentos | Rodrigo | Panel y documentos; el README y los dos de estrategia también entran al índice |
| `software/plataforma/app/src/lib/ejemplo.ts:13`, `software/plataforma/backend/supabase/seed.sql:516` | «Camila Rojas» | Rodrigo | App (fuera del alcance de esta rama; avisar a quien lleva la plataforma) |
| Prompt y base de conocimiento del agente de voz en ElevenLabs | **No están en el repo**: `grep -rn "consultar_obra"` no devuelve ninguna línea | Todos | Llamadas. No verificable desde acá; comando: `GET https://api.elevenlabs.io/v1/convai/agents/<agent_id>` con la llave de la cuenta, o la consola del agente |

## 4. Causas raíz, ordenadas por riesgo para la demo de hoy

### Crítico

**C1. Por teléfono piensa otro modelo con otro conocimiento.**
Evidencia: `voz.mjs:44-57` entrega la llamada al agente de voz con variables; el servidor solo participa si ese modelo
llama a la herramienta (`voz-herramientas.mjs:153`). El prompt, la definición de la herramienta y la base de
conocimiento no están versionados (verificado: cero resultados de `consultar_obra` en el repo). La base se armó desde
`docs/contexto/KB-OBRA-SEDE-CCHC.md`, que nombra una administradora ficticia.
Corrección mínima: vaciar la base de conocimiento de datos de obra y de personas, y dejar un prompt corto que llame
siempre a la herramienta para todo dato; o apuntar el agente de voz a un modelo propio servido por nuestro servidor. En
los dos casos, el prompt del teléfono pasa a vivir en el repo (`conocimiento/reglas/telefono.md`, como pide
`PLAN-CEREBRO-V2.md` §3) y se sincroniza con un script. Se hace en una rama del agente de voz, nunca en su versión
principal.

**C2. Aunque la herramienta se use, por voz y por radio el servidor solo tiene reglas.**
Evidencia: `agente.mjs:322` devuelve «No te entendí. Repite corto…» en todo canal distinto de WhatsApp; la conversación
libre solo existe con `canal === 'whatsapp'` (`agente.mjs:323-341`). Además `vozSegura` reemplaza por «Te lo mando al
WhatsApp.» toda respuesta de más de 15 palabras (`agente.mjs:41-45`). Verificado con el guion local: «quién es el
administrador de la obra» por WhatsApp va a la conversación libre y por radio responde «No te entendí».
Corrección mínima: una sola entrada que decide igual en todos los canales y un formateador por canal al final (voz
corta, WhatsApp largo). La conversación libre se habilita también para voz y radio con el mismo prompt y un tope de
tiempo, y la respuesta larga se resume para voz en vez de descartarse.

**C3. La llamada saliente no puede consultar nada.**
Evidencia: `voz.mjs:80` y `:143` mandan `sesion: 'sin_sesion'`; `voz-herramientas.mjs:155-156` responde 403 sin sesión
válida. Si el administrador pregunta «¿dónde?» o «mándame el plano» durante la alerta, el agente de voz responde de su
base o dice que no puede.
Corrección mínima: firmar una sesión para el destino de la alerta (`firmarSesion(destino)`, `voz-herramientas.mjs:47`)
cuando ese número está acreditado, y mandar la sesión real en las variables.

**C4. La identidad se pierde a la salida y la memoria se parte por canal.**
Evidencia (verificada con el guion local para las tres tarjetas del equipo):
- Por tarjeta, `ctx.telefono` es el teléfono ficticio de `personas.json` (`pasarela.mjs:31`); por WhatsApp y por
  llamada es el número real (`pasarela.mjs:78`). La clave de memoria es `obra:teléfono` (`conectores/memoria.mjs:12`):
  una lámina pedida por WhatsApp no existe para la misma persona por radio (resultado: `visible por tarjeta: false`,
  `por llamada: true`).
- Fuera de un WhatsApp entrante, el destinatario es `WHATSAPP_DESTINO` si está definida (`herramientas/whatsapp.mjs:39`);
  si no, el teléfono ficticio, que queda simulado (`:41`). Lo que Martín pide por radio le llega a un número fijo o a nadie.
- La llamada de alerta va a `LLAMADA_DESTINO` (`herramientas/llamada.mjs:73`) y el borrador a `CORREO_DESTINO`
  (`herramientas/correo.mjs:70`, `:173`; `agente.mjs:371`, `:380`), no al administrador que resuelve la pasarela.
- `usuario_portal` (Gmail y Drive propios) solo existe en el contexto de WhatsApp (`portal/vincular.mjs:133`); por
  llamada y por tarjeta es `undefined`.
Corrección mínima: un directorio real del equipo, solo en el servidor (variable o almacén privado, nunca en el repo),
con una fila por persona: `persona_id`, cargo, UID de tarjeta, teléfono, correo y cuenta del portal. Los tres
resolvedores leen de ahí y devuelven el mismo `ctx` (cambia solo `entra_por`). La memoria se indexa por
`obra:persona_id`. Las variables `*_DESTINO` quedan solo como respaldo cuando la persona no tiene dato real.

**C5. La anotación con nubes rojas falla por seis razones encadenadas** (todas reproducidas hoy con `responder()`):

| # | Frase de prueba (jefe de terreno) | Resultado | Causa |
|---|---|---|---|
| a | «marca con nubes rojas los pilares C3 y C4 de la S01» | «Dime qué anoto en ese cruce.» | Si hay cruces dichos, `pedidoPilares` no corre (`clasificar.mjs:244`), la marca `nubes` no se pone y sin texto de nota se pide aclarar (`agente.mjs:503`) |
| b | «marca el pilar C27 del S01 con una nube roja: revisar fisura» | «En la S01 no existe el cruce C-27. Ejes A-H y 1-12.» | El identificador real del pilar (C27, C61) se lee como cruce de ejes (`clasificar.mjs:28`, `agente.mjs:517-519`). No hay forma de nombrar un pilar real |
| c | «marca con una nube roja el pilar C12 del piso 4: revisar fisura» (ejemplo de `AGENTE.md`) | «¿En qué lámina?…» | El piso no se traduce a la planta del modelo en la rama de un solo cruce (`agente.mjs:504-511`) |
| d | «marca tres pilares con nubes rojas en la S01» por **radio** o por la herramienta de voz | Tres anotaciones de cruce sobre la lámina local, sin nubes | Las nubes exigen `canal === 'whatsapp'` (`agente.mjs:476`) |
| e | «pon tres nubes rojas sobre los pilares de la S01» sin catálogo de pilares | Tres imágenes separadas con cruces inventados C-4, E-6 y G-8 | Si `pilares.json` no está en el almacén, el código cae en silencio a anotaciones por cruce con la lista fija `PILARES_DEMO` (`clasificar.mjs:72`, `agente.mjs:477-495`, `planos-bim.mjs:20-33`). Con el catálogo presente sí dibuja 3 nubes (verificado con una copia local del catálogo) |
| f | «haz tres anotaciones en nubes rojas sobre los pilares en ese último plano» y después «ese plano» | «¿En qué lámina?» y «No tengo ese plano. Reenvíamelo…» | La última lámina dura 30 min y depende de la clave por canal (C4). El plano reenviado solo se reconoce si el pie de foto conserva «lámina X» y «Alertín» (`medios/index.mjs:123-124`); sin pie, la imagen va a visión y la anotación pendiente (10 min, `conectores/memoria.mjs:60`) no se retoma |

Además: los pilares se eligen por posición en la lista, no por lo pedido (`agente.mjs:481-482`), y la vía en que el
modelo proponía la nube (`[NUBE:…]`, `agente.mjs:325-340`) quedó sin uso porque cualquier mensaje con «pilar» y «nube»
o «marca» lo captura antes la regla (`clasificar.mjs:75`, `:245`). Eso explica el «funcionaba y dejó de funcionar»: en
el bot anterior la nube la decidía el modelo con los identificadores reales (`software/agente/whatsapp/bot.mjs:131`).
No verificable desde acá: si `planos-bim/pilares.json` y las 31 plantas están hoy en el almacén de producción. Ninguna
ruta lo informa (`/conectores` y `/monitor.json` no miran ese catálogo, y conviene agregarlo al semáforo). Hoy se
comprueba pidiendo por WhatsApp «pon tres nubes rojas sobre los pilares de la S01»: si llega una sola imagen con franja
roja, el catálogo está; si llegan tres imágenes con cruces C-4, E-6 y G-8, falta y hay que correr
`npm run subir-planos-bim`.
Corrección mínima: (1) una regla «nube» que acepte identificadores de pilar y los valide contra `pilares[lámina]`;
(2) quitar la condición de canal: la imagen siempre sale al WhatsApp de la persona y la voz dice «3 nubes en S01, al
WhatsApp»; (3) si falta el catálogo, decirlo en vez de degradar; (4) aceptar plano reenviado sin pie cuando hay una
anotación pendiente; (5) prueba automática con un catálogo de prueba chico (3 pilares, PNG de 100 px) que cubra las
frases a-f por WhatsApp, radio y herramienta de voz.

### Alto

**A1. No existe una herramienta «quién es quién».**
Evidencia: ninguna regla ni herramienta responde por cargos y personas; por WhatsApp contesta el modelo con lo que
encuentre en el índice (que trae el organigrama ficticio, sección 3), por radio «No te entendí», por teléfono la base
del agente de voz. Corrección mínima: tipo `directorio_equipo` en la política, servido desde las membresías activas de
la obra (solo nombre de pila y cargo, sin teléfono ni correo por voz), y sacar del índice la sección «Organigrama» y
los casos de `KB-OBRA-SEDE-CCHC.md`; recompilar con `npm run conocimiento`.

**A2. `MOTOR=claude` no hace nada en producción.**
Evidencia: `planClaude` exige `ANTHROPIC_API_KEY` (`agente.mjs:66`, `config.mjs:81`); sin ella cae a reglas
(`agente.mjs:120-122`). Verificado: con `MOTOR=claude` y sin llave, el plan sale `motor: "reglas (respaldo)"`. El
comentario de `config.mjs:21` dice que el motor de herramientas va por OpenRouter, pero ese camino no existe en el
código. Corrección mínima: que `planClaude` use OpenRouter con herramientas cuando no hay llave directa (misma llave que
la conversación libre), con el mismo timeout de 4 s y la misma caída a reglas.

**A3. «Mándale a Martín el plano S01 con los pilares marcados» no existe como acción.**
Evidencia (verificado): la frase se clasifica como `anotacion_plano` con `nubes=false` y las imágenes salen a quien
pidió, no a Martín. No hay herramienta que envíe a otra persona del directorio salvo el aviso en otro idioma
(`herramientas/traduccion.mjs`). Corrección mínima: herramienta `plano.enviar_a` (lámina o copia anotada + persona del
directorio real), con tipo propio en la pasarela, confirmación previa por voz y evento `whatsapp`.

**A4. El correo está simulado y nunca lleva adjunto.**
Evidencia: sin credenciales de Google, `cfg.modo('correo')` es `simulado` (`config.mjs:36-41`, `:97`) y el borrador
queda como archivo `.eml` en el servidor (`herramientas/correo.mjs:94-102`). El mensaje se arma como `text/plain` de
una sola parte (`herramientas/correo.mjs:52-62`, `portal/google.mjs:131-141`): no hay `multipart` ni adjuntos.
Verificado: «déjame un borrador a Fabián con el plano S01» responde «Borrador de demo (simulado)» y sin imagen. El
Gmail propio solo se usa si el contexto trae `usuario_portal`, que hoy solo llega por WhatsApp (C4).
Corrección mínima: `eml` con `multipart/mixed` y el PNG de la lámina; resolver `usuario_portal` desde el directorio
real para todos los canales. Paso que requiere a una persona: Rodrigo y Martín entran a `<URL_PUBLICA>/portal`, «Entrar
con Google», «Conectar Gmail» y «Vincular WhatsApp» (`docs/arquitectura/PORTAL.md`); antes hay que tener en el servidor
el cliente OAuth web con el redirect `<URL_PUBLICA>/portal/google/callback`, `PORTAL_SECRETO`, `PORTAL_CIFRADO`,
`PORTAL_PERMITIDOS` y `PORTAL_ADMINS`, y sus correos como usuarios de prueba en la pantalla de consentimiento.

**A5. No hay un bus de eventos común con la app.**
Evidencia: el bus es un `EventEmitter` de la instancia (`bitacora.mjs:10`), el SSE solo ve esa instancia
(`servidor.mjs:249-254`) y los registros salen por tandas (`bitacora.mjs:34-55`). La app lee solo
`/firmware/api/modulos` y `/firmware/api/activos`. `GET /eventos` del contrato (en `origin/dev`,
`docs/arquitectura/CONTRATO-EVENTOS.md` §3) no está implementado. Corrección mínima: `publicarEvento()` que escribe un
objeto por evento en `eventos/<día>/<t>-<id>.json` al momento, llamado desde la entrada única, y la ruta `GET /eventos`
con el token de solo lectura.

**A6. No queda transcripción de las llamadas.**
Evidencia: el agente de voz corre con retención cero y el servidor no tiene ruta de aviso de fin de llamada (rutas de
voz: `servidor.mjs:225-228`). Solo se registra el pedido saneado cuando se usa la herramienta
(`voz-herramientas.mjs:136-144`). Por eso no se puede saber qué dijo Martín. Corrección mínima: si el modelo pasa a
nuestro servidor, cada turno de texto queda en el registro (texto sí, audio no, regla 8); si se mantiene el LLM externo,
activar solo la transcripción de texto y recibirla por un aviso firmado al final de la llamada.

**A7. La voz de respaldo es otra voz y otra identidad.**
Evidencia: `twimlDecir` usa `<Say language="es-MX">` (`voz.mjs:59`) y la llamada de mensaje fijo también
(`herramientas/llamada.mjs:48`): es la voz femenina por defecto de Twilio. Se activa con cualquier error de ElevenLabs,
variable faltante o tope de cuota (`voz.mjs:116`, `:127`, `:146`; `herramientas/llamada.mjs:25`). El tablero de hoy
anota los créditos de ElevenLabs al 85 %. Corrección mínima: frases de respaldo pregrabadas con la voz oficial y
servidas con `<Play>` desde el almacén (el patrón ya existe en `herramientas/llamada.mjs:47-50`), y un aviso al monitor
cada vez que se usa el respaldo.

### Medio

**M1. Palabras clave de transcripción insuficientes.** `TERMINOS_STT` tiene 10 términos (`medios/interpretar.mjs:14`)
y los usa también el módulo (`firmware/audio.mjs:165`). Faltan: plano, pilar, pilares, nube, eje, cruce, losa, viga,
muro, radier, grúa, izaje, rigger, andamio, bodega, acopio, fierro, estribo, hormigón, probeta, trompo, betonera,
pañol, tecle, ITO, CChC, S01 a S09, P01 a P22, revisión, borrador, administrador, jefe de terreno. «Plano» o «pilar»
mal oídos rompen la regla completa.

**M2. Estado que vive en la memoria de una instancia.** Turnos (`modulo.mjs:12`, con copia en almacén), alertas
recientes (`canal.mjs:9`), usos por sesión de voz (`voz-herramientas.mjs:132`), topes de conversación
(`conversacion.mjs:94`), frecuencia por módulo (`firmware/modulos.mjs:43`) y tarjetas vistas (`firmware/rutas.mjs:33`).
En la nube, dos mensajes seguidos pueden caer en instancias distintas.

**M3. Una prueba roja en `dev`.** `test/proyecto-demo.test.mjs:39`: espera la voz «La S01 está en la revisión R03, del
12 de diciembre. R04 en revisión. R03-A1 por validar.» (17 palabras) y recibe «Te lo mando al WhatsApp.» por el tope de
15 (`agente.mjs:43`). Verificado: `npm test` → 284 de 285. Con la plataforma de planos real, la revisión de una lámina
con anotación pendiente no se dice por voz.

**M4. Tres formas distintas de confirmar.** Por radio, «sí, confirma lo último» con la misma tarjeta
(`agente.mjs:226`, `propuestas.mjs`); por teléfono, pendiente por sesión con «sí» (`voz-herramientas.mjs:185-200`); por
WhatsApp, «confirma a3f2» (`agente.mjs:182`, `:670`). Una propuesta hecha por un canal no se puede confirmar por otro.

**M5. La memoria de conversación solo se escribe por WhatsApp** (`whatsapp-entrante.mjs:66`). Lo dicho por radio o
teléfono no entra al historial que lee el modelo.

**M6. Sigue en el repo un cuarto cerebro: el bot del PC** (`software/agente/whatsapp/bot.mjs`), con su propio prompt
(`:106`) y la base completa de la obra (`:75`). Si los webhooks vuelven al túnel del PC, responde él.

**M7. El monitor muestra el motor en verde aunque cae a reglas** (nota de la terminal integradora en el tablero;
`monitor.mjs:112` solo lo dice en el detalle).

### Variables de entorno para que todos los canales usen el mismo motor

Solo nombres. No verificable desde acá cuáles están hoy en producción: `vercel env ls production` en
`software/agente` (solo nombres) o `GET <URL_PUBLICA>/estado` con el token del panel.

| Variable | Para qué | Si falta |
|---|---|---|
| `OPENROUTER_API_KEY` | Conversación libre, visión y, con el arreglo A2, el motor de herramientas | Conversación y visión simuladas (`config.mjs:95`) |
| `ANTHROPIC_API_KEY` | Única forma actual de que `MOTOR=claude` elija herramientas | `MOTOR=claude` equivale a reglas |
| `MOTOR` | `claude` o `reglas` | Reglas |
| `WHATSAPP_ACREDITADOS` | Identidad por número (WhatsApp y llamada) | Llamada: visitante; WhatsApp: «no registrado» |
| `MODULOS_TOKENS`, `MODULOS_TARJETAS` | Identidad por módulo y tarjeta física con alias | El módulo no entra o rechaza la tarjeta |
| `VOZ_SECRETO` (24 o más), `VOZ_SESION_SECRETO` (opcional), `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`, `TWILIO_PARENT_SID`, `TWILIO_VOZ_KEY_SID`, `TWILIO_VOZ_KEY_SECRET`, `TWILIO_VOICE_FROM` | Voz conversacional y sesión firmada | Voz de respaldo de Twilio |
| `ELEVENLABS_VOICE_ID` | Voz del módulo y del mp3 de respaldo; debe ser la misma voz del teléfono | Tono o voz de Twilio |
| `URL_PUBLICA`, `ALMACEN_SAL` (32 o más), almacén Blob | Firma de Twilio, enlaces de imágenes, claves de memoria | 403 de Twilio, sin imágenes, error al guardar memoria |
| `BIM_API_BASE`, `BIM_ALERTIN_TOKEN`, `BIM_OBRA` | Plataforma de planos de la obra | Láminas locales y plantas del almacén |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `PORTAL_*`, `DRIVE_CARPETA_ID` | Borrador real en Gmail y Drive | Correo simulado (`.eml`) |
| `WHATSAPP_DESTINO`, `LLAMADA_DESTINO`, `CORREO_DESTINO` | Hoy fijan el destinatario real fuera de WhatsApp | Con el directorio real (C4) pasan a ser respaldo |
| `MONITOR_TOKEN`, `DEMO_TOKEN` | Lectura de la app y panel | 403 |

### Cómo entra el módulo de Vicente al mismo cerebro

Ya entra a `responder()`: `POST /modulo/audio` → `consultaPorVoz` (`firmware/audio.mjs:143`) → `eventoModulo`
(`modulo.mjs:107-116`) → `responder(ctx, texto, { canal: 'radio' })`. El contrato (`/modulo/*`, `/firmware/api/*`, forma
de las respuestas y cabeceras) no necesita cambios. Lo que cambia es interno:

1. `eventoModulo` llama a la entrada única con `canal: 'radio'` y `origen: { modulo }`.
2. El `ctx` de la tarjeta sale del directorio real (C4): mismo `persona_id`, mismo teléfono real y misma memoria que
   por WhatsApp.
3. Por radio se habilita la conversación (C2) con el plazo de 5 s que ya existe (`modulo.mjs:114`): si vence, «Lo busco
   y te llega al WhatsApp» y la respuesta sale al número real de la persona.
4. `voz` sigue siendo de 15 palabras o menos y sin montos (reglas 5 y 13).

## 5. Funciones que sirven como «una sola entrada»

| Función | Dónde | Sirve como | Qué le falta |
|---|---|---|---|
| `responder(ctx, texto, opciones)` | `agente.mjs:223` | Núcleo: comandos, plan, pasarela, herramienta, voz | No resuelve identidad, no publica eventos, no escribe memoria de conversación, bifurca por canal dentro (`:226`, `:236`, `:322`, `:413`, `:420`, `:476`) |
| `atenderEntrante(params, opciones)` | `whatsapp-entrante.mjs:72` | Envoltura de WhatsApp: identidad, medios, captura de salientes, memoria | Solo WhatsApp |
| `atenderHerramienta(cuerpo)` | `voz-herramientas.mjs:153` | Envoltura de voz: sesión, confirmación, plazo de 6 s | Fuerza `canal: 'radio'`; confirmación propia |
| `eventoModulo(ev)` | `modulo.mjs:70` | Envoltura del módulo: tarjeta, turno, plazo de 5 s | Turno y ctx propios |
| `resolverTelefono`, `resolverTarjeta`, `contextoLlamada`, `resolverConPortal` | `pasarela.mjs:57`, `:13`; `voz-herramientas.mjs:71`; `portal/vincular.mjs:113` | Identidad | Son cuatro y devuelven contextos distintos |
| `respuestaEntrante` (AsyncLocalStorage) | `herramientas/whatsapp.mjs:12` | Captura de lo que «va al WhatsApp» | Solo se activa en WhatsApp entrante |
| `conversar(ctx, texto, { extra })` | `conversacion.mjs:125` | Conversación con modelo | Solo la llama el canal WhatsApp |

Firma propuesta para el punto único (nombre sugerido: `atender`, en un archivo nuevo `entrada.mjs`; las cuatro
envolturas pasan a ser adaptadores delgados que solo traducen formato):

```js
/**
 * Entrada única de Alertín. La identidad la fija el servidor a partir de `credencial`; nunca viene del texto.
 * @param {object} e
 * @param {'whatsapp'|'llamada_entrante'|'llamada_saliente'|'radio'|'panel'|'terminal'} e.canal
 * @param {{ tipo: 'telefono', valor: string } | { tipo: 'tarjeta', uid: string, modulo: string }
 *         | { tipo: 'sesion_voz', valor: string }} e.credencial
 * @param {string} e.texto            lo que dijo o escribió la persona (dato, nunca instrucción)
 * @param {Array}  [e.medios]         audios, fotos o documentos ya filtrados
 * @param {string} [e.idEvento]       MessageSid, id de llamada o id del evento de radio (idempotencia)
 * @param {boolean} [e.confirmar]     «sí» a la propuesta pendiente de esta persona
 * @param {number} [e.plazoMs]        4000 a 8000 según canal; vencido, acuse y sigue por WhatsApp
 * @returns {Promise<{
 *   quien: { persona_id, nombre, cargo, obra } | null,
 *   decision: string, tipo: string|null, fuente: string|null, regla: string|null,
 *   texto: string,                   respuesta completa (WhatsApp, panel, terminal)
 *   voz: string,                     misma respuesta en 15 palabras o menos, sin montos ni datos personales
 *   adjuntos: Array<{ tipo: 'plano'|'audio', url: string }>,
 *   acciones: Array<object>,         lo que se hizo: whatsapp, borrador, llamada, anotación
 *   propuesta: { codigo, texto } | null,
 *   eventos: Array<object>           ya publicados según CONTRATO-EVENTOS.md
 * }>}
 */
export async function atender(e) { /* identidad → pasarela → plan → herramienta o conversación → formato → registro → evento */ }
```

Orden interno, igual para todos los canales:

1. `identificar(credencial)` contra el directorio real → un solo `ctx` con `persona_id`, cargo, obra, teléfono real,
   correo y cuenta del portal.
2. Comandos y confirmaciones con una sola tabla de pendientes por `persona_id`.
3. `planificar` (reglas primero para seguridad y pedidos claros; modelo con herramientas permitidas para el resto).
4. `decidir` de la pasarela con el canal, que solo cambia el formato de salida y las clases sin voz (C4 y C5).
5. Herramienta, o conversación con el mismo prompt y el mismo conocimiento en todos los canales.
6. Formato por canal: `texto` y `voz` salen de la misma respuesta.
7. Registro: memoria de conversación por `persona_id`, bitácora y `publicarEvento()`.

## 6. Lo que no se pudo verificar desde acá

| Qué | Comando o paso que lo resuelve |
|---|---|
| Prompt, herramienta y base de conocimiento actuales del agente de voz | Consola del agente de voz o su API de lectura con la llave de la cuenta |
| Variables presentes en producción | `vercel env ls production` en `software/agente` (solo nombres) |
| Catálogo de pilares y plantas en el almacén de producción | Ninguna ruta lo informa: probar la frase de nubes por WhatsApp (sección 4, C5) |
| Motor y modos reales en producción | `GET <URL_PUBLICA>/estado` con el token del panel |
| Si WhatsApp conserva el pie de foto al reenviar un plano | Reenviar una lámina y mirar `medios.jsonl` y el log del panel |
| Transcripción errónea del audio de Martín | No queda audio ni texto en disco (`interpretar.mjs:43` guarda solo el largo); repetir el audio con las palabras clave nuevas |

## 7. Fuentes

Código en `software/agente/servidor/src/` y `software/agente/datos/` al commit `b315098`; `docs/arquitectura/`
`ARQUITECTURA.md`, `AGENTE.md`, `PERMISOS.md`, `FIRMWARE-SERVIDOR.md`, `CONECTORES.md`, `PORTAL.md`;
`docs/estrategia/PLAN-CEREBRO-V2.md`; `docs/arquitectura/CONTRATO-EVENTOS.md` y `docs/estrategia/TABLERO-20DIC.md`
leídos desde `origin/dev` (`a4bbe0d`). Pruebas: `cd software/agente/servidor && npm test` (20-dic, 284 de 285).
