# Organigrama de obra y niveles de información por cargo

**Para:** Alertín (módulo de cintura con agente de voz) y la futura app
**Versión:** 1.0, 17-dic-2026 (todas las decisiones de cargos cerradas con Martín)
**Caso base decidido con Martín:** edificación en altura, contrato a suma alzada.
**Base:** De Solminihac y Thenoux, *Procesos y técnicas de construcción*, cap. 3 (pp. 80-87) y cap. 5 (p. 163), más investigación de normativa chilena y software de obra (fuentes al final).

Etiquetas de confianza que uso en el documento:
- **[Seguro]**: viene del libro, de una norma o de la documentación oficial del software.
- **[Probable]**: inferencia fuerte a partir de esas fuentes y de cómo se trabaja en obra en Chile.
- **[Suposición]**: relleno información que falta; hay que validarlo contigo o con gente de obra.

---

## 0. La idea en una línea (y el matiz que cambia el diseño)

La pirámide invertida funciona bien para la información **comercial y de gestión** (presupuesto, contratos, utilidad, sueldos): arriba se sabe todo y abajo solo lo del día. Pero **no sirve para la seguridad**: la ley obliga a que cada trabajador reciba la información de los riesgos de su trabajo antes de empezar (DS 44/2024, art. 15) **[Seguro]**. Y hay un tercer tipo de dato, los **datos personales** (sueldos, licencias médicas), que ni siquiera los cargos altos deberían ver completos si no los necesitan.

Por eso el modelo que propongo no es una sola pirámide, sino tres reglas:

1. **Información de negocio y gestión:** pirámide invertida (más arriba, más ves).
2. **Información de seguridad:** fluye completa a todos los niveles, nunca se recorta.
3. **Datos personales:** se ven por necesidad, no por jerarquía (ej.: el administrativo ve sueldos, el jefe de terreno no).

Y un cuarto matiz: en una obra hay **dos o más empresas** (mandante, constructora, subcontratos). Cada empresa tiene su propia pirámide. El mandante está "arriba" de todo, pero en un contrato a suma alzada **no ve los costos internos ni la utilidad de la constructora** **[Probable]**.

---

## 1. Lo que dice el libro y cómo lo uso

### 1.1 La pirámide de la administración (Fig. 3.5, Hendrickson 1989)

El libro muestra tres niveles, cada uno con funciones distintas **[Seguro]**:

| Nivel de la pirámide | Rol en el libro | Funciones |
|---|---|---|
| Liderazgo | Directores | Predecir, comunicar |
| Administración | Administradores | Planificar, organizar, comunicar |
| Ejecución | Supervisores | Controlar, motivar, coordinar |

Uso esto como esqueleto: **Directores** = mandante y gerencia; **Administradores** = administrador de obra y profesionales de terreno; **Supervisores** = jefe de terreno y capataces. La pirámide del libro termina en los supervisores; los trabajadores (maestros, ayudantes) los agrego yo como un quinto nivel porque son usuarios directos de Alertín.

Además, según el libro, una función básica de la administración de proyectos es la "coordinación y control de la planificación, presupuesto, contrato y construcción" y el "desarrollo de una comunicación efectiva entre los diversos entes participantes" (p. 81) **[Seguro]**. Alertín es justamente una herramienta de esa comunicación.

### 1.2 Estructuras contractuales (Figs. 3.6 a 3.9, Albala 1986)

| Estructura | Quién contrata a quién | Qué implica para la información |
|---|---|---|
| a) Tradicional | Mandante contrata por separado al proyectista y al contratista general; el contratista tiene subcontratistas; el proyectista supervisa al contratista | Tres empresas con fronteras claras. Es el caso base de este documento (edificación en altura a suma alzada, decidido 16-dic) |
| b) Administración de diseño y construcción | Una empresa administradora con departamento de diseño y de construcción; el contratista depende directo del mandante | El administrador ve diseño y construcción |
| c) Administración profesional | El administrador profesional actúa en representación del mandante, coordinando proyectista y contratista | El administrador ve casi lo mismo que el mandante |
| d) Llave en mano (diseño y construcción) | Una sola empresa diseña y construye, con muchos subcontratistas | El mandante ve menos detalle; el contratista concentra todo |

### 1.3 Estructuras internas de la empresa (Figs. 3.10 a 3.13, Albala 1986)

El libro describe la organización por coordinación, pura, matricial y semipura. En la organización pura, el jefe de proyecto tiene su propio equipo (contador, ingeniería, personal, finanzas) y "plena autoridad sobre el uso de los recursos" (p. 85) **[Seguro]**. El libro también dice que en la práctica las estructuras se mezclan, pero advierte que las organizaciones "demasiado híbridas y cambiantes" diluyen responsabilidades (p. 87) **[Seguro]**.

Para Alertín asumo una **organización semipura**: el administrador de obra tiene equipo propio en terreno (oficina técnica, terreno, prevención, administración) y se apoya en las gerencias de la empresa (finanzas, personal) **[Probable]**. Esto calza con cómo se ven las obras de edificación en Chile.

**Lección del libro para Alertín:** si los permisos cambian a cada rato o los roles se mezclan, se pierde la claridad de quién sabe qué. Los permisos deben estar atados al **cargo**, no a la persona.

### 1.4 Qué hay dentro del "presupuesto" (Fig. 5.12)

El libro descompone el presupuesto final en **[Seguro]**:

- **Costo directo de obra:** materiales, mano de obra y equipos, a partir del análisis de precio unitario por partida y la cubicación.
- **Gastos generales de obra:** personal, instalación de faena, equipamiento.
- **Gastos generales de oficina central.**
- **Costos indirectos varios** (tipo de contrato, garantías).
- **Costo financiero** (flujo de caja).
- **Imprevistos, utilidad e impuestos.**

Esto es clave para tu ejemplo del capataz: decir "el capataz no ve el presupuesto" es correcto, pero el capataz **sí necesita una parte de lo que sale de él**: las **cantidades** (cubicación: m³ de hormigón, m² de moldaje) y los **rendimientos esperados** en unidades físicas. Lo que no necesita son los **precios**, los gastos generales, la utilidad ni el costo financiero. Por eso en la matriz separo "presupuesto" en varias filas.

---

## 2. Organigrama

### 2.1 Organigrama del proyecto (relación entre empresas, estructura tradicional)

```mermaid
flowchart TD
    M["Mandante<br/>(dueño / inmobiliaria)"]
    ITO["ITO<br/>Inspección Técnica de Obra"]
    PY["Proyectistas<br/>arquitecto, calculista, especialidades"]
    CG["Empresa constructora<br/>(contratista general)"]
    SC1["Subcontrato 1<br/>ej. instalaciones sanitarias"]
    SC2["Subcontrato 2<br/>ej. moldaje / enfierradura"]

    M ==>|contrato| PY
    M ==>|contrato| CG
    M ==>|contrato| ITO
    ITO -.->|inspecciona| CG
    PY -.->|supervisa / responde consultas| CG
    CG ==>|subcontrato| SC1
    CG ==>|subcontrato| SC2
```

Línea doble = relación contractual. Línea punteada = supervisión. (Misma convención que la Fig. 3.6 del libro.)

### 2.2 Organigrama de la obra (dentro de la constructora)

```mermaid
flowchart TD
    GP["Gerente de proyecto / construcción<br/>(oficina central)"]
    AO["Administrador de obra"]
    OT["Jefe de oficina técnica"]
    JT["Jefe de terreno"]
    PR["Prevencionista de riesgos"]
    CAL["Encargado de calidad"]
    ADM["Administrativo de obra<br/>(personal y remuneraciones)"]
    BOD["Bodeguero"]
    CAP["Capataces<br/>(obra gruesa, terminaciones, etc.)"]
    JC["Jefes de cuadrilla"]
    MAE["Maestros<br/>(1ª y 2ª)"]
    AYU["Ayudantes y jornales"]
    SSC["Supervisor del subcontrato"]
    TSC["Trabajadores del subcontrato"]

    GP --> AO
    GP -.->|autonomía técnica| PR
    AO --> OT
    AO --> JT
    AO --> PR
    AO --> CAL
    AO --> ADM
    ADM --> BOD
    JT --> CAP
    JT -.->|coordina| SSC
    CAP --> JC
    JC --> MAE
    MAE --> AYU
    SSC --> TSC
```

Notas del diagrama:
- El prevencionista depende del administrador de obra en el día a día, pero el DS 44 exige que el Departamento de Prevención (sobre 100 trabajadores) esté "dirigido por un experto con autonomía de funciones" **[Seguro]**. Por eso tiene una línea punteada a la gerencia.
- El bodeguero a veces depende del administrativo y a veces de la oficina técnica o directamente del administrador **[Probable]**. Lo puse bajo el administrativo; cámbialo si en tu experiencia es distinto.
- Los subcontratos tienen su propia jerarquía; el jefe de terreno los **coordina**, pero no son sus trabajadores.

### 2.3 La pirámide invertida de información

```
 ███████████████████████████████  N1  Mandante / gerencia: todo de su empresa, incluida la utilidad
   ███████████████████████████    N2  Administrador de obra: todo lo de la obra
     ███████████████████████      N3  Profesionales de terreno: técnico, programa, avance, costo directo de su área
       ███████████████████        N4  Capataz y bodeguero: su frente, su semana o su bodega; sin $ salvo el trato de su cuadrilla
         ███████████████          N5  Maestros, ayudantes y personal de subcontratos: su tarea de hoy y cómo hacerla seguro
 ─────────────────────────────────────────────────────────────────────────────────────
 SEGURIDAD: llega completa a todos los niveles (no se recorta)
 DATOS PERSONALES: solo quien los necesita para su función, sin importar el nivel
```

Relación con Hendrickson: N1 ≈ Directores, N2-N3 ≈ Administradores, N4 ≈ Supervisores. N5 es mío.

---

## 3. Fichas de cada cargo

Cada ficha dice qué hace el cargo, su nivel, qué información necesita y qué información no necesita.

### Mandante — N1 (de su empresa)
- **Qué hace:** es dueño del proyecto, financia y define alcance, plazo y calidad. Delega la construcción en la constructora mediante un contrato (libro, p. 81-82) **[Seguro]**.
- **Necesita:** avance físico y financiero del contrato, estados de pago, programa maestro, calidad, incidentes graves, cambios de proyecto y su costo.
- **No necesita:** costos internos de la constructora, su utilidad, sueldos de los trabajadores, montos de los subcontratos (en suma alzada) **[Probable]**.

### ITO (Inspección Técnica de Obra) — lateral, N2 en lo técnico
- **Qué hace:** inspecciona que la obra cumpla planos, especificaciones y normas por encargo del mandante. Es obligatoria en edificios de uso público y otros casos de la OGUC (LGUC art. 143; registro creado por la Ley 20.703) **[Seguro]**.
- **Necesita:** planos y especificaciones vigentes, protocolos de calidad, ensayos, no conformidades, libro de obra, avance para aprobar estados de pago.
- **No necesita:** costos internos ni utilidad de la constructora; datos de RR.HH. **[Probable]**.

### Proyectistas — lateral, solo lo técnico
- **Qué hacen:** arquitecto, calculista y especialistas. Responden consultas (RDI) y emiten revisiones de planos.
- **Necesitan:** consultas técnicas, revisiones, cambios de terreno que afecten su diseño.
- **No necesitan:** costos, programa detallado de cuadrillas, RR.HH. **[Probable]**.

### Gerente de proyecto / construcción — N1 (constructora)
- **Qué hace:** responde ante la empresa por el resultado económico de una o varias obras.
- **Necesita:** todo: presupuesto completo, resultado (margen), flujo de caja, contratos, riesgos.
- **No necesita:** el detalle del día de cada cuadrilla.

### Administrador de obra — N2
- **Qué hace:** máxima autoridad de la constructora en la obra. Responde por plazo, costo, calidad y seguridad; asigna recursos e informa a la gerencia **[Probable]**. Ej.: en una guía de la CDT sobre uso eficiente del agua en obra, el administrador es "el responsable principal de garantizar el cumplimiento de los procedimientos y asignar los recursos necesarios" **[Seguro]**.
- **Necesita:** todo lo de la obra: presupuesto, contratos, subcontratos, estados de pago, programa, avance, personal.
- **Puede no ver:** gastos generales de oficina central y utilidad de la empresa, según la política de cada constructora **[Suposición]**.

### Jefe de oficina técnica — N3
- **Qué hace:** cubicaciones, control de costos, estados de pago, programación, control de documentos y planos, consultas al proyectista, subcontratos. En esa misma guía de la CDT, la oficina técnica es la que registra, documenta y genera informes y estadísticas **[Seguro]**.
- **Necesita:** presupuesto de costo directo, cubicaciones, programa maestro, planos y versiones, contratos de subcontratos, estados de pago.
- **No necesita:** utilidad de la empresa, remuneraciones individuales **[Probable]**.

### Jefe de terreno — N3
- **Qué hace:** dirige la ejecución diaria, coordina capataces y subcontratos, controla avance. En la guía de la CDT es quien supervisa directamente en terreno la implementación de las medidas **[Seguro]**.
- **Necesita:** programa maestro y semanal, avance, planos, rendimientos, dotación, materiales, calidad y seguridad.
- **Acceso (decidido con Martín, 17-dic):** solo cantidades y avance.
  - **Ve:** cantidades, rendimientos y avance físico de sus partidas, los tratos de **todas** las cuadrillas (él los asigna y controla), alcance y avance de los subcontratos.
  - **No ve:** ningún precio de partida ni costo directo en pesos, utilidad, imprevistos, gastos generales, contrato con el mandante, estados de pago ni montos de los subcontratos.
  - **Consecuencia:** las desviaciones de costo las detecta la oficina técnica, que sí ve el costo directo; el jefe de terreno controla en unidades físicas.

### Prevencionista de riesgos — N3 (con acceso total a seguridad)
- **Qué hace:** gestiona la seguridad y salud en el trabajo. Sobre 100 trabajadores es obligatorio un Departamento de Prevención dirigido por un experto; hasta 100, un encargado (DS 44/2024) **[Seguro]**. En obras con subcontratos y más de 50 trabajadores, la empresa principal debe tener un Sistema de Gestión de SST, y sobre 25 un Comité Paritario de Faena (DS 76, arts. 7 y 14) **[Seguro]**.
- **Necesita:** matriz de riesgos, procedimientos, incidentes, dotación por frente, capacitaciones, permisos de trabajo, documentación de subcontratos.
- **No necesita:** presupuesto de la obra (salvo el de prevención) **[Probable]**.

### Encargado de calidad — N3
- **Qué hace:** protocolos de autocontrol, ensayos, no conformidades, entrega de partidas a la ITO.
- **Necesita:** planos y especificaciones, protocolos, ensayos.
- **No necesita:** costos, RR.HH.

### Administrativo de obra (personal) — N3 en datos de personal, N4 en lo demás
- **Qué hace:** contratos de trabajo, asistencia, remuneraciones, finiquitos, documentación laboral de subcontratos. La empresa principal puede exigir a los contratistas que acrediten el pago de sueldos y cotizaciones (Código del Trabajo, art. 183-C) **[Seguro]**.
- **Necesita:** datos personales y remuneraciones (por eso es el único que los ve completos).
- **No necesita:** presupuesto, programa técnico.

### Bodeguero — N4
- **Qué hace:** recepción, almacenamiento, despacho e inventario de materiales y herramientas. Software chileno como iConstruye asigna "responsables por bodega" y registra consumos "por obra y usuario" **[Seguro]**.
- **Ve (decidido con Martín, 16-dic):** solo el stock en bodega, quién pidió qué, y dónde están los insumos dentro de la obra.
- **No ve:** precios, programa de la obra, cubicaciones, avance ni nada de personal.

### Capataz — N4
- **Qué hace:** supervisor de primera línea. Según Serpell y Ureta (1989), sus funciones son la planificación de corto plazo (diaria y semanal), organizar al personal, dirigir y coordinar el trabajo y controlar personal, materiales y equipos. "El capataz es el representante visible, día a día, de la autoridad de la administración del proyecto" **[Seguro]**.
- **Necesita:** programa semanal de su frente, tareas del día, cantidades a ejecutar, rendimiento esperado (en unidades físicas), planos vigentes de su sector, materiales disponibles, asistencia de su cuadrilla, seguridad completa de su frente.
- **No necesita:** presupuesto, precios, utilidad, contratos, montos de subcontratos, sueldos de otros.
- **Tratos (decidido con Martín, 16-dic):** sí ve el valor del trato **de su propia cuadrilla**, porque en muchas obras es él quien lo controla. No ve los tratos de otras cuadrillas ni de otros frentes.

### Jefe de cuadrilla / maestro — N5 (el jefe de cuadrilla, N4-N5)
- **Qué hace:** ejecuta la partida con su cuadrilla.
- **Necesita:** su tarea de hoy, dónde, con quién, cómo (procedimiento), riesgos y EPP, a quién reportar.
- **No necesita:** nada de costos, programa general ni datos de otros trabajadores.

### Ayudante / jornal — N5
- **Necesita:** igual que el maestro, más simple. Dónde ir, qué hacer, qué riesgo tiene y qué EPP usar.
- **Derecho propio:** sus propios datos (asistencia, horas). Con la Ley 21.719, vigente desde el 1-dic-2026, las personas tienen derecho de acceso a sus datos **[Seguro]**.

### Personal de subcontratos (supervisor y trabajadores) — N5 para Alertín
- **Alertín les entrega (decidido con Martín, 16-dic):** solo **seguridad** y su **tarea del día**.
- **Seguridad completa de la obra:** el reglamento especial de la empresa principal les aplica igual que a los trabajadores propios (DS 76, arts. 11-13) **[Seguro]**.
- **Sí pueden reportar:** incidentes, condiciones inseguras y "terminé". Reportar no es lo mismo que ver.
- **No reciben:** nada de la constructora ni de otros subcontratos: programa, planos como documento, avance, costos ni datos de personal. Si la tarea del día necesita un dato del plano (ej. "eje C, nivel 4"), va dentro de la tarea, no como acceso al plano.

---

## 4. Matriz rol × tipo de información

**Leyenda:** **E** = edita / crea. **V** = ve todo. **P** = parcial (solo su frente, su empresa o resumen sin montos). **—** = no ve.

Abreviaturas: MAN mandante, ITO, PRY proyectista, GP gerente de proyecto, AO administrador de obra, OT oficina técnica, JT jefe de terreno, PR prevencionista, CAL calidad, ADM administrativo, BOD bodeguero, CAP capataz, MAE maestro/ayudante, SUB personal de subcontratos (lo que les entrega Alertín).

| Información | MAN | ITO | PRY | GP | AO | OT | JT | PR | CAL | ADM | BOD | CAP | MAE | SUB |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Utilidad, imprevistos, GG oficina central | — | — | — | E | P | — | — | — | — | — | — | — | — | — |
| Presupuesto de costo directo (APU, precios) | — | — | — | V | V | E | — | — | — | — | — | — | — | — |
| Cubicaciones / cantidades | P | V | V | V | V | E | V | — | V | — | — | P | — | — |
| Rendimientos esperados (unidades físicas) | — | — | — | V | V | E | E | — | — | — | — | P | P | — |
| Contrato principal y modificaciones | E | V | — | E | V | V | — | — | — | — | — | — | — | — |
| Subcontratos (montos) | — | — | — | V | E | E | — | — | — | — | — | — | — | — |
| Estados de pago | E | E | — | V | V | E | — | — | — | — | — | — | — | — |
| Tratos / destajos de cuadrilla | — | — | — | V | V | V | E | — | — | V | — | P | P | — |
| Programa maestro (Gantt) | V | V | P | V | E | E | V | V | V | — | — | — | — | — |
| Programa semanal / plan del día | — | P | — | — | V | V | E | V | V | — | — | P | P | P |
| Avance físico | V | V | — | V | V | E | E | V | V | — | — | P | — | — |
| Planos y especificaciones vigentes | V | V | E | V | V | E | V | V | V | — | — | P | P | — |
| Consultas técnicas (RDI) y cambios | V | V | E | V | V | E | E | V | V | — | — | P | — | — |
| Calidad: protocolos, ensayos, no conformidades | V | E | P | V | V | V | V | — | E | — | — | P | — | — |
| **Seguridad: riesgos, procedimientos, alertas** | V | V | — | V | V | V | V | **E** | V | V | **V** | **V** | **V** | **V** |
| Incidentes y accidentes | P | P | — | V | V | — | V | E | — | V | — | P | P | — |
| Libro de obra | E | E | E | V | E | V | V | P | V | — | — | — | — | — |
| Bodega: stock, quién pidió qué, ubicación de insumos en obra | — | — | — | — | V | V | V | — | — | — | E | P | — | — |
| Dotación y asistencia | P | — | — | V | V | V | V | V | — | E | — | P | P | — |
| Remuneraciones y contratos de trabajo | — | — | — | P | P | — | — | — | — | E | — | — | P | — |
| Datos sensibles (licencias médicas, salud) | — | — | — | — | — | — | — | P | — | E | — | — | P | — |

Lectura de las celdas que pueden sorprender:
- **MAE en remuneraciones y datos sensibles = P:** solo **sus propios** datos.
- **CAP en tratos = P:** solo el trato de su propia cuadrilla (decidido 16-dic).
- **MAE en tratos = P:** solo lo que le corresponde a él, no el total de la cuadrilla **[Suposición]**.
- **PR en datos sensibles = P:** solo lo necesario para gestionar un accidente o una restricción médica, no el diagnóstico **[Suposición]**.
- **SUB:** solo seguridad y su tarea del día (plan del día = P). Todo lo demás "—" (decidido 16-dic). Igual pueden **reportar** incidentes; reportar no es ver.
- **BOD:** solo la fila de bodega y seguridad (decidido 16-dic).
- **Seguridad:** es la única fila sin "—" en los cargos de terreno. Es intencional.

---

## 5. Casos reales: cómo lo resuelve el software de obra

| Software | Cómo controla el acceso | Qué le copiamos |
|---|---|---|
| **Procore** | Cada herramienta (ej. Presupuesto) tiene cuatro niveles: None, Read Only, Standard y Admin. Hay "granular permissions" para tareas específicas y plantillas de permisos por cargo **[Seguro]** | Permiso = **herramienta × nivel**, y plantillas por cargo en vez de configurar persona por persona |
| **Autodesk Build (Cost Management)** | Por módulo: No Access, View All, Collaborate y Full Control. Se asigna a miembros, empresas o roles. "No Access" es para "external parties who shouldn't see project finances" **[Seguro]** | Permisos asignables por **empresa** además de por cargo; los externos no ven finanzas por defecto |
| **Oracle Aconex** | Lo que subes lo ve tu organización; nadie de afuera lo ve hasta que lo transmites. Existen documentos y correos "confidenciales" que solo ven los destinatarios **[Seguro]** | **Frontera por empresa** por defecto, y una marca de "confidencial" para casos puntuales |
| **iConstruye (Chile)** | Responsables asignados por bodega; trazabilidad de consumos por obra y usuario; la gente de terreno pide materiales desde el celular **[Seguro]** | Alcance por **lugar** (bodega, frente) y registro de quién pidió qué |
| **ISO 19650-5 (gestión de información BIM con criterio de seguridad)** | Protege la información comercialmente sensible y limita el acceso al detalle de activos sensibles, con responsables claros **[Seguro]** | El principio general: la información sensible se comparte en forma **proporcional** y con un responsable |

Lo común a los cuatro: **nadie configura permisos persona por persona**. Se define un set por cargo, se limita por empresa y por lugar, y se deja registro.

---

## 6. Cómo se aplica a Alertín

### 6.1 Modelo de datos propuesto

Cada dato que Alertín puede decir lleva dos etiquetas:

**Clase de información**

| Clase | Qué es | Regla |
|---|---|---|
| C0 Seguridad | Riesgos, alertas, procedimientos, emergencias | Se entrega a **todos** los que estén en ese frente |
| C1 Operación del día | Tarea, ubicación, cuadrilla, materiales listos | Desde N5 |
| C2 Técnico | Planos, cantidades, rendimientos, programa semanal | Desde N4 |
| C3 Gestión | Programa maestro, avance global, subcontratos sin montos | Desde N3 |
| C4 Comercial | Presupuesto, precios, contratos, estados de pago, utilidad | N1-N2 (y OT) |
| C5 Personal | Remuneraciones, licencias, datos de salud | Solo el dueño del dato y el cargo que lo gestiona |

**Alcance:** empresa → obra → frente o sector → cuadrilla → persona.

**Regla de Alertín:** responde si (clase permitida para el cargo) **y** (el alcance del dato está dentro del alcance del usuario). Excepciones: C0 siempre pasa; C5 solo por necesidad; el trato de una cuadrilla es C4 pero con alcance "cuadrilla", así que lo ve el capataz de esa cuadrilla y nadie más en su nivel.

### 6.2 Cómo se implementa sin que se escape información

1. **Filtrar antes del modelo de lenguaje, no después.** Si al agente de voz le pasas todo el presupuesto y le dices "no se lo cuentes al capataz", tarde o temprano lo va a decir (una pregunta ingeniosa basta). El contexto que recibe el agente debe contener **solo** lo que el cargo puede ver **[Probable]**. Es la diferencia entre una puerta con llave y un cartel que dice "no pasar".
2. **Identificar al usuario antes de responder.** La credencial (tarjeta física o teléfono) define cargo, cuadrilla y frente. Ver la sección 6.5.
3. **Respuesta ante una pregunta fuera de nivel:** Alertín no inventa ni da pistas. Ej.: "Eso no lo manejo para tu cargo. Pregúntale al jefe de terreno." Sin confirmar si el dato existe ni cuánto es.
4. **Registrar las preguntas rechazadas.** Si muchos capataces preguntan lo mismo, quizás es información que sí necesitan (como hace iConstruye con la trazabilidad por usuario).
5. **El audífono a una oreja ayuda a la privacidad:** lo que Alertín le dice al capataz no lo escucha toda la cuadrilla. Pero lo que **el usuario** dice en voz alta sí se escucha; no pedir datos personales por voz.
6. **Lo que Alertín recibe es distinto de lo que entrega.** Cualquiera puede **reportar** (un avance, un incidente, un faltante). Quién **ve** ese reporte depende de la matriz.

### 6.3 Qué puede contar Alertín a cada cargo

| Cargo | Alertín le puede decir | Alertín NO le dice | Alertín recibe de él (reportes) |
|---|---|---|---|
| **Ayudante / jornal** | Su tarea de hoy y dónde; con quién trabaja; procedimiento seguro y EPP; alertas de seguridad; a quién avisar; sus propias horas | Nada de costos, programa general ni datos de otros | Incidentes, condiciones inseguras, "terminé" |
| **Maestro / jefe de cuadrilla** | Lo anterior + cantidades de su tarea (ej. "hoy 12 m² de muro"); plano vigente de su sector y su revisión; materiales listos en bodega | Precios, valor de tratos ajenos, sueldos de otros, programa general | Avance de su tarea, faltantes, dudas técnicas |
| **Capataz** | Programa semanal de su frente; tareas por cuadrilla; meta de avance en % y en unidades; rendimiento esperado; valor del trato de su cuadrilla y cuánto lleva ganado según el avance; asistencia de su cuadrilla; estado de sus pedidos a bodega; permisos de trabajo vigentes; todas las alertas de seguridad del frente | Presupuesto, precios unitarios, utilidad, contratos, montos de subcontratos, tratos de otras cuadrillas, multas, conflictos con el mandante, sueldos | Avance diario, incidentes, consultas técnicas, pedidos de material, **lo que escuche por radio (demo)** |
| **Bodeguero** | Stock en bodega, quién pidió qué y cuándo, dónde están los insumos en la obra, stock bajo mínimo | Precios, presupuesto, programa, avance, personal | Recepciones, despachos, movimientos de insumos dentro de la obra |
| **Personal de subcontratos** | Su tarea del día y todas las alertas de seguridad de la obra | Todo lo demás: programa, planos como documento, avance, costos, datos de la constructora y de otros subcontratos | Incidentes, condiciones inseguras, "terminé" |
| **Prevencionista** | Todos los incidentes y reportes de seguridad, dotación por frente, permisos de trabajo | Presupuesto y contratos | Inspecciones, observaciones |
| **Jefe de terreno** | Resumen del día: avance vs programa, atrasos, incidentes, faltantes, consultas abiertas; cantidades y rendimientos; tratos de todas las cuadrillas | Cualquier precio o costo en pesos de las partidas, utilidad, gastos generales, contrato con el mandante, estados de pago, montos de subcontratos | Instrucciones que Alertín reparte a capataces |
| **Administrador de obra y arriba** | Todo lo de la obra (mejor por la app que por voz) | — | — |

### 6.4 Para la hackathon (18-20 dic)

Con tres cargos basta para mostrar el concepto **[Suposición]**:
1. **Maestro:** pregunta "¿qué hago hoy?" y Alertín le responde su tarea y su riesgo.
2. **Capataz:** pregunta "¿cuánto cuesta esta partida?" y Alertín se niega con educación y lo deriva. Es el momento más claro de la demo.
3. **Jefe de terreno:** recibe en la app o en el reporte el resumen de lo que reportaron los otros dos (y lo que Alertín escuchó por radio).

### 6.5 Identificar al usuario: teléfono con NFC y tarjeta física

Martín pidió (16-dic) que cada usuario tenga un perfil único e intransferible, que se pueda usar el NFC del teléfono personal o una tarjeta física con perfil asignado, y que el sistema detecte y bloquee los usos indebidos.

**Lo que encontré y que cambia el plan:**

- **[Seguro]** El RC522 no puede hablar con un teléfono. La librería MFRC522 que usan dice en su README: "Communication with smart phone, not supported by hardware" y "Card emulation, not supported by hardware". Solo maneja MIFARE Classic (cifrado Crypto1).
- **[Seguro]** Un Android que emula una tarjeta (HCE) entrega un UID aleatorio en cada toque, así que leer el UID del teléfono no sirve para identificar a nadie. La identificación va por un intercambio de comandos APDU (ISO-DEP, ISO 14443-4) que empieza con un SELECT AID. Android además puede exigir que el teléfono esté desbloqueado (`requireDeviceUnlock`).
- **[Seguro]** El PN532 sí conversa con Android HCE: la librería de Adafruit hace `inListPassiveTarget` y luego `inDataExchange` con el SELECT AID. Para el camino C hay que cambiar el RC522 por un PN532.
- **[Seguro]** En iPhone, la emulación de tarjeta (HCE) solo existe en la Unión Europea (iOS 17.4) y, desde iOS 18.1, en Australia, Brasil, Canadá, Japón, Nueva Zelanda, Reino Unido y EE.UU. Chile no está, y además exige un acuerdo con Apple.
- **[Seguro]** Lo que sí hace cualquier iPhone XS o más nuevo es leer en segundo plano un sticker NFC con una URL, sin app (pide desbloquear). Android lo hace con el navegador o con Web NFC en Chrome (solo NDEF, solo HTTPS, con la página abierta y el teléfono desbloqueado).
- **[Seguro]** MIFARE Classic está roto: una tarjeta se puede clonar en segundos. NXP recomienda migrar a DESFire EV1 o superior, o MIFARE Plus. Para la demo da lo mismo; para una obra real, no.

**Conclusión:** el teléfono no se acerca al módulo para que el módulo lo lea; es al revés. El teléfono lee un sticker pegado en el módulo y la vinculación la hace el servidor.

**Tres caminos:**

| Camino | Cómo funciona | Android | iPhone en Chile | Hardware | ¿Demo del 18? |
|---|---|---|---|---|---|
| **A. Tarjeta física** | El RC522 lee el UID de la tarjeta; el ESP32 busca el UID en su tabla y carga el perfil (cargo, cuadrilla, frente) | n/a | n/a | El que ya tienen | **Sí** |
| **B. Teléfono lee el sticker** | El módulo lleva un sticker NTAG213/215 con una URL propia (ej. `.../m/07`). El usuario toca el sticker, se abre la página con su sesión iniciada y el servidor anota "módulo 07 = usuario X". El ESP32 consulta al servidor por WiFi y carga el perfil | Sí | Sí, sin app | Stickers NTAG + servidor + WiFi | **No:** no hay stickers (17-dic) |
| **C. App Android con HCE** | La app responde al SELECT AID con una firma hecha con una llave guardada en el Android Keystore, protegida con huella. El lector verifica la firma | Sí | No | Cambiar RC522 por PN532 | No, después |

**Decisión para la demo del 18 (con Martín, 17-dic):**
- **Va el camino A:** tarjeta física con el RC522 que ya tienen. No hay stickers NFC, así que el camino B no entra.
- **El servidor es un notebook.** Para identificar al usuario no hace falta: la tabla UID → perfil puede vivir en el ESP32. El notebook sirve para el reporte y el resumen del jefe de terreno **[Probable]**.
- **Prioridad después:** en obra se usa más Android, así que el camino C (app Android con HCE + PN532) pasa a ser el principal para teléfonos. Los que tengan iPhone siguen con tarjeta, o con el camino B cuando haya stickers.

**Mejoras para después del hackathon:**
- Camino B con **NTAG 424 DNA** (URL dinámica firmada en cada toque, función SUN). Prueba que el teléfono estuvo físicamente frente al módulo y no que alguien copió la URL **[Probable]**.
- Tarjetas **DESFire EV2/EV3** en vez de MIFARE Classic, con lector que las soporte (PN532 u otro).

**Detección y bloqueo de usos indebidos (vale para los tres caminos):**
- El mismo perfil activo en dos módulos a la vez: se bloquea el segundo y se avisa al prevencionista o al administrativo.
- Uso fuera del turno o fuera de la obra asignada: se pide confirmación o se bloquea.
- Lista de bloqueo para tarjetas perdidas o trabajadores desvinculados (el administrativo la mantiene).
- Varios intentos fallidos seguidos en un módulo: el módulo se bloquea unos minutos.
- **[Suposición]** Para la demo basta con mostrar el primer caso (dos módulos, mismo perfil) con una tabla en el ESP32.

**Datos personales:** el registro de quién usó qué módulo y cuándo es un dato personal (Ley 21.719). Se guarda solo lo necesario para seguridad y asistencia, y lo ve el administrativo y el prevencionista, no el resto de la obra **[Probable]**.

---

## 7. Supuestos que hice

- **[Decidido con Martín]** Edificación en altura, estructura contractual tradicional (Fig. 3.6), contrato a suma alzada.
- **[Probable]** Organización semipura de la constructora (Fig. 3.13), con administrador de obra y equipo propio en terreno.
- **[Decidido con Martín]** El jefe de terreno ve cantidades, avance y los tratos de todas las cuadrillas, pero ningún precio de partida.
- **[Decidido con Martín]** El bodeguero solo ve stock, quién pidió qué y dónde están los insumos.
- **[Decidido con Martín]** El personal de subcontratos solo recibe seguridad y su tarea del día.
- **[Decidido con Martín]** Identificación por NFC del teléfono personal o por tarjeta física con perfil asignado (ver 6.5).
- **[Seguro, decidido con Martín]** El capataz ve el trato de su propia cuadrilla y ningún otro.
- **[Probable]** El mandante no ve los costos internos de la constructora en suma alzada; sí los vería en un contrato por administración o a costo más honorarios.
- **[Probable]** Los nombres de cargos (administrador de obra, jefe de terreno, oficina técnica, capataz) son los usados en Chile; varían por empresa (ej. "jefe de obra" en vez de "administrador de obra").
- **[Suposición]** Alertín lo usan principalmente N4 y N5; N1-N3 usan la app.

---

## 8. Preguntas para que resolvamos juntos

**Resueltas:**
- Tipo de obra: edificación en altura a suma alzada (16-dic).
- Tratos: el capataz ve solo el de su cuadrilla (16-dic).
- Subcontratos: solo seguridad y tarea del día (16-dic).
- Bodeguero: solo stock, quién pidió qué y ubicación de insumos (16-dic).
- Identificación: teléfono personal con NFC y tarjetas físicas con perfil asignado (16-dic). La investigación está en la sección 6.5.
- Jefe de terreno: solo cantidades y avance, más los tratos de todas las cuadrillas; ningún precio de partida (17-dic).

- Demo del 18: va con tarjeta física y RC522 (camino A); no hay stickers NFC; el servidor es un notebook (17-dic).
- Teléfonos en obra: se usa más Android, así que el camino C es la prioridad después del hackathon (17-dic).

**Abiertas:** ninguna.

---

## Fuentes

**Libro (fotos de las páginas citadas)**
- De Solminihac, H. y Thenoux, G. *Procesos y técnicas de construcción*. Cap. 3 "Elementos de la gestión de proyectos", pp. 80-87 (Figs. 3.4-3.13, citando a Hendrickson 1989 y Albala 1986). Cap. 5, p. 163, Fig. 5.12 "Etapas en el estudio de un presupuesto".

**Roles en obra (Chile)**
- Serpell, A. y Ureta, A. (1989). "Selección y capacitación de los capataces en la construcción". *Revista Ingeniería de Construcción*, N°7, PUC. https://ojs.uc.cl/index.php/ric/article/download/30727/23913/76813
- CDT, "Anexo 1: Recomendación de estructura de responsabilidades", guía de uso eficiente del agua en obra (define responsabilidades de administrador de obra, jefe de terreno, oficina técnica y prevención). https://www.cdt.cl/wp-content/uploads/2024/01/Anexo-1_-Recomendacion-de-estructura-de-responsabilidades-1.pdf
- MINVU, minuta explicativa del reglamento de ITO (LGUC art. 143, Ley 20.703). https://participacionciudadana.minvu.cl/sites/default/files/1_minuta_explicativa_ito.pdf

**Normativa**
- DS 76 (reglamento del art. 66 bis Ley 16.744): Sistema de Gestión SST sobre 50 trabajadores (art. 7), Reglamento Especial para contratistas (arts. 11-13), Comité Paritario de Faena sobre 25 (art. 14), Departamento de Prevención de Faena sobre 100 (art. 26). https://ist.cl/wp-content/uploads/2016/07/reglamento_76.pdf
- DS 44/2024, presentación de la Subsecretaría de Previsión Social (obligación de informar, Departamento de Prevención sobre 100 trabajadores). https://previsionsocial.gob.cl/wp-content/uploads/2025/02/PPT-DS-44-06-FEB-2025_Final.pdf
- Dirección del Trabajo, derecho de información del trabajador sobre riesgos (DS 44, art. 15). https://dt.gob.cl/portal/1628/w3-article-127530.html
- Código del Trabajo, art. 183-C (derecho de la empresa principal a ser informada del cumplimiento laboral de contratistas). https://iura.cl/ct/183-c
- Ley 21.719 de protección de datos personales, vigente desde el 1-dic-2026. https://www.diarioconstitucional.cl/2026/06/12/la-ley-21-719-entra-en-vigor-el-1-de-diciembre-y-expone-vacios-en-regulacion-de-pequenas-empresas/

**Software de obra**
- Procore, permisos de la herramienta Budget. https://support.procore.com/products/online/user-guide/project-level/budget/permissions
- Autodesk Build, Cost Management Permissions. https://help.autodesk.com/cloudhelp/ENU/Build-Cost/files/setup-cost/manage-settings/Cost_Permission_Management.html
- Oracle Aconex, "Who can see my mail and documents?". https://help.aconex.com/mail/who-can-see-my-mail-and-documents/
- iConstruye, brochure Gestión de Bodega. https://info.iconstruye.com/hubfs/Brochure%20-%20ICONSTRUYE%20-%20Gesti%C3%B3n%20de%20Bodega.pdf
- Centre for Digital Built Britain, ISO 19650-5 y enfoque "security-minded". https://www.cdbb.cam.ac.uk/AboutDBB/Security

**Identificación por NFC (sección 6.5)**
- Android Developers, Host-based card emulation (UID aleatorio, SELECT AID, ISO-DEP, `requireDeviceUnlock`). https://developer.android.com/develop/connectivity/nfc/hce
- Librería MFRC522 para Arduino, README (sin comunicación con teléfonos ni emulación de tarjeta). https://github.com/miguelbalboa/rfid
- Librería Adafruit PN532 (intercambio APDU con Android HCE). https://github.com/adafruit/Adafruit-PN532
- Apple, NFC & SE Platform (países donde un iPhone puede emular tarjetas). https://developer.apple.com/support/nfc-se-platform/
- Apple, lectura de tags NFC en segundo plano en iPhone. https://developer.apple.com/documentation/corenfc/adding-support-for-background-tag-reading
- Chrome for Developers, Web NFC (solo NDEF, HTTPS, página visible). https://developer.chrome.com/docs/capabilities/nfc
- Wikipedia, MIFARE (seguridad de MIFARE Classic y recomendación de migrar a DESFire). https://en.wikipedia.org/wiki/MIFARE
