# Estado del arte: cómo se construyen y entrenan hoy los agentes e IA de construcción

27-nov-2026 · Autor: Investigación asistida por IA · Sirve a: equipo Alertín, preparación del Hack CChC 2026 (18 al 20 de diciembre): arquitectura y entrenamiento, y revisión legal (datos de trabajadores en video).

**Convención.** `[V]` = lo leí en la fuente, con URL y fecha. `[V ext]` = leí un extracto de la fuente primaria (buscador o resumen de la página), no el documento completo. `[I]` = inferido, secundario o estimación mía con el método declarado. Las cifras de desempeño de los proveedores van marcadas como **(vendedor)**: son autodeclaradas y nadie las midió de forma independiente. **Nada de este informe es cifra para afuera** (eso sale solo de la lista de cifras verificadas del equipo).

Antes de investigar leí lo que ya teníamos, para buscar solo lo que faltaba: un research previo de mercado BIM (19-oct-2026) y una investigación interna previa (oct-2026). Los datos que vienen de ahí se citan como [R1] y [R2].

---

## 0. Titulares

1. **Ningún actor grande entrena su propio LLM de construcción. Todos usan un modelo fundacional, conectado a los datos del proyecto (RAG) y a herramientas, más una capa de agentes.** Procore no dice qué modelos usa. Sus agentes corren con créditos y cada uno opera con los permisos del usuario (OAuth por usuario) [V, 13]. Autodesk enruta cada tarea a un modelo con su «AI Orchestrator». Su modelo propio («neural CAD») es de geometría y «todavía es una exploración, no está en el producto» [V ext, 9].
2. **Lo que sí se entrena en casa es la visión. Ese es el foso competitivo, y casi siempre lleva un humano en el circuito.** Buildots compara video 360° contra cada elemento del BIM y del programa [V ext, 15]. Doxel entrenó visión 3D con LiDAR [V ext, 17]. Versatile identifica con ML lo que levanta la grúa [V ext, 18]. Togal aprende de las correcciones del usuario [V ext, 21]. El avance de OpenSpace es «AI powered and human verified» [R1; V ext, 16].
3. **Los LLM generales ya aprueban los exámenes de gestión de construcción, pero fallan con planos, tablas y cálculos.** GPT-4o saca 82 % y Claude 3.7 saca 83 % en 689 preguntas de 4 certificaciones de EE.UU. (el umbral de aprobación es 70 %), pero en las preguntas con figura **caen a ~40 %** [V, 25]. AECBench (4.800 preguntas, 2026) muestra que les cuesta leer tablas de normas y calcular [V, 26].
4. **Los VLM describen bien una obra, pero no sirven para ubicar ni contar objetos.** En ConstructionSite 10k (2026), un detector clásico entrenado logra un IoU de alrededor del doble que el VLM promedio para excavadoras, y varias veces más para fierro y para trabajadores con casco blanco. Los autores concluyen que los VLM generativos «no pueden funcionar de forma confiable como modelos de grounding en obra» [V, 28]. **Arquitectura para Alertín:** un detector entrenado cuenta y ubica, y el VLM o LLM interpreta, explica y redacta.
5. **Fine-tuning de un LLM cerrado: casi no hay opción, y se puede evitar.** OpenAI cerró el fine-tuning a usuarios nuevos [V, 35]. En normas de edificación (código canadiense), el fine-tuning y la recuperación se complementan, y el mejor recuperador fue Elasticsearch, o sea búsqueda léxica [V, 31]. Para 2 a 4 personas lo que conviene es **RAG con buen recuperador, herramientas y evals**. Lo que se entrena son detectores chicos.
6. **Los datos sintéticos desde BIM funcionan, con matices.** Las nubes de puntos sintéticas con colores reales rinden ~8,2 % más que las de color uniforme. Una mezcla con más de 70 % sintético suele rendir mejor, y para elementos grandes y planos lo sintético puede reemplazar a lo real [V, 33]. Para fotos 2D, la evidencia apunta a mezclar sintético con real [V ext, 32].
7. **Trampa legal de licencias.** Todo modelo YOLO de Ultralytics que entrenes queda bajo AGPL-3.0, salvo que compres la licencia enterprise (el precio no se publica) [V ext, 37]. El dataset SH17 de EPP es CC BY-NC-SA, que **no permite uso comercial** [V ext, 30]. RF-DETR (tamaños Nano a Large) es Apache 2.0 [V ext, 37].

---

## 1. Productos: qué hacen y cómo funcionan por dentro (lo que es público)

### 1.1 Plataformas: LLM fundacional, datos del proyecto, agentes

| Producto | Qué hace (2025-26) | Cómo funciona por dentro | ¿Modelo propio? | Precisión reportada |
|---|---|---|---|---|
| **Procore** (Helix, Datagrid, Agents) | **Agent Builder** en beta abierta desde Groundbreak 2025: crea agentes desde lenguaje natural (RFI, daily log) [V ext, 10]. **Compró Datagrid** (20-ene-2026) [V ext, 11]. El **21-may-2026** integró a Datagrid como «AI coworkers» con *Actions* y *Triggers* y agentes nativos (Deep Search, Submittals, RFI, Daily Log, Contract Review) [V ext, 11]. Paquetes «Digital Coworker» Starter (5 agentes) / Pro (20) / Enterprise desde julio [R1]. **21-oct-2026: Procore AI Go**, app de voz con push-to-talk que responde desde planos, specs, RFI y daily logs. Beta abierta en Norteamérica. Integración con **lentes Meta** («Hey Procore», foto en primera persona) en beta cerrada. **Daily Log Agent y Site Safety Agent anunciados, todavía no están en la app** [V, 12]. **22-oct-2026: Agent Marketplace** con 15 agentes de partners (Track3D, Evercam, TrueLook, BiltOn, Breadcrumb, Planera, Arcol y otros), solo en Pro y Enterprise, consumen créditos [V, 13] | Los agentes de partners se llaman «a través de una conexión gobernada». Cada parte conserva sus datos y su seguridad, y el agente opera con **OAuth por usuario**, con la identidad y los permisos de quien lo usa [V, 13] | No lo publican. Los anuncios no nombran el modelo [V, 13] | No publicada |
| **Autodesk** (Assistant, Construction Cloud → Forma) | AU 2026 (15-sep): Assistant de **nueva generación** que conecta datos del proyecto, herramientas y agentes de terceros. Versión standalone en **2027**. **Assistant Builder** para conectar agentes propios. Agentes de construcción para buscar documentos, pasar PDF de propuestas a datos de licitación y **revisar submittals contra specs, con decisión final humana**. ACC se integra a Forma [V ext, 9]. El Assistant actual ya existe en Fusion, Forma y Flow [V ext, 9] | **AI Orchestrator** elige un modelo por tarea y prueba sus modelos propios contra los modelos frontera [V ext, 9] | **Neural CAD** (geometría, a partir de Project Bernini). Autodesk dice que «no está en el producto todavía» [V ext, 9] | No publicada. Casi todo está en beta o en preview [R1] |
| **Trimble** (+ Document Crunch) | Compró Document Crunch (anunciado el 2-abr-2026). Plataforma de riesgo a nivel proyecto desde el 9-jun-2026 (EE.UU. y Canadá). Agent Studio en piloto [R1] | Document Crunch corre sobre «CrunchAI, entrenado para construcción», con NLP y ML. **No dicen si es un LLM propio o uno fundacional** [V ext, 22] | Lo declaran, pero no lo detallan | «Hasta 80 % menos tiempo de revisión» **(vendedor)** [V ext, 22] |
| **Trunk Tools** | Agentes que buscan información en los documentos del proyecto y se la comunican a las cuadrillas. Serie B de USD 40 M con Insight [V ext, 38] | RAG sobre documentos del proyecto [I] | No hay evidencia | No publicada. Fecha de la ronda: [I] 2025 |

### 1.2 Visión de avance: aquí sí entrenan modelos propios

| Producto | Captura | Cómo funciona | Datos de entrenamiento | Precisión reportada |
|---|---|---|---|---|
| **Buildots** | Cámara 360° en el casco, y también dron o láser (NavVis) [V ext, 15] | «Su modelo de IA compara el video con cada elemento del BIM y del programa» y genera un gemelo de diseño, programa y realidad [V ext, 15]. Ofrece servicio gestionado [V ext, 15] | Propios, de años de captura en clientes [I] | «Predice atrasos con alto grado de precisión» y «hasta 50 % menos atrasos» **(vendedor y prensa, sin estudio primario)** [V ext, 15]. USD 130 M el 14-sep-2026 [R1] |
| **OpenSpace** (+ Disperse) | 360° caminando | Captura con IA y **verificación de expertos humanos** (la capa de Disperse): avance por hito que sirve para facturar el trabajo hecho. Más de 700 componentes visuales sobre más de 200 tareas de programa; **no requiere BIM**. «Track» se reemplaza por «Progress Tracking» [V ext, 16]. El Agent Ecosystem sale a comienzos de 2027 [R1] | Propios, más etiquetas humanas de Disperse [V ext, 16] | No publicada. El propio proveedor reconoce límites de la IA [V ext, 16] |
| **Doxel** | LiDAR y cámaras en rover (interior) y dron (exterior). Hoy también 360 [R2] | **Visión 3D**, con la apuesta de que una red 3D necesita menos datos. Cuantifica material instalado y valor ganado por partida contra BIM y programa [V ext, 17] | Propios | +38 % de productividad y 11 % bajo presupuesto **(caso del vendedor; la información técnica es de 2018-2023)** [V ext, 17] |
| **Track3D** (ex ConstructN) | 360, celular | «Reality intelligence». Detecta elementos y la brecha entre lo planificado y lo real. Integra ACC y Procore [V ext, 19]. **Es agente del Marketplace de Procore desde oct-2026** [V, 13] | Propios [I] | No publicada |
| **Reconstruct** | Foto y video | QA remoto y avance [V ext, 19] | — | No publicada |
| **Avvir** | Láser y escáner contra BIM (scan-vs-BIM) | No encontré información 2025-26. **Estado actual sin verificar** | — | — |
| **Versatile** (CraneView) | **Dispositivo bajo el gancho de la grúa** (sobre aparejo Crosby, 55 t según el proveedor), con conexión celular propia [V ext, 18] | Por cada izaje registra peso, ubicación, hora, imagen, tipo de carga y clima. **ML sobre el video para identificar lo que se iza**. Entrega reportes de uso de grúa, cuellos de botella y anomalías [V ext, 18] | Propios (izajes) | Turner: −17 días en un proyecto. Austin Commercial: +28 % de uso de grúa y +53 % de cargas **(clientes autodeclarados)** [V ext, 18] |
| **Fyld** | Video de obra | Analiza video para riesgo de seguridad, calidad y entrega. Serie B de USD 41 M (feb-2026) [V ext, 38] | Propios | — |

**Lección para Alertín.** La cámara en la grúa (Versatile) es el caso más parecido a lo que imagina el equipo. Su valor está en el **registro estructurado de cada izaje**, no en «ver todo». Es lo que Alertín podría replicar en el hack con una cámara y un detector de 3 a 5 clases [I].

### 1.3 Otros: cubicación, contratos, programación y robots

| Producto | Qué hace y cómo | Datos y modelo | Precisión |
|---|---|---|---|
| **Togal.AI** | Cubicación automática sobre PDF vectorial. No lee CAD nativo [V ext, 21]. USD 299 por usuario al mes [R1] | «Preentrenado con millones de planos» y **aprende de las correcciones del usuario**. No aclara si las correcciones mejoran el modelo compartido o solo el de la cuenta [V ext, 21] | 98 % según un estudio que cita el proveedor **(vendedor, no lo verifiqué)**. Estudio independiente de Utica University (2026, un solo proyecto): desvíos chicos pero significativos, **subestima áreas**, conteos casi perfectos [V ext, 21] |
| **nPlan** | Riesgo de programa: compara un cronograma con resultados históricos para predecir qué actividades lo van a atrasar [V ext, 20] | Entrenado con **600.000 a 750.000 cronogramas** (las cifras no coinciden entre fuentes) [V ext, 20] | No publicada |
| **ALICE Technologies** | Programación generativa: simula secuencias constructivas y optimiza duración, recursos y costo. Alianza con McKinsey [V ext, 20] | Optimización y simulación, no LLM [I] | Reducción de plazo «hasta 17 %» (A&M) o «hasta 40 %» (comparador) **(cifras que no coinciden, sin verificar)** [V ext, 20] |
| **Kojo** | Abastecimiento de materiales para subcontratistas | **No encontré cómo funciona su IA. Sin verificar** | — |
| **Slate Technologies** | Plataforma de datos de obra con IA | **No encontré documentación 2025-26. Sin verificar** | — |
| **Dusty Robotics** | Robot que imprime el replanteo en losa (FieldPrinter) a partir del modelo. Plugin de AutoCAD (2025) | Última ronda verificada: Serie B de USD 45 M (2022) [V ext, 23] | — |
| **Built Robotics** | Kit de autonomía para excavadoras (Exosystem). Robot de hincado para plantas solares (RPD 35) [V ext, 23] | Sensores, GPS y planificación, no LLM [I] | «3 GW instalados» **(vendedor vía agregador)** [V ext, 23] |
| **Canvas** | Robot que termina tabiquería de yeso cartón (1200CX, jul-2024). Supuesta compra por JLG/Oshkosh en 2025: **sin fuente primaria** [V ext, 23] | Visión y control de robot | Ciclo de 7 a 2 días **(vendedor)** |
| **Bedrock Robotics** | Excavadoras autónomas con kit retrofit. **Serie C de USD 600 M a USD 4.100 M post-money (oct-2026)** [V ext, 38] | «IA física» (física, percepción y control) | — |

### 1.4 Startups de «agentes de construcción» 2025-26 (fuentes de prensa)

Shackleton AI (USD 5 M seed con Battery: agentes administrativos sobre el registro del proyecto). Conxai (Múnich, EUR 5 M: IA agéntica con datos de construcción). Hardline (USD 2 M pre-seed, may-2026: operaciones por voz). NavigateAI (USD 25 M seed: copiloto para trabajadores de terreno). Klutch (USD 8 M seed, 2025: «AI coworkers» de terreno). Gritt (USD 32,4 M: IA física para infraestructura) [todas V ext, 38].

**Patrón [I]:** voz y terreno, agentes sobre documentos y video de obra. Nadie anuncia un LLM propio. El diferencial que declaran es el **flujo de trabajo y el dato del proyecto**, no el modelo.

**Chile** [R1]: el competidor local en avance automático es **ObraLink** (hormigón, moldajes y armaduras, con BIM as-built). No es Buildots.

---

## 2. Técnicas: qué funciona y con qué evidencia

### 2.1 RAG sobre normativa y documentos

- **BIM-GPT** (Stanford CIFE, 2023): asistente basado en prompts para consultar el BIM en lenguaje natural. Con 2.065 consultas, obtiene 83,5 % al clasificar la intención sin ejemplos, 99,5 % al clasificar categorías de objetos con 2 % de los datos en el prompt y 97,8 % al identificar parámetros. Es preprint [V ext, 24]. Un trabajo posterior en *Automation in Construction* (Du et al.) usa «búsqueda agéntica» iterativa sobre el BIM y compara IFC, JSON, SQL y grafo de propiedades: **pesan más la calidad del modelo y el LLM que el formato** [V ext, 24].
- **Normas de edificación de Canadá** (Aqib et al., 2025): Elasticsearch fue el recuperador más robusto. El fine-tuning (modelos de 1B a 24B) mejoró la relevancia, y los dos enfoques son **complementarios** [V, 31].
- **«ConstructionGPT»**: no encontré un paper con ese nombre. No lo citemos.
- **Implicancia [I]:** la normativa chilena (OGUC, DS 594, Ley 16.744 y sus decretos, NCh) tiene numeración de artículos, tablas y remisiones. Un **recuperador híbrido** (léxico con BM25 o Elasticsearch, más vectores), fragmentos alineados al artículo y respuesta con cita obligatoria rinde más que un fine-tuning, y se actualiza cuando cambia la ley.

### 2.2 Fine-tuning de LLM en construcción

- Hay poca evidencia de que valga la pena para un equipo chico. El estudio de normas canadienses lo muestra útil **solo junto con un buen recuperador** [V, 31].
- **Mercado:** OpenAI «Fine-tuning is closed to new users» (los usuarios actuales siguen «for the coming months») [V, 35]. Fine-tunear hoy implica un modelo abierto (Qwen, Llama, Gemma) con LoRA, o el proveedor que aún lo ofrezca. Precios de referencia de OpenAI (no hay acceso nuevo): entrenar gpt-4.1-mini cuesta USD 5 por millón de tokens y gpt-4o-mini USD 3 por millón [V, 35].
- **Dónde sí tiene sentido [I]:** (a) un VLM abierto chico (p. ej. Qwen2.5-VL 7B, que fue el mejor en grounding de ConstructionSite 10k [V, 28]) ajustado con LoRA para redactar reportes de obra en español chileno con el vocabulario local (moldaje, enfierradura, radier, losa); (b) clasificadores chicos de intención y ruteo.

### 2.3 VLM para avance y seguridad

- **ConstructionSite 10k** (Chen y Zou, *Data-Centric Engineering*, 2026): 10.000 imágenes con 3 tareas (descripción, VQA de infracciones de seguridad y grounding). Los modelos grandes (GPT-4o, Gemini 2.5) muestran «notable generalización» en zero-shot y few-shot, **«pero hace falta entrenamiento adicional para aplicarlos en obras reales»**. Un Faster R-CNN entrenado obtiene un IoU de alrededor del doble para excavadoras y varias veces mayor para fierro y casco blanco. Hasta los inspectores humanos tienen recall bajo: «pueden pasar por alto peligros» [V, 28]. **El dataset es abierto (Open Data badge), así que sirve como benchmark para Alertín.**
- **Falsas alarmas:** un paper de 2026 muestra que en riesgo de golpe por objeto («struck-by») los VLM se guían por la co-ocurrencia (excavadora + persona = peligro) más que por la distancia real [V ext, 29]. Ese mismo trabajo cita a Kim et al. (2025): GPT-4V con 53 % y LLaVA-1.5 con 48 % al juzgar si una escena es segura antes del fine-tuning. **Lo leí de segunda mano y no lo verifiqué en el original** [V ext, 29].
- Detector chico + VLM chico (SmolVLM-2B) para identificar riesgos en tiempo real (Adil et al., 2026) [V ext, 29].

### 2.4 Comparación foto o nube contra BIM (scan-vs-BIM)

- El problema conocido: **oclusión** y **falta de benchmarks representativos** para comparar métodos (revisión INESC TEC, 2022) [V ext, 34].
- Avance a nivel de actividad desde imágenes contra el BIM planificado: error absoluto medio menor a 6 % (tesis de NTU) [V ext, 34]. El registro automático de la nube al BIM vía columnas segmentadas (ISPRS 2025) es un paso previo, no un veredicto por elemento [V ext, 34].
- **No encontré una revisión 2024-25 con precisión por elemento comparable entre métodos.** La industria (Buildots, OpenSpace) no publica su error.

### 2.5 Visión entrenada para EPP y caídas (YOLO y similares)

- **SH17** (2024): 8.099 imágenes, 75.994 instancias, 17 clases. YOLOv9-e supera 70,9 % de mAP. Licencia **CC BY-NC-SA 4.0, no comercial** [V ext, 30].
- **CHV** (2021): YOLOv5x con 86,55 % de mAP. Casco con mAP@0.5 de 0,901 en otro estudio [V ext, 30].
- La mayoría de los datasets de EPP son de casco en construcción [V ext, 30]. **Arnés y línea de vida, que es lo crítico para caídas en Chile, casi no tienen datos públicos [I].**
- **Licencias:** los modelos entrenados con Ultralytics YOLO son AGPL-3.0 por defecto, y la licencia enterprise se cotiza [V ext, 37]. RF-DETR es Apache 2.0 en los tamaños Nano a Large y en segmentación; algunos tamaños usan la licencia de plataforma de Roboflow [V ext, 37]. *Fuente con conflicto de interés: Roboflow compite con Ultralytics.* Antes de elegir hay que confirmarlo en el repo.

### 2.6 Datos sintéticos desde BIM (renderizar el IFC para entrenar visión)

- Nubes de puntos sintéticas desde BIM (Zhou, Brilakis et al., *Automation in Construction*, 2025): los colores reales rinden ~8,2 % más en OA y mIoU, una mezcla de más de 70 % sintético suele ser mejor, y para elementos grandes y planos **lo sintético puede reemplazar a lo real** [V, 33].
- Imágenes sintéticas desde BIM con motor de render: Ying, Sacks y Degani (2023, segmentación). ISARC 2021 (1.143 imágenes para Mask R-CNN). ISARC 2024 (interiores fotorrealistas). Lee et al. 2024 (nube: de 82,88 % a 86,15 % al sumar sintético) [V ext, 32]. Golparvar-Fard: el BIM de bajo LOD de especialidades y la mezcla real-sintético son las variables clave [V ext, 32].
- **Implicancia [I]:** con el IFC de una obra chilena se pueden renderizar en Unity o three.js (que el equipo ya domina) miles de vistas etiquetadas por elemento. Sirve para **pre-entrenar** el detector de avance; después se ajusta con unas cientos de fotos reales.

### 2.7 Aprendizaje continuo y retroalimentación humana

- Es el patrón de mercado: OpenSpace (verificación humana de Disperse) [V ext, 16], Togal (aprende de las correcciones) [V ext, 21], Autodesk (decide el humano) [V ext, 9].
- **Para Alertín [I]:** cada corrección del jefe de obra («eso no es moldaje, es andamio») se guarda como etiqueta. El modelo se reentrena cada semana con active learning (primero las imágenes donde el modelo duda más). Las respuestas del LLM marcadas como malas se suman al set de evals.

---

## 3. Benchmarks y evals que existen

| Benchmark | Qué mide | Tamaño | Resultado clave | Fuente |
|---|---|---|---|---|
| **CMExamSet** (2025) | 4 certificaciones de gestión de construcción (EE.UU.), opción múltiple | 689 preguntas | GPT-4o 82 %, Claude 3.7 83 %. Preguntas de un paso ~86 %, de varios pasos ~77 %, **con figura ~40 %**. Error principal: conceptual (44 a 48 %) | [V, 25] |
| **AECBench** (AEI 2026) | AEC en 5 niveles cognitivos (memorizar, comprender, razonar, calcular, aplicar) | 4.800 preguntas, 23 tareas | El desempeño baja con cada nivel. Les cuesta **leer tablas de normas, calcular y generar documentos**. Usan LLM-as-judge con rúbricas de expertos | [V, 26] |
| **CEQuest** (2025) | Lectura de planos y cubicación | Sin cifra en el abstract | «Considerable room for improvement» (Gemma 3, Phi4, LLaVA, Llama 3.3, GPT-4.1) | [V, 27] |
| **ConstructionSite 10k** (2026) | VLM: descripción, VQA de seguridad, grounding | 10.000 imágenes | Los VLM entienden, pero no ubican. El CNN entrenado gana en grounding | [V, 28] |
| **SH17** (2024) | Detección de EPP | 8.099 imágenes | YOLOv9-e > 70,9 % mAP | [V ext, 30] |
| MineCEraft | Tareas de construcción en Minecraft | 723 instrucciones | **ID arXiv raro (2608.x), sin verificar**. No usar | — |

**Hueco:** no existe un benchmark en español ni de normativa chilena. **Construirlo es un activo propio del equipo y del hack:** 150 a 300 preguntas sobre OGUC, DS 594, Ley 16.744 y NCh, con respuesta y artículo citado, revisadas por un experto en prevención de riesgos [I].

---

## 4. Conclusión práctica para un equipo de 2 a 4 personas

### 4.1 ¿Fine-tuning o RAG + herramientas + visión entrenada?

**RAG + herramientas + visión entrenada.** Para el LLM no se hace fine-tuning en esta etapa. Razones:
1. Así trabajan Procore, Autodesk y las startups que levantaron capital en 2025-26 (titular 1).
2. La normativa cambia. La Ley 21.719 rige desde el 15-oct-2027 (la Ley 21.855, D.O. 23-nov-2026, cambió la fecha original del 1-dic-2026; corregido por el verificador el 27-nov-2026) y la regulación de IA está en trámite. RAG se actualiza en minutos y un fine-tuning hay que rehacerlo.
3. La evidencia en normas dice que el recuperador manda [V, 31].
4. El fine-tuning de modelos cerrados se está cerrando [V, 35].
5. Donde el LLM general falla (figuras, tablas, cálculo) [V, 25][V, 26], la solución es una **herramienta** (calculadora, parser de tablas, consulta IFC), no reentrenar.

Lo que **sí** se entrena: **detectores de visión chicos** (EPP, maquinaria, material izado, elementos de avance), porque ahí el modelo general pierde por varias veces [V, 28].

### 4.2 Qué es realista entrenar y construir

**Antes del 18-dic (3 semanas).** Ojo con la regla del hack: el trabajo previo se declara el 15-dic y el código de la demo se escribe en el evento (bases del hack). Antes del hack se preparan **datos, evals y conocimiento**, no el producto.

| Entregable previo | Esfuerzo [I] | Por qué |
|---|---|---|
| Corpus normativo chileno limpio, cortado por artículo, con metadatos (norma, artículo, vigencia, fecha) | 3 a 5 días-persona | Es la base del RAG. Se arma desde BCN y fuentes oficiales |
| **Set de evals «Obra-CL»**: 150 preguntas de normativa con artículo citado + 50 preguntas de obra (avance, bodega, asistencia) | 4 a 6 días-persona, más la revisión de un experto en prevención | No existe en español. Mide el RAG desde el día 1 y es diferencial ante el jurado |
| Dataset de visión v0: 500 a 1.500 imágenes de obras chilenas propias o con permiso, 3 a 5 clases (casco, chaleco, **arnés**, carga izada, persona bajo la carga) | 5 a 8 días-persona de etiquetado (~1 a 3 min por imagen) | Arnés y carga izada casi no tienen datos públicos |
| Pipeline de sintético desde IFC (render en three.js o Unity con máscaras por elemento) | 3 a 5 días-persona | Pre-entrena el detector de avance. el equipo ya tiene el motor |
| Detector base probado (RF-DETR Apache, o YOLO solo si se acepta AGPL) sobre SH17 o similares **solo para evaluar, no para el producto** (SH17 no es comercial) | 1 a 2 días | Da una línea base de mAP |
| Benchmark de VLM: 50 fotos reales evaluadas con 2 o 3 VLM frontera, con rúbrica | 1 a 2 días | Decide qué VLM usar para describir y redactar |

**En 6 meses** (si sigue después del hack) [I]:
- Dataset de 10.000 imágenes o más con active learning desde las correcciones en obra. mAP objetivo de 0,7 a 0,8 en clases de EPP (rango de la literatura [V ext, 30]).
- Detección de avance por elemento contra el IFC, de 3 a 5 tipos de elemento (losa, muro, pilar, moldaje, enfierradura), pre-entrenada con sintético [V, 33].
- Registro estructurado de izajes desde la cámara de grúa (el patrón Versatile).
- LoRA opcional sobre un VLM abierto (~7B) para reportes en español chileno, **solo si las evals muestran que el modelo frontera con RAG no alcanza**.
- Evals en CI: cada cambio de prompt, recuperador o modelo corre Obra-CL antes de desplegar.

### 4.3 Costos aproximados [I, órdenes de magnitud; método declarado]

| Ítem | Supuesto | Costo aproximado |
|---|---|---|
| RAG normativa: embeddings + vector DB | Corpus de <50 MB de texto. Embeddings a precio de lista de API (centavos por millón de tokens); pgvector en el Supabase existente | < USD 20 una vez + USD 0 a 25 al mes |
| LLM en uso (piloto, 1 obra) | ~2.000 consultas al mes × ~10k tokens con contexto. Modelo chico (p. ej. Haiku 5.5 a USD 0,10/0,50 por MTok, según la ficha del agente verificada el 19-oct) para ruteo y uno grande para respuestas complejas | USD 20 a 200 al mes |
| VLM sobre imágenes | 1 foto por minuto de cámara durante 10 h al día = 600 al día. **No mandar todo al VLM**: el detector filtra y el VLM ve solo los eventos (~5 %) | USD 30 a 300 al mes según el modelo |
| Etiquetado | 1.000 imágenes × 2 min = ~33 h-persona (propio) o servicio externo | USD 0 propio / USD 300 a 1.500 externo |
| Entrenar el detector | GPU arrendada (L4 o A100) a ~USD 1 a 3 por hora × 5 a 20 h por iteración | USD 10 a 60 por iteración |
| LoRA de un VLM de 7B (6 meses, opcional) | 1 GPU A100 o H100 durante 10 a 40 h | USD 50 a 300 por corrida |
| Hardware de obra (piloto) | Cámara IP o 4G en grúa + edge (Jetson o mini PC) | USD 500 a 2.000 por punto |
| Licencia YOLO enterprise (si se elige YOLO) | No publicada [V ext, 37] | Desconocido. **Evitar con RF-DETR** |

**Riesgo que no es técnico: datos de trabajadores.** Video y fotos de trabajadores son datos personales, y potencialmente **monitoreo laboral**. Con la Ley 21.719, que rige desde el **15-oct-2027** (la Ley 21.855, D.O. 23-nov-2026, reemplazó la fecha original del 1-dic-2026; corregido por el verificador el 27-nov-2026; hasta entonces rige la Ley 19.628 y el diseño se hace igual bajo el estándar nuevo), hacen falta base de licitud, información a los trabajadores, minimización (difuminar rostros, no identificar personas salvo que haya un fin y una base legal), retención limitada y DPA con el cliente. **La «asistencia» por reconocimiento facial es dato biométrico, o sea dato sensible: no entra en la demo sin revisión legal.** Esto alimenta la revisión legal antes del hack.

---

## 5. Qué significa para Alertín

- **Oportunidad.** El hueco real en Chile es (a) un **benchmark y un RAG de normativa chilena en español**, que no existen, y (b) la **cámara de grúa con registro de izajes y seguridad bajo la carga** a precio de constructora mediana. Los grandes van a megaproyectos de EE.UU. (Procore AI Go y el Marketplace solo están en Norteamérica [V, 12][V, 13]).
- **Riesgo.** Prometer «avance automático por elemento» en el hack. Ni Buildots ni OpenSpace lo hacen sin humano [V ext, 16], y en Chile ObraLink ya lo ofrece [R1]. **Recomendación:** que la demo muestre «Alertín propone, el jefe de obra confirma, y el modelo aprende».
- **Arquitectura recomendada** (dueño: el equipo de desarrollo, con apoyo openBIM): detector entrenado en el borde, más VLM para eventos, más LLM con RAG normativo y herramientas (consulta IFC con IfcOpenShell, calculadora, bodega, asistencia sin biometría), más una cola de confirmación humana y las evals Obra-CL en CI.

---

## 6. Verificación adversarial

| # | Afirmación dudosa | Qué la contradice o la pone en duda | Cómo la chequeé y resolución |
|---|---|---|---|
| 1 | «Los LLM ya aprueban exámenes de construcción» | Que apruebe un examen de EE.UU. no significa que conozca la normativa chilena ni que lea planos | Leí el abstract de CMExamSet [25]: 82 a 83 % en general, **~40 % con figura**. **Se matiza:** aprueban texto y fallan en planos. Además AECBench [26] |
| 2 | «Los datos sintéticos de BIM no reemplazan a los reales» (lo dijo el resumen del buscador citando arXiv 2412.19145) | El abstract del mismo paper dice que **sí pueden reemplazarlos** para elementos grandes y planos | Abrí el abstract [33]. **Se corrige el resumen del buscador:** depende del elemento; mezcla de más de 70 % sintético y colores reales. Para fotos 2D la evidencia es de mezcla [32] |
| 3 | «GPT-4V acierta 53 % al juzgar la seguridad de una escena» | Es una cita de segunda mano (Kim et al. vía arXiv 2611.04112) y de un modelo viejo | No encontré el original. **Queda [I] y no se usa como dato.** Lo verificado es ConstructionSite 10k [28], que leí en el PDF |
| 4 | «Fine-tuning está muerto, solo RAG» | El paper de normas canadienses muestra que el fine-tuning **sí mejora** la relevancia [31] | Leí el abstract. **Se matiza:** se complementan. Para un equipo de 2 a 4 conviene RAG primero, y fine-tuning solo de visión o LoRA chico si las evals lo piden. El cierre de OpenAI lo leí en su página de precios [35] |
| 5 | «OpenSpace tiene un Agent Ecosystem» | El buscador mezcló a OpenSpace (construcción) con **HKUDS/OpenSpace**, un framework de agentes open source **sin relación** | Separé las fuentes. El Agent Ecosystem de OpenSpace construcción viene de su recap de Waypoint 2026, leído el 19-oct [R1]. Se descartan los resultados de HKUDS |
| (+) | Cifras de los proveedores (Buildots «50 % menos atrasos», Togal 98 %, ALICE 17 % o 40 %, Versatile +53 %) | Ninguna tiene un estudio independiente. Para Togal hay un estudio independiente que encuentra subestimación de áreas [21] | Todas marcadas **(vendedor)**. No se usan hacia afuera |

## 7. Afirmaciones que este research corrige o pone en duda

- Si en algún material de Alertín aparece «ConstructionGPT»: **no encontré ese paper**. Hay que retirarlo o reemplazarlo por BIM-GPT [24].
- Que «un VLM ve la obra y cuenta todo»: **falso hoy** [28]. Hace falta un detector entrenado.
- Que Canvas fue comprada por JLG/Oshkosh: **sin fuente primaria**. No repetirlo.

## 8. Incertidumbres y lo no verificado

- Modelos que usan Procore y Trimble/Document Crunch: no son públicos.
- Kojo, Slate, Avvir: no encontré cómo funcionan por dentro en 2025-26.
- Precisión independiente de Buildots, OpenSpace, Doxel: no existe publicada.
- Precio de la licencia enterprise de Ultralytics y precios actuales de fine-tuning en Vertex o Bedrock: no los verifiqué.
- Fecha de la Serie B de Trunk Tools (probablemente 2025).
- Los costos de §4.3 son estimaciones con método, no cotizaciones.
- No leí completos AECBench, CEQuest ni el paper de normas canadienses: solo los abstracts.

---

## Fuentes (consultadas el 27-nov-2026 salvo que se indique otra fecha)

- [R1] Research previo de mercado BIM (investigación asistida por IA, 19-oct-2026; documento interno no incluido en este repo), con sus fuentes [7], [11], [14], [17] a [21] y [34].
- [R2] Investigación interna previa (7-oct-2026; no incluida en este repo).
9. Autodesk y prensa sobre AU 2026: https://aps.autodesk.com/blog/au-2026-autodesk-building-ai-design-and-make · https://www.engineering.com/au-2026-autodesks-ai-assistant-is-evolving/ · https://aecmag.com/ai/autodesks-most-ambitious-ai-play-yet/ (extractos)
10. Procore, «New AI Innovations at Groundbreak 2025» (15-oct-2025): https://www.businesswire.com/news/home/20251015796723/en/ (extracto)
11. Procore, «New Procore AI Experience Embeds Datagrid into Procore» (21-may-2026): https://www.procore.com/press/new-procore-ai-experience-embeds-datagrid-into-procore · «Procore acquires Datagrid»: https://www.procore.com/press/procore-acquires-datagrid (extractos; Business Wire respondió 403)
12. Procore, «Procore Launches Voice-First AI Mobile App Built for the Jobsite» (21-oct-2026): https://www.procore.com/press/procore-launches-voice-first-ai-mobile-app-built-for-the-jobsite (leído)
13. Procore, «Introducing AI Agent Marketplace» (22-oct-2026): https://www.procore.com/blog/introducing-ai-agent-marketplace (leído)
15. Buildots: https://buildots.com/product/ · https://aecmag.com/news/buildots-adds-laser-scanning-through-navvis-partnership/ (extractos)
16. OpenSpace + Disperse: https://www.openspace.ai/?p=28831 · https://aecmag.com/project-management/openspace-acquires-construction-progress-tracking-firm-disperse/ (extractos)
17. Doxel: https://developer.nvidia.com/blog/autonomous-robot-helps-keep-construction-projects-on-track · https://aecmag.com/news/news-doxel-uses-reality-capture-and-ai-to-boost-construction-productivity/ (extractos)
18. Versatile: https://www.versatile.ai/faq · https://www.enr.com/articles/49509-turner-construction-finds-major-productivity-gains-in-sensor-system-for-cranes (extractos)
19. Track3D y Reconstruct: https://www.g2.com/products/track3d · https://www.cbinsights.com/compare/constructnai-vs-reconstruct (extractos, T2-T3)
20. nPlan y ALICE: https://nplan.io/our-ai · https://www.mckinsey.com/capabilities/operations/technology-in-operations/alice-technologies · https://www.alvarezandmarsal.com/sites/default/files/2026-08/ (extractos)
21. Togal: https://help.togal.ai/en/articles/15602961-the-togal-button-togal-s-automated-takeoff · https://togal.ai/blog/ai-blueprint-reading-accuracy · estudio de Utica University: https://easychair.org/publications/paper/pkrRp (extractos)
22. Document Crunch: https://www.trimble.com/en/products/document-crunch · https://www.documentcrunch.com (extractos)
23. Robots: https://www.therobotreport.com/dusty-robotics-raises-45m-series-b-round/ · https://en.wikipedia.org/wiki/Built_Robotics · https://www.therobotreport.com/canvas-new-compact-drywall-finishing-robot-fits-smaller-construction-spaces/ (extractos)
24. Zheng y Fischer, «BIM-GPT», arXiv:2304.09333: https://arxiv.org/abs/2304.09333 (extracto) · CIFE: https://cife.stanford.edu/publications/product-bim/dynamic-prompt-based-virtual-assistant-framework-bim-information-search
25. Xiong et al., «Can AI Master Construction Management?» (CMExamSet), arXiv:2504.08779, 4-abr-2025: https://arxiv.org/abs/2504.08779 (abstract leído)
26. Liang et al., «AECBench», arXiv:2509.18776, *Advanced Engineering Informatics* 71 (2026): https://arxiv.org/abs/2509.18776 (abstract leído)
27. Wu, Wang y Liu, «CEQuest», arXiv:2508.16081, 22-ago-2025: https://arxiv.org/abs/2508.16081 (abstract leído)
28. Chen y Zou, «Are large pre-trained vision language models effective construction safety inspectors», *Data-Centric Engineering* 7:e11 (2026), doi:10.1017/dce.2026.10044 (PDF leído: abstract, §6 y la sección de grounding)
29. arXiv:2611.04112 (falsas alarmas struck-by) · arXiv:2504.09083 y 2604.05210 (Adil et al.) (extractos)
30. Ahmad y Rahimi, SH17, arXiv:2407.04590 · https://github.com/ahmadmughees/SH17dataset · CHV: https://pmc.ncbi.nlm.nih.gov/articles/PMC8156681 (extractos)
31. Aqib et al., «Fine-Tuning LLMs and Evaluating Retrieval Methods for QA on Building Codes», arXiv:2505.04666, 7-may-2025: https://arxiv.org/abs/2505.04666 (abstract leído)
32. Sintético 2D desde BIM: https://www.iaarc.org/publications/2024_proceedings_of_the_41st_isarc_lille_france/accelerating_indoor_construction_progress_monitoring_with_synthetic_data-powered_deep_learning.html · https://experts.illinois.edu/en/publications/synthetic-image-generation-for-training-2d-segmentation-models-at/ · https://doi.org/10.22260/ISARC2021/0052 (extractos)
33. Zhou, Lin, Pan, Pan y Brilakis, «Impact of color and mixing proportion of synthetic point clouds on semantic segmentation», arXiv:2412.19145, *Automation in Construction* 2025: https://arxiv.org/abs/2412.19145 (abstract leído)
34. Scan-vs-BIM: https://isprs-archives.copernicus.org/articles/XLVIII-G-2025/1455/2025/ · https://pmc.ncbi.nlm.nih.gov/articles/PMC9103984 · https://tdr.lib.ntu.edu.tw/bitstream/123456789/88604/1/ntu-111-2.pdf (extractos)
35. OpenAI, página de precios de la API: https://developers.openai.com/api/docs/pricing (leída: «Fine-tuning is closed to new users»)
37. Ultralytics: https://www.ultralytics.com/license · Roboflow (competidor, conflicto de interés): https://roboflow.com/model-licenses/rf-detr (extractos)
38. Rondas 2025-26: https://www.therobotreport.com/bedrock-robotics-nears-1b-in-total-funding-as-demand-for-autonomous-heavy-equipment-surges/ · https://www.unite.ai/trunk-tools-raises-40m-series-b-to-bring-contuctions-ai-agents-to-the-frontlines/ · https://thenextweb.com/news/conxai-5m-agentic-ai-construction · https://www.geekwire.com/2025/seattle-startup-klutch-raises-8m-to-bring-ai-coworkers-to-construction-sites/ · https://constructiondive.com/press-release/20260517-hardline-raises-2m-pre-seed-to-build-voiceops-for-constructionstarting-wi-1 · https://www.constructiondive.com/news/contech-funding-fyld-sensera-xbuild-moab-payra/814452 (extractos, T2)

---

**Cierre.** Revisé 38 fuentes y leí completos o en el abstract los 8 papers centrales. Lo no verificado está en §8. **Esperan aprobación:** nada de esto sale del equipo sin revisión. Las cifras de los proveedores no van al pitch. El uso de video de trabajadores pasa por revisión legal antes del hack. **Siguientes pasos:** (1) el equipo de desarrollo, con apoyo openBIM, arma el set de evals «Obra-CL» y el corpus normativo, antes del 15-dic; (2) el equipo hace el pipeline de sintético desde IFC; (3) la revisión legal define la base de licitud del video en obra; (4) investigación: el siguiente research es la normativa chilena aplicable (DS 594, Ley 16.744, OGUC, NCh de grúas y andamios) para el corpus.
