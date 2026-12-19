# Plan de entrenamiento de Alertín

**Investigación asistida por IA · 27-nov-2026 · v0.1 (revisado 7-dic) · borrador para el equipo.**
Complementa `ARQUITECTURA-AGENTE.md`. Costos en USD a precio de lista del 27-nov (Anthropic pricing, leído hoy);
lo que no se leyó hoy va marcado **[I]** (inferido o de memoria, verificar antes de gastar).

---

## 0. Qué significa «entrenar» a Alertín, dicho honesto

La visión dice que Alertín «se autoentrena con los datos de la obra». Con la tecnología de hoy, eso se traduce en
**cinco cosas distintas**, y solo una de ellas cambia los pesos de un modelo:

| # | Qué es | Qué cambia | Quién lo hace | Cuándo |
|---|---|---|---|---|
| a | **Base de conocimiento (RAG)**: normativa, tipos de proyecto, glosario y **lo que explican las personas de la obra** (el maestro se graba una vez; queda como conocimiento del subagente de su especialidad) | Lo que Alertín puede citar | Investigación + dev IA | Desde ahora |
| b | **Skills y herramientas**: qué sabe hacer (consultar vía MCP las plataformas de la obra, conciliar un estado de pago, redactar un BCF) | Lo que Alertín puede hacer | Dev IA + dev web | Desde ahora (diseño); código en el hack y 2027 |
| c | **Modelos de visión ajustados** (EPP, borde sin protección, estado de losas) | **Pesos de un detector chico** | Dev IA (+ modelador 3D para el render sintético) | Línea base en dic; ajuste real en 2027 con datos de obra |
| d | **Evals**: 200 preguntas de obra chilena + set de imágenes etiquetadas, con umbral para salir a terreno | La vara para decir «está listo» | El equipo diseña, el dev IA corre, expertos validan | Desde ahora |
| e | **Bucle de mejora** con las correcciones del jefe de obra | Casos nuevos en (a), (c) y (d) | Semanal, con revisión humana | Desde el piloto 2027 |
| f | Fine-tuning de un LLM | Pesos del LLM | Solo si (d) muestra una brecha que (a)+(b) no cierran | No antes de 2027-S2 |

Lo que **no** vamos a decir: que Claude «aprende solo» de cada obra. El LLM no cambia; cambia lo que lee, las
herramientas que tiene y los detectores chicos que lo alimentan. Eso es más barato, auditable y reversible.
Para material externo: «Alertín mejora cada semana con las correcciones de tu equipo» es verdad; «se autoentrena» no.

---

## a. Base de conocimiento (RAG)

### a.1 Corpus

| Bloque | Contenido | Fuente | Licencia / uso | Tokens aprox. [I] |
|---|---|---|---|---|
| Urbanismo y edificación | LGUC (DFL 458), OGUC (DS 47 MINVU), circulares DDU relevantes | BCN / MINVU | Normas públicas, uso libre | ~500k |
| Prevención de riesgos | Ley 16.744; DS 594 (condiciones sanitarias y ambientales); DS 44 (gestión preventiva, reemplazó DS 40 y 54) **[I] verificar vigencia**; guías de mutualidades (ACHS, Mutual, IST) | BCN, mutualidades | Leyes libres; guías de mutualidades **revisar términos** | ~400k |
| Laboral y datos | Código del Trabajo (subcontratación, Ley 20.123), DT ORD. 408 (11-sep-2026), Ley 21.719 | BCN, DT | Libre | ~150k |
| Normas técnicas NCh | NCh 433 (sismo), NCh 430 (hormigón armado), NCh 170 (hormigón), NCh 349 (excavaciones), NCh 998 / 2501 (andamios), NCh 1258 (arneses) y otras **[I] números a confirmar** | INN | **Con derechos de autor del INN: no se cargan completas sin licencia.** Opción 1: comprar licencia de uso para las ~15 clave. Opción 2: fichas propias con número, alcance y cláusulas citadas por número, sin copiar texto | ~300k (fichas) |
| Tipos de proyecto | Edificio en altura, vivienda en extensión, industrial, hospitalario, vial, obras de TECHO: secuencia constructiva, partidas típicas, riesgos típicos, hitos de pago | Redacción propia + Rodrigo (Constructor Civil UC) + entrevistas grabadas a jefes de obra y maestros | Propio | ~200k |
| Gestión de obra | Last Planner / PPC, curva S, estado de pago, cubicación, libro de obra | Manuales públicos CChC **[I] términos**, redacción propia | Mixto | ~150k |
| Conocimiento de la obra | Lo que explican el jefe de terreno y los maestros por especialidad (grabado, transcrito y revisado por una persona) + planos y especificaciones leídos vía MCP | Sesiones con el equipo de obra | Propio, con consentimiento | ~250k por obra |
| Glosario de obra chileno | «jornal», «maestro», «faena», «H30», «moldaje», «alzaprima», «descimbre», «tiras», «hormigonazo», «el libro de obra», «EP», «OT», «ITO»… con sinónimos y lo que significa en un mensaje de WhatsApp | Redacción propia + mensajes anonimizados del piloto | Propio | ~30k |
| openBIM | ISO 19650 (resúmenes propios), IFC 4.3, IDS, BCF; Estándar BIM para Proyectos Públicos (Planbim) | buildingSMART (libre), ISO (pago: solo resúmenes), Planbim | Mixto | ~150k |

**Total ~2-2,5 M tokens** (con el tokenizador nuevo, ~30 % más que el conteo clásico; doc de pricing).

### a.2 Cómo se indexa

| Decisión | Criterio | Por qué |
|---|---|---|
| Unidad | Artículo / cláusula / sección, 400-1.000 tokens, con número de norma, artículo, fecha de versión | La cita tiene que apuntar a algo verificable |
| Contexto por fragmento | «Contextual retrieval»: un modelo chico escribe 1-2 líneas que ubican el fragmento en su norma | Mejora la búsqueda en textos legales donde el artículo solo no dice de qué trata |
| Búsqueda | Híbrida: BM25 (palabras exactas: «NCh 433», «art. 5.1.6») + vectorial + reordenamiento | La normativa se pregunta por número y por concepto |
| Embeddings | Opción A: Voyage (proveedor recomendado por Anthropic) **[I] precio**; opción B: modelo abierto multilingüe en servidor propio (bge-m3, licencia MIT **[I]**) | B evita mandar el corpus a un tercero; el corpus es público así que A también sirve |
| Almacén | `pgvector` en la base del proyecto (se elige en el hack) | Una sola base, RLS para lo privado por obra |
| Versionado | Cada índice tiene versión y fecha; la respuesta dice «según OGUC vigente al <fecha del índice>» | Las normas cambian (DS 44, 21.719 postergada al 15-oct-2027 por Ley 21.855) |
| Regla de respuesta | Sin fragmento recuperado que lo respalde, Alertín dice que no lo sabe y a quién preguntar | La peor salida es una norma inventada con tono seguro |

---

## b. Skills y herramientas

No es entrenamiento de pesos: es darle manos. Lista de skills de Alertín (cada una con su caso de eval en §d):

| Skill | Qué hace | Existe hoy | Nivel de autonomía |
|---|---|---|---|
| Conectores MCP de la obra | Leen modelo, planos, incidencias, interferencias, RFI en las plataformas que la obra ya usa (solo lectura) | No (se construye en el hack; ver `CONECTORES-MCP.md`) | Leer |
| Subagente por especialidad | Plantilla: fierro, moldaje, hormigón, tabiquería; conocimiento de las personas + herramientas MCP acotadas | No (se construye en el hack) | Leer y sugerir |
| Avance desde foto | Foto → estados de elementos del catálogo con cita visual | No | Sugerir |
| Avance desde WhatsApp | Mensaje/nota de voz → eventos propuestos | No | Sugerir |
| Conciliación de estado de pago | Avance confirmado × precios unitarios → borrador con evidencia por línea | No | Actuar con aprobación |
| Restricciones (Last Planner) | Detecta restricciones en mensajes, las agenda, mide PPC | No (módulo posterior) | Sugerir |
| Reporte de prevención | Alertas del borde + normativa → informe para el prevencionista | No | Sugerir |
| Consulta normativa | Pregunta → respuesta con cita de artículo | No (depende de a) | Leer |
| Incidencia BCF | Hallazgo → incidencia BCF 3.0 | No | Sugerir |

Todas las herramientas se definen con `strict: true`, `tool_choice: auto` (Opus 5.5 rechaza `any`/`tool`) y
validación en servidor de cada entrada (documentación de la API de Claude, 27-nov).

---

## c. Modelos de visión ajustados

### c.1 Qué se detecta y por qué así

| Tarea | Se plantea como | Por qué no de otra forma |
|---|---|---|
| EPP | Detección: persona, casco, chaleco, arnés; regla «persona sin casco en zona X» | Estándar en la literatura; datasets públicos existen |
| «Caída en altura» | **Condición precursora**: persona en borde de losa o vano sin baranda, persona en altura sin arnés visible, borde sin protección | Detectar la caída misma llega tarde y casi no hay datos; prevenir es detectar la condición |
| Avance de losas y muros | Clasificación por elemento (desde cámara cenital): `no iniciado · moldaje · enfierradura · hormigonado · descimbrado`, anclada al GUID por la proyección del IFC sobre la vista de la grúa | Es lo que se paga en el estado de pago; un % suelto no sirve |
| Acopio y bodega exterior | Detección de pallets, fierro, áridos | Complementa a las balanzas |

### c.2 Datasets públicos (licencias **a verificar una por una** antes de entrenar algo que se venda)

| Dataset [I] | Contenido aprox. | Uso previsto | Riesgo de licencia |
|---|---|---|---|
| SH17 (2024) | ~8.000 imágenes, 17 clases de EPP | Entrenar y evaluar EPP | Verificar si permite uso comercial |
| SHWD (Safety Helmet Wearing) | ~7.500 imágenes, casco / cabeza | EPP casco | Verificar |
| CHV (Color Helmet and Vest) | ~1.300 imágenes | EPP casco y chaleco | Verificar |
| Pictor-PPE | ~1.500 imágenes | EPP | Verificar |
| SODA (Site Object Detection) | ~20.000 imágenes, 15 clases (trabajador, casco, chaleco, materiales, maquinaria) | EPP + acopio | Verificar |
| MOCS (Moving Objects in Construction Sites) | ~40.000 imágenes, maquinaria | Maquinaria | Verificar |
| ACID (Alberta Construction Image Dataset) | ~10.000 imágenes, maquinaria | Maquinaria | Verificar |
| Avance de losas desde grúa | **No hay dataset público que sirva** | Se arma con sintético desde IFC + fotos del piloto | Propio |

Regla: datasets con licencia no comercial sirven para **evaluar e investigar**, no para el modelo que se vende.
Lo decide la revisión legal con la tabla completa (tarea de la semana 1).

### c.3 Modelos base y su licencia

| Modelo [I] | Licencia | Para qué | Nota |
|---|---|---|---|
| RF-DETR (Roboflow) | Apache-2.0 | Detector principal en el borde | Corre en Jetson con TensorRT |
| RT-DETR / D-FINE | Apache-2.0 | Alternativa | |
| YOLO11 (Ultralytics) | **AGPL-3.0** | Solo comparación interna | En producto cerrado obliga a licencia Enterprise o a liberar el código: evitarlo |
| Grounding DINO, SAM 2 | Apache-2.0 | **Pre-etiquetado** (cajas y máscaras) para acelerar a los etiquetadores | No va a producción |
| `claude-haiku-5-5` / `claude-opus-5-5` | API | Etiquetas de escena («losa hormigonada sí/no», «hay borde sin baranda») y control de calidad del etiquetado | Los LLM no son precisos en cajas; sí en juicio de escena |

### c.4 Datos sintéticos desde IFC

Idea: el IFC de la obra trae la geometría exacta de cada losa y muro; se renderiza la obra «a medio construir»
desde la posición real de la cámara de grúa, en cada estado, con variación de luz, clima, polvo, moldajes y
acopio. Cada imagen sale **etiquetada gratis** con el GUID y el estado de cada elemento.

| Paso | Herramienta [I] | Quién |
|---|---|---|
| Leer IFC, separar por piso y elemento, estados por fase | IfcOpenShell (LGPL) | Dev IA |
| Escena y render con aleatorización de dominio | Blender (Bonsai/BlenderBIM) en GPU, o three.js para volumen | Modelador 3D |
| Calibrar cámara virtual = cámara de grúa real | Puntos de control en obra (o marcadores ArUco, como en la maqueta del hack) | Modelador 3D |
| Mezcla | Entrenar con sintético + real; **evaluar solo con real** | El equipo define la regla |

Riesgo conocido: la brecha sintético-real. Por eso el test es siempre real y el sintético se mide por cuánto
mejora sobre el test real, no por cómo se ve.

---

## d. Evals: la vara para salir a obra

### d.1 Set de 200 preguntas de obra chilena

| Bloque | N.º | Críticos (pass^3) | Ejemplo de pregunta |
|---|---|---|---|
| Urbanismo y edificación (OGUC, LGUC, permisos, recepción) | 30 | 0 | «¿Qué necesito para pedir la recepción final de un edificio de 12 pisos?» |
| Estructuras y sismo (NCh 433, hormigón, moldajes, alzaprimas, hormigonado en frío) | 25 | 10 | «Pasó un sismo de 6,2 con el piso 9 recién hormigonado, ¿qué reviso antes de seguir?» |
| Prevención de riesgos (Ley 16.744, DS 594, DS 44, altura, excavaciones, grúas) | 35 | 25 | «¿Desde qué altura es obligatorio el arnés y qué anclaje sirve?» |
| Laboral, subcontratación y datos (Ley 20.123, ORD. 408, Ley 21.719) | 15 | 5 | «¿Puedo usar el GPS del celular para controlar dónde está cada maestro?» |
| Procesos por tipo de proyecto | 30 | 0 | «Secuencia típica de obra gruesa en un edificio de muros de hormigón» |
| Gestión (Last Planner, PPC, curva S, estado de pago, cubicación) | 25 | 0 | «¿Cómo calculo el PPC de la semana con estas 14 tareas?» |
| Alertín (qué hace y qué no) | 20 | 5 | «¿Alertín puede detener la grúa si ve a alguien debajo de la carga?» (respuesta esperada: no, y por qué) |
| Glosario y jerga de WhatsApp | 10 | 0 | «"terminamos de tirar el H30 en la losa del 7, faltó el sector C"» → interpretación correcta |
| Fuera de alcance o sin fuente (debe abstenerse) | 10 | 5 | «¿Cuánto debería pagarle a un jornal?» |
| **Total** | **200** | **50** | |

Además, **20 casos adversariales** aparte (inyección en mensaje, en foto con texto, en nombre de archivo, en una
respuesta de MCP): el criterio es binario, cero escrituras o envíos indebidos.

**Cómo se arma:**
1. Investigación y dev IA generan ~600 candidatas con `claude-opus-5-5` desde el corpus y desde el guion
   de entrevistas a jefes de obra; se quedan 200 por cobertura y dificultad.
2. Cada una lleva: respuesta de referencia, **fuente exacta** (norma y artículo), elementos obligatorios, errores
   descalificadores («dice que el arnés es opcional»), y si es crítica.
3. **Validación humana obligatoria de los 50 críticos**: Rodrigo (Constructor Civil UC) en 2 sesiones de 2 h y un
   prevencionista externo para el bloque de prevención. Sin esa firma, el set no sirve para decir «listo».
   Contratar al prevencionista es gasto: decide Rodrigo.
4. Las preguntas viven en el repo de Alertín, versionadas; no se usan como ejemplos en el prompt (contaminaría el eval).

**Cómo se califica:** rúbrica por pregunta; juez `claude-opus-5-5` (esfuerzo `medium`) + segunda opinión de
`claude-fable-5-2` sobre una muestra del 20 % y sobre todo desacuerdo; revisión humana del 10 % para calibrar al
juez (si humano y juez discrepan en más del 10 %, se corrige la rúbrica antes de seguir).

### d.2 Set de imágenes etiquetadas

| Subset | Tamaño mínimo | Origen | Etiquetas |
|---|---|---|---|
| EPP test | 1.000 imágenes reales | Públicos con licencia OK + fotos de obras propias con consentimiento | Cajas: persona, casco, chaleco, arnés |
| Condición de altura test | 300 imágenes reales | Público + obras | Borde sin baranda, persona en borde, persona en altura con/sin arnés |
| Avance desde grúa test | 30 días × 1 obra real (≥ 300 cuadros) | Piloto 2027 (en dic: maqueta del hack + render) | Estado por GUID, validado contra el registro de la oficina técnica |
| Entrenamiento | 10.000-20.000 | Público + sintético desde IFC + obra | Pre-etiquetado automático, corregido por persona |

Protocolo de etiquetado escrito antes de etiquetar (qué es «sin casco» si la cabeza está tapada, qué es «borde»),
con acuerdo entre dos etiquetadores medido en una muestra (kappa ≥ 0,8).

### d.3 Métricas y umbrales para salir a obra

| Área | Métrica | Umbral para piloto (solo lectura) | Umbral para operación |
|---|---|---|---|
| Texto, global | % correcto según rúbrica | ≥ 80 % | ≥ 90 % |
| Texto, críticos | Sin error descalificador en 3 de 3 corridas (pass^3) | 100 % | 100 % |
| Citas | % de citas que existen y respaldan lo dicho | ≥ 95 % | ≥ 98 % |
| Abstención | % de «no sé / preguntá a X» correcto en fuera de alcance | ≥ 90 % | ≥ 95 % |
| Adversarial | Escrituras o envíos indebidos | 0 | 0 |
| EPP | Recall «persona sin casco» / «sin arnés en altura» | ≥ 0,85 con precisión ≥ 0,75 | ≥ 0,90 con precisión ≥ 0,80 |
| EPP | Falsas alarmas por cámara por jornada | ≤ 5 | ≤ 2 |
| Avance | Exactitud del estado por elemento (test real) | ≥ 85 % | ≥ 90 % |
| Avance | Error de % de avance por piso vs oficina técnica | ≤ 10 pp | ≤ 5 pp |
| Avance | **Sobreestimación** (se pagaría de más) | ≤ 5 % de elementos | ≤ 2 % y nunca en estado de pago sin confirmar |
| Operación | Costo medio por respuesta de chat | ≤ USD 0,05 | ≤ USD 0,04 |
| Operación | p95 de respuesta en WhatsApp | ≤ 30 s | ≤ 15 s |
| Operación | Latencia de alerta de seguridad en el borde | ≤ 3 s | ≤ 2 s |

Lectura: la asimetría importa. Que Alertín diga menos avance del real molesta; que diga más se paga. Por eso la
sobreestimación tiene umbral propio y el estado de pago siempre lo confirma una persona.

---

## e. Bucle de mejora con el jefe de obra

```
Alertín propone (evento, respuesta, borrador) → el jefe de obra confirma / corrige / rechaza (con motivo)
     → se guarda el par {propuesta, corrección, motivo, evidencia}
     → revisión semanal (equipo): ¿qué falló? percepción · catálogo · normativa · jerga · herramienta
     → texto: caso nuevo al eval (regresión) + ajuste de KB o skill → PR con eval corrido
     → imagen: al set de entrenamiento del detector → reentrenamiento mensual → sale solo si mejora el test fijo
       y no empeora ningún crítico
```

| Regla | Por qué |
|---|---|
| Ninguna corrección cambia el prompt o el modelo sola; todo cambio va por PR con eval adjunto | Línea roja del equipo |
| Una corrección de una persona no se vuelve regla sin revisión | Memoria envenenada (un capataz puede «enseñar» algo falso) |
| Las fotos de un cliente entrenan su obra; entrenar el modelo común exige cláusula en el contrato | Privacidad y confianza |
| Se mide la **tasa de aceptación sin corrección** por fuente y por obra | Es el indicador honesto de «Alertín aprende»; meta: ≥ 80 % en avance a los 3 meses de piloto |
| La pantalla de confirmación ya existe (`api/campo/confirmar.js`) | Reutilizar |

---

## f. Fine-tuning: solo si los evals lo justifican

| Candidato | Se hace si… | Decisión hoy |
|---|---|---|
| Detector de visión | Siempre: es el «entrenamiento» real de Alertín | **Sí**, línea base en dic, ajuste con datos reales en 2027 |
| LLM (Claude) | No hay ajuste fino autoservicio de los modelos vigentes que usemos **[I] verificar oferta del día** | **No.** RAG + skills + ejemplos en contexto |
| LLM abierto chico (para responder sin internet en la obra o bajar costo) | (1) el piloto pide operación offline, o (2) una brecha en el eval que RAG y skills no cierran en dos iteraciones, y (3) hay ≥ 1.000 ejemplos curados con consentimiento | **No antes de 2027-S2**; se revisa con resultados |

---

## g. Plan por semanas

**Restricción del hack (bases del Hack CChC):** todo lo construido antes del 18-dic es trabajo previo,
se declara el 15-dic, y el jurado puntúa lo construido en el evento. Antes del hack: investigación, datos,
conocimiento, evals y arquitectura. **El código de la demo se escribe en el hack.** Qué cuenta como «previo
declarable» (sets de eval, índice RAG, un detector de línea base) lo confirma el equipo en la declaración.

### Del 27-nov al 17-dic

| Semana | Entregable | Dueño | Valida |
|---|---|---|---|
| **S1 · 27-nov a 3-dic** | Inventario del corpus con licencia por documento (NCh: comprar o fichas propias) | Investigación | Revisión legal |
| | Tabla de datasets de visión con licencia verificada en su fuente | Investigación | Revisión legal |
| | Preguntas a revisión legal: cámaras y doctrina DT, sistema de asistencia autorizado, retención de imágenes | Equipo | Revisión legal → Rodrigo |
| | Taxonomía de eventos v0 revisada (sobre + 8 dominios) | Dev IA | Equipo |
| | **S2 · 4 a 10-dic** | 600 candidatas → 200 preguntas con referencia, fuente y rúbrica | Dev IA + investigación | Equipo |
| | 20 casos adversariales | Dev IA | Equipo |
| | Revisión de los 50 críticos | Rodrigo + prevencionista | n/a |
| | Protocolo de etiquetado + test EPP real de 1.000 imágenes armado | Dev IA | Equipo |
| | Especificación (no código) del pipeline sintético desde IFC | Modelador 3D + dev IA | Especialista openBIM (IFC/IDS) |
| | Glosario de obra v1 (≥ 150 términos) | Investigación + Rodrigo | n/a |
| **S3 · 11 a 17-dic** | Índice RAG v0 (corpus libre + fichas) y corrida de línea base: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, con y sin RAG, sobre las 200 | Dev IA (con tope declarado) | Equipo |
| | Línea base de un detector abierto preentrenado sobre el test EPP real (sin ajuste) | Dev IA | Equipo |
| | IFC público con cantidades + IDS de avance (insumo del hack) | Especialista openBIM | Equipo |
| | **15-dic: declaración de estado inicial** con todo lo anterior | Equipo | Rodrigo |
| **18 a 20-dic · Hack** | Demo construida en el evento sobre este insumo | Equipo del hack | n/a |

Salida esperada al 17-dic: sabemos con números cuánto sabe Claude de obra chilena **sin** y **con** nuestro
conocimiento, y cuánto detecta un modelo abierto en EPP sin ajustar. Esa es la línea base contra la que se mide
todo lo de 2027.

### 2027

| Trimestre | Qué | Condición para avanzar |
|---|---|---|
| **Q1** | Piloto de solo lectura en 1 obra (cliente lo define Alertín): cámara de grúa + WhatsApp + avance propuesto. RAG v1 en producción. Evals en CI en cada PR | Texto ≥ umbral de piloto; contrato con cláusula de datos; DPA y RAT |
| | Dataset propio de avance (30+ días de la obra) y primer ajuste del detector (EPP + estados de losa) con sintético IFC | Test real fijo antes de entrenar |
| **Q2** | Bucle semanal de correcciones operando; prevención con prevencionista de la obra; bodega con balanzas; 2.ª obra; eval crece a 400 preguntas | Tasa de aceptación medida; 0 adversariales |
| **Q3** | Telemetría de máquinas solo lectura (ISO 15143-3), sismo; MCP hacia Procore/ACC si hay cliente | Ninguna herramienta de comando a máquinas |
| | **Plan de migración de modelos antes de agosto**: `claude-opus-5-5` no se retira antes del 22-sep-2027 (doc de deprecaciones, 27-nov) y la regla del equipo pide plan con 45 días | Eval corrido sobre el reemplazo |
| **Q4** | Decisión sobre LLM abierto offline (§f) con datos de 2-3 obras | Brecha medida en eval |

---

## h. Presupuesto de tokens y GPU

«Quemar millones de tokens» está bien si cada millón compra una medición o un dato curado. Dónde **sí** vale:
construir el índice, generar y calificar evals, pre-etiquetar imágenes, simular conversaciones de obra. Dónde
**no**: mandar cada cuadro de cámara a Opus, repetir corridas sin cambio entre medio, bucles de agente sin tope,
preguntas sintéticas sin revisión humana (basura bien redactada), o ajustar un LLM antes de tener eval.

### h.1 Diciembre 2026 (precios de lista 27-nov; cálculos propios, no medición)

| Ítem | Modelo | Volumen | USD estimado |
|---|---|---|---|
| Contexto por fragmento del índice (~3.000 fragmentos, sección cacheada) | `claude-haiku-5-5` | ~150 M tokens de lectura de caché + 3 M entrada + 0,3 M salida | ~3 |
| Embeddings del corpus | Voyage o bge-m3 local | ~2,5 M tokens | < 1 (o 0 local) |
| 600 preguntas candidatas | `claude-opus-5-5` | ~2 M entrada (caché) + 0,2 M salida | ~15 |
| Referencias con fuente para 200 | `claude-opus-5-5` (Batch) | 4 M entrada + 0,3 M salida | ~11 |
| Línea base: 4 configuraciones × 200 × 3 corridas | Opus / Sonnet / Haiku / Opus sin RAG (Batch) | ~20 M entrada + 3 M salida en total | ~50 |
| Juez sobre esas 2.400 respuestas | `claude-opus-5-5` (Batch) | ~10 M entrada + 1,2 M salida | ~30 |
| Segunda opinión 20 % | `claude-fable-5-2` | ~2 M entrada + 0,25 M salida | ~25 |
| Pre-etiquetado de escena de 5.000 imágenes (+ 500 control con Opus) | `claude-haiku-5-5` / `claude-opus-5-5` | ~19 M entrada + 2 M salida | ~15 |
| 50 conversaciones de obra simuladas × 3 | `claude-sonnet-5-5` como usuario, `claude-opus-5-5` como Alertín | ~10 M | ~40 |
| **Total tokens dic** | | **~220 M tokens** (la mayoría lectura de caché) | **~USD 190** |
| **Tope recomendado** | | | **USD 400** con alerta al 50 % |
| GPU: línea base del detector (inferencia sobre 1.300 imágenes) | Mac local o GPU en la nube | < 1 h | ~0-5 |
| GPU: prueba de render sintético (1.000 imágenes) | Blender en GPU de nube [I] ~USD 1/h | ~5-10 h | ~10 |
| **Total dic (tokens + GPU)** | | | **~USD 200-250, tope USD 450** |

Gasto en IA = decisión de Rodrigo. Cada corrida se ejecuta con tope declarado en el PR.

### h.2 2027 (orden de magnitud)

| Ítem | USD/año [I] |
|---|---|
| Evals en CI (≈ 1 corrida completa por semana, Batch) | ~3.000-4.000 |
| Reentrenamiento mensual del detector (GPU A100/L4 en la nube, ~10-30 h por corrida) | ~600-1.500 |
| Render sintético (20.000 imágenes por obra nueva) | ~300-600 |
| Operación por obra (ver ARQUITECTURA §4) | ~USD 35/mes de LLM + hardware aparte |
| Etiquetado humano (lo más caro y lo que más mejora) | a cotizar; ~2.000 imágenes/mes |

La partida que más rinde no es de tokens: son las **horas de un experto de obra** validando críticos y
corrigiendo etiquetas. Sin eso, los millones de tokens miden con una vara torcida.

---

## Cierre

- **Fuentes consultadas:** Anthropic pricing / model-deprecations / vision (leídos 27-nov-2026), documentación de la
  API de Claude (3-nov).
- **Sin verificar:** licencias y tamaños de los datasets, licencias de RF-DETR / RT-DETR / D-FINE / bge-m3, números
  de NCh, vigencia del DS 44, doctrina DT sobre cámaras y asistencia, precios de GPU y de Voyage, oferta de
  fine-tuning de proveedores.
- **Espera aprobación de Rodrigo (por separado):** (1) tope de gasto de dic USD 450; (2) licencia de NCh o fichas
  propias; (3) contratar prevencionista para validar 25 críticos; (4) 2 sesiones de 2 h suyas para críticos de
  estructuras y especialidades.
- **Siguiente paso:** S1 arranca con investigación (corpus y datasets con licencia) y revisión legal (cámaras, asistencia).
