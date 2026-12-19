# Alertín · Mercado, competencia y propuesta de valor en Chile y LatAm · 27-nov-2026

**Autor:** Investigación asistida por IA (borrador interno, no sale sin revisión de una persona)
**Sirve a:** equipo Alertín: qué promete Alertín, narrativa y track del Hack CChC 2026 (18-20 dic), precio de un piloto con socias CChC, qué no decir y posibles alianzas (ObraLink, Spybee).
**Base previa:** un research de mercado BIM del 19-oct-2026, no incluido en este repo (precios de Forma Build, Fieldwire, Catenda, Kranio, iConstruye; IA en construcción global). Este informe investiga solo el delta para Alertín.

**Convención.** `[V]` = leído en la fuente (indico si fue la página, el PDF o solo un extracto). `[I]` = inferido, secundario o de una sola fuente sin confirmar. Niveles: T1 primaria (ley, estadística oficial, doc del proveedor sobre sí mismo), T2 prensa/consultora, T3 social/audio. Fecha de lectura: 27-nov-2026 salvo que diga otra cosa. Conversiones a CLP con UF 41.183,94 y USD 981,65 (19-oct-2026, research BIM) [I].

---

## 0. Titulares

1. **En Chile ya existe un Alertín parcial, y lo financian dos socios de la CChC.** ObraLink (Santiago, 2019) monta un robot de captura (*cibot*) en la grúa torre, mide avance de hormigón, moldaje y armaduras contra el modelo BIM, «controla la mano de obra para calcular rendimientos» y predice el hormigón de la semana; opera en Chile, Perú y México, levantó más de USD 6,1 M con Cemex Ventures, **Echeverría Izquierdo** y Polpaico, y declara clientes como Boetsch y Echeverría Izquierdo [V, PDF ObraLink en Camacol, 23-jul-2026] [1]. Alertín no puede presentarse como «el primero que pone ojos en la obra».
2. **El otro competidor directo es colombiano y ya dice estar activo en Chile:** Spybee junta drones, 360°, time-lapse y WhatsApp en un gemelo «alineado a BIM y programa» con agentes de IA que avisan atrasos, y vende «el resultado, no el software» compitiendo contra el costo de un ingeniero de terreno [V, informe Zacua/Leonard-VINCI 2026, p. 40] [2]. Es casi literalmente la frase de Alertín.
3. **El dolor de seguridad es medible y alto:** construcción tuvo **2,7 accidentes por 100 relaciones laborales protegidas en 2025** (mutualidades; promedio 2,4), **6,3 fallecidos por 100.000** (promedio 3,3) y **24,6 días perdidos por accidente** (promedio 20,3) [V, SUSESO «Principales estadísticas SST 2025», PDF] [3]. La tasa bajó de 3,9 en 2021: el argumento es la mortalidad y la severidad, no la frecuencia.
4. **El dolor de productividad tiene un KPI oficial del gremio:** el IPLC 2025 (Observatorio de Productividad CChC + CDT) midió **0,26 m²/persona-día** en 74 edificios; las obras **con BIM** midieron 0,29 contra 0,24 sin BIM [V, nota de la presentación del 4-dic-2025, T2] [4]. **Advertencia de comparabilidad (verificador, 27-nov-2026): no usar el «+8 % desde 2020» en el pitch.** El 0,24 de 2020 (Matrix/CNP) contaba «personal directo e indirecto de la obra, sin considerar subcontratos» (CNP 2020, p. 62, nota 79) y el 0,26 del IPLC 2025 sí incluye subcontratos (Manual IPLC, p. 12); la muestra también es otra (49 obras de 15 empresas contra 74 de 25). El +8 % es el titular del gremio, no una serie homogénea; si se necesita una variación, la más comparable es la de las 7 empresas que están en ambas mediciones (0,24 → 0,28, +17 %, también T2). Detalle en `conocimiento/fichas/industria-chile/productividad-construccion-chile.md`. Alertín debería medir exactamente ese indicador (HH por m² por partida), porque es el que la CChC ya reconoce.
5. **Lo que una constructora paga primero es lo que toca el estado de pago o el plazo.** ObraLink declara USD 200.000 de ahorro por proyecto al año, 5-10 % menos plazo en obra gruesa y retorno de 8-10× sobre su costo [V, cifras del propio proveedor, T1 sobre sí mismo, no auditadas] [1]. De ahí se infiere que cobra del orden de **USD 20.000-25.000 por obra al año (≈ UF 40-50/mes)** [I]. Ese es el techo de referencia para Alertín en Chile.
6. **Asistencia y bodega ya tienen dueño y API; Alertín debe leerlas, no reemplazarlas.** Buk expone API con token y endpoints de marcaciones, inasistencias y turnos [V extracto de spec OpenAPI en apis.io, T2] [5]; GeoVictoria documenta su API GV3 [V, PDF en wiki.geovictoria.com, 2021] [6]; iConstruye declara API solo en Subcontratos (EP hacia el ERP) y no publica docs de bodega [V, brochure] [7].
7. **Humo para el piloto:** el «agente que controla cualquier máquina o robot», sismo, y detección de EPP por cámara como producto principal (doctrina de la Dirección del Trabajo sobre cámaras + riesgo de falsos positivos + oferta global madura) [I, ver §5].

---

## 1. Qué usan hoy las constructoras chilenas

| Capa | Herramientas dominantes en Chile | API utilizable por Alertín | Fuente |
|---|---|---|---|
| Abastecimiento, OC, bodega, subcontratos, EP | **iConstruye** (autodeclara que «70 % de las grandes constructoras cotizan en iConstruye»). Módulo de bodega: inventario por obra, recepción contra OC, consumos y traspasos entre obras, varias bodegas por obra | **Parcial.** API declarada en Subcontratos («integrar a tu ERP toda la información de los contratos y estados de pago»). Bodega: sin documentación pública de endpoints | [V brochure Bodega y Subcontratos] [7][8]; 70 %: [V extracto, research BIM 19-oct] |
| Gestión de obra internacional | **Procore** (casos chilenos publicados: Edificar, entre otros; responsable LatAm con foco en Chile), **Autodesk Forma Build** (ex ACC desde mar-2026), **Dalux** (lo usa un prospecto), **Aconex** (megaproyectos e infraestructura) | Procore: API REST pública. Forma/ACC: APS (Model Derivative se cobra por token). Dalux y Aconex: tienen API según sus proveedores, no verificado en esta ronda | Procore casos y página API [V títulos/extracto] [9]; Forma y APS [V research BIM 19-oct]; Dalux/Aconex [I] |
| Gestión de obra local para pymes | **Kranio** (CLP 400.000/año 1 obra), **Foco en Obra** (calidad, postventa, SST; módulo **Foco PrevenIA** con IA que clasifica hallazgos por riesgo SIF y genera evidencia para DS 44; integra Talana y Buk), ObraX, Construit, SICO | Sin API pública verificada | Kranio [V research BIM]; Foco PrevenIA [V nota 16-oct-2026] [10]; integración Buk/Talana [I, extracto] [11] |
| Inmobiliario (ventas, postventa) | **PlanOK** (más de 240-250 clientes en Chile, Perú, Colombia, México; foco inmobiliario más que obra) | No se encontró API pública | [I, avisos de empleo de PlanOK] [11] |
| Asistencia y RR.HH. | **Buk**, **GeoVictoria**, **Talana** (relojes biométricos, app, QR; turnos y horas extra; Ley 40 horas) | Buk: **sí** (API key desde «Accesos API»; endpoints de marcaciones/clockings, inasistencias, turnos). GeoVictoria: **sí** (API GV3 documentada). Talana: «ofrece API para integraciones», sin docs públicas | Buk [V brochure Rindegastos + spec en apis.io, T2] [5]; GeoVictoria [V PDF API-GV3] [6]; Talana [I] [12] |
| Programa y control | **Excel**, MS Project, Primavera en infraestructura | Archivos | [I] |
| Avance automático con visión | **ObraLink** (Chile), OpenSpace y Buildots (globales, megaproyectos) | ObraLink: no se encontró API pública. OpenSpace tiene Track API | [V] [1]; OpenSpace [V research BIM] |

**Lectura para Alertín [I].** La obra chilena ya tiene datos digitales en tres silos con API (asistencia en Buk/GeoVictoria, EP en iConstruye/Procore, modelo en Forma/Dalux) y un silo sin digitalizar: **qué se construyó hoy, dónde y con cuántas horas**. Solo 1 de cada 4 empresas controla avance y calidad con tecnología (17 % entre contratistas) [I, cifra del ITD de CDT/PMG citada por iConstruye; no leí el original, research BIM 19-oct]. Alertín agrega valor si cruza esos silos; no si reemplaza a cualquiera de ellos.

---

## 2. Startups y ofertas de IA en obra

### 2.1 Chile

| Quién | Qué hace | Tracción / precio | Relación con Alertín | Fuente |
|---|---|---|---|---|
| **ObraLink** | Cibot en grúa torre (sin obra civil), avance de hormigón/moldaje/armaduras contra BIM web, acabados en BIM, rendimientos de mano de obra, madurez del hormigón por cámara térmica o sensor LoRa (Rsense), predicción semanal de hormigón («plan 100 m³, IA 58, real 59», semana del 8-jun-2026), asistente «Linkbot» en beta. Patente INAPI 2018-002477 y USPTO US 12,181,430 B2 | > USD 6,1 M invertidos (Cemex Ventures, Echeverría Izquierdo, Polpaico, Carao, M10, Magical). Chile, México (2025), Perú (2026). Precio no publicado | **Competidor directo** en avance y HH. Posible socio: Alertín como capa de agente que consume su dato | [V PDF] [1] |
| **Foco en Obra** | Gestión de obra, calidad, postventa; **PrevenIA** clasifica hallazgos SST con imagen y proyecta precursores SIF; 68.000 muestras analizadas en septiembre | Presentado en la II Semana SSL de la CChC (oct-2026) | Competidor en seguridad documental | [V] [10] |
| **SafetyMind** | Visión artificial sobre cámaras existentes para seguridad industrial; acelerada por Aster (Escondida/BHP); Chile, Perú, Colombia, México | Foco minería; construcción solo como posibilidad | Referente técnico de CV de seguridad | [I, prensa] [13] |
| **Kranio, ObraX** | Bitácora, personal, bodega, EP para pymes | CLP 33.000-229.000/mes | Piso de precio local sin IA de campo | [V research BIM] |
| **Equipo ganador Hack CChC 2025 «Seguridad sin Papeleo»** | Solución de reducción de papeleo SST; presentada por la CChC en la Semana SSL (6-oct-2026). Según el webinar del 26-nov, el equipo es **Codecookers** (estudiantes de 2.º año) y hoy está en piloto en obra | Premio 2025: 1.º $3.000.000, 2 menciones de $1.000.000 y hasta $10.000.000 para pilotos | Muestra que la CChC sí lleva ganadores a obra | Hack y premios [V luma] [14]; presentación [V SUSESO] [15]; nombre Codecookers [I, **solo audio** del webinar, minuta Notion `424a6b94…`; no se encontró en ninguna fuente escrita] |
| **Hackathon OpenAI en la CChC (23-25 ago-2024)** | Primer evento de OpenAI en LatAm, en la sede de la CChC | Ganó el equipo del Poder Judicial (justicia, no construcción) | No es un precedente de IA en obra | [I, columna DF Lab y Chócale] [16] |
| **Aceleradora Construir Innovando (CChC)** | Lanzada fines de jul-2026 con ChileGlobal Ventures; «Master Cases», mentorías, piloto real y vitrina en Edifica | No encontré lista de seleccionadas | Canal natural post-Hack para Alertín | [I, prensa] [17] |
| **REVI (CChC + CENIA)** | IA para revisión de permisos en DOM, reduce hasta 50 % los tiempos | — | Muestra que la CChC ya invierte en IA propia | [I, titular Pauta 28-ago-2026] [18] |

### 2.2 LatAm

| Quién | País | Qué hace | Tracción / precio | Fuente |
|---|---|---|---|---|
| **Spybee** | Colombia (activo en México, Perú, Guatemala y **Chile**) | Drones + 360° + time-lapse + WhatsApp → gemelo alineado a BIM y programa; agentes que marcan atrasos antes de la ruta crítica; «digital engineers» que despliegan la tecnología; dice 40 % menos tiempo de PM en reportes | Primera inversión LatAm de Leonard (VINCI); 21+ proyectos de Vina Group. Precio no publicado | [V informe Zacua/Leonard p. 40] [2]; Spybee 3.0 con IA en terreno [I, Portafolio] [19] |
| **Lebane** | Argentina / México | «Billetera de la obra»: pagos, avance consultable por WhatsApp con IA entrenada con datos de la desarrolladora | Seed USD 4 M (feb-2026, Atlántico + Zacua); de 14 clientes (Q1-2024) a 319 (Q1-2026); ARR ~USD 1 M según prensa | Clientes [V informe Zacua p. 41, dato interno de Lebane]; ronda [V varias notas] [20]; ARR [I] |
| **obralink.io** | Uruguay (otra empresa, mismo nombre) | Bitácora por voz con IA | USD 30/mes | [V research BIM] |
| Brasil | — | 1.232 construtechs/proptechs mapeadas en 2025; 29 usan IA (gestión de faena, visión computacional); uso de IA en el sector sube de 15 % (2023) a 38 % (2025) según Termômetro Falconi. **No encontré** una startup brasileña cuyo producto central sea cámara + IA en faena | [I, blog de Senior y prensa, T2/T3] [21] |
| México | — | Mango (finanzas de obra, USD 6 M), Lebane; ninguna de visión en obra encontrada | [I] [19] |

**Mapa del ecosistema [V, informe Zacua/Leonard 2026]** [2]: construcción LatAm USD 709.000 M; 250+ startups mapeadas; «70 % de los contratistas y desarrolladores entregan tarde» (cita McKinsey, T2 de segunda mano); informalidad laboral 40-60 % en Brasil, Colombia y México; Chile es «el mercado más estructurado» con mercado de construcción de USD 17.000 M (2025) y la CChC como «el puente industria-startup más organizado de la región». PM y monitoreo de sitio es «la capa más saturada del stack»; visión computacional es «la capa emergente».

---

## 3. Dolores cuantificados para el pitch

| Dato | Valor | Marca y fuente | Uso en pitch |
|---|---|---|---|
| Tasa de accidentabilidad construcción (mutualidades) | 3,9 (2021) → 3,6 → 3,1 → 2,8 → **2,7 (2025)** por 100 relaciones laborales protegidas; promedio 2,4 | [V T1, SUSESO SST 2025, p. 42; página corregida por el verificador el 27-nov-2026, antes decía 41] [3] | Construcción sigue sobre el promedio, pero mejora: no decir «la accidentabilidad sube» |
| Mortalidad laboral construcción | **6,3 por 100.000** personas protegidas (2025), subió desde 5,3 (2024); total 3,3 | [V T1, SUSESO p. 52; página corregida por el verificador el 27-nov-2026, antes decía 51] [3] | Sí: «construcción mata casi el doble que el promedio». **Ojo con la serie:** desde este informe SUSESO calcula la mortalidad sobre personas protegidas (antes, relaciones laborales) y por año del accidente (antes, año de la muerte); la serie 2021-2025 «no es directamente comparable» con los informes anteriores (notas de las pp. 49 y 52). No empalmar con cifras de 2020 o anteriores |
| Días perdidos por accidente | **24,6** (2025) vs 20,3 promedio | [V T1, SUSESO p. 35; página corregida por el verificador el 27-nov-2026, antes decía 34] [3] | Severidad |
| Fallecidos en construcción 2021-2025 | **188** (2.º sector tras transporte, 272) | [I T2, Emol 21-oct-2026 citando informe ISP] [22] | Citar como «según el ISP» |
| Productividad edificación en altura | **0,26 m²/persona-día** (IPLC 2025, 74 obras de 25 empresas); con BIM 0,29, sin BIM 0,24; con métodos modernos 0,27 vs 0,22. **El «+8 % vs 2020» que publica el gremio no es comparable** (el 0,24 de 2020 excluía subcontratos y el 0,26 de 2025 los incluye; muestras distintas): no usarlo en el pitch | [V T2, nota CPI de la presentación CChC/CDT del 4-dic-2025] [4] | El KPI que Alertín mide en vivo |
| Benchmark internacional | Chile 0,24 vs 0,37 m²/persona-día en muestra internacional (Matrix 2020, 98 obras) | [I, extracto] [23] | «Hacemos 35 % menos m² por persona-día» [I, cálculo propio] |
| Brecha de productividad sectorial con OCDE | de 43 a 52 puntos porcentuales (2009-2018) | [I, CNEP resumen ejecutivo 2020, extracto] [23] | Dato viejo: usar con año |
| Tiempo desperdiciado en obra | ~20 % del tiempo en edificación (CDT) | [I, citado en tesis USM, no leí el original] [23] | No usar hasta leer la fuente CDT |
| Obras atrasadas | 70 % de los proyectos LatAm atrasados o sobre presupuesto | [I T2, McKinsey citado en informe Zacua] [2] | Solo con atribución |
| Control de avance con tecnología | 1 de cada 4 empresas (17 % de contratistas) | [I, ITD vía blog iConstruye] | No usar hasta leer el ITD |
| Empleo sectorial | 743.000 ocupados (sep-2026), brecha de 188.000 puestos | [I, extracto MACh 70 de la CChC, nov-2026] | Escasez de mano de obra = valor de medir HH |
| Informalidad | 26,8 % nacional (oct-dic 2025); construcción entre los sectores con más informalidad | [V titular INE 3-feb-2026; I para el sector] [24] | Contexto de asistencia y subcontratos |
| Costo de un día de atraso | Gastos generales dependen de la duración; un tribunal los calculó por día usando 12 % del costo directo (art. 147 RCOP, obra pública) | [I, extracto de fallo y tesis USM] [25] | Fórmula de ROI, ver §4 |

**Lo que no hay:** una cifra citable de «cuánto cuesta en Chile la informalidad del reporte de avance». No encontré estudio que lo mida; no inventar una.

---

## 4. Cuánto paga una constructora y qué precio usaría Alertín

### 4.1 Benchmarks

| Referencia | Precio | CLP/mes aprox. | Marca |
|---|---|---|---|
| Cámara de obra (OxBlue): servicio | USD 200-450/mes (baja resolución) a USD 500-900/mes (alta), **más hardware USD 2.000-20.000**; monitoreo profesional desde USD 95/mes | 0,2-0,9 M por cámara | [V blog del proveedor, T1 sobre sí mismo] [26] |
| ObraLink (inferido) | Ahorro declarado USD 200.000/año y ROI 8-10× → costo ~USD 20.000-25.000/año por obra | ~1,6-2,0 M (UF 40-50) | [I, derivado de cifras del proveedor] [1] |
| Forma Build, 10 usuarios | USD 1.400/usuario/año | ~1,15 M | [V research BIM] |
| Catenda (CDE por obra) | EUR 400/mes (obra EUR 10 M) a EUR 1.100/mes (EUR 50 M) | ~0,44-1,2 M | [V research BIM] |
| iConstruye Marketplace | desde UF 8/mes | ~0,33 M | [V research BIM] |
| Kranio | CLP 400.000/año (1 obra) | ~0,03 M | [V research BIM] |

### 4.2 Ancla de ROI: un día de atraso [I]

Fórmula: costo semanal de atraso ≈ (gastos generales % × costo directo) ÷ semanas de plazo. Ejemplo ilustrativo: edificio con costo directo de CLP 6.000 M, gastos generales 12 % (CLP 720 M) y 20 meses de plazo → **~CLP 36 M al mes, ~CLP 8 M por semana** de atraso, sin contar multas ni costo financiero. Una semana evitada paga varios meses de Alertín. Es un argumento de ROI, no una fórmula de precio (misma conclusión que el research BIM).

### 4.3 Modelo de precio propuesto para Alertín (rango para conversar, no promesa ni cifra verificada)

| Componente | Qué incluye | Rango [I] |
|---|---|---|
| **Piloto pagado 90 días** (socias CChC) | 1 obra, 1 kit de captura (cámara en grúa o 360° + celulares), conectores a Buk/GeoVictoria e iConstruye en lectura, reporte semanal de avance y HH, borrador de EP | UF 60-120 total (≈ CLP 2,5-5 M), descontable del primer año |
| **Suscripción por obra** (software + agente) | Usuarios ilimitados, conectores, reportes, WhatsApp, actualización del modelo | UF 15-30/obra/mes (≈ CLP 0,6-1,2 M) |
| **Hardware como servicio** | Cámara(s) en grúa, gateway, instalación, reposición | UF 5-15/kit/mes (≈ CLP 0,2-0,6 M), o hardware del cliente sin cargo |
| **Total por obra** | — | **UF 20-45/mes (≈ CLP 0,8-1,85 M)**, bajo el techo inferido de ObraLink y alineado con Forma Build/Catenda |

Por qué por obra y no por usuario: el comprador (gerente de obra o de operaciones) presupuesta por obra con cargo a gastos generales; Catenda, Procore (volumen) y ObraLink cobran así [I]. Por qué no por m²: ninguna referencia pública en Chile cobra por m² [I, sin evidencia].

---

## 5. Recomendación: los 3 primeros casos de uso

| # | Caso | Por qué paga primero | Riesgo / cómo diferenciarse | Dueño |
|---|---|---|---|---|
| **1** | **Avance verificado contra BIM → borrador de estado de pago** (partidas avanzadas, desvío vs programa, evidencia fotográfica por elemento) | Toca dinero dos veces: el EP mensual con el mandante y los subcontratos, y el plazo (gastos generales). Es lo que Buildots, OpenSpace y ObraLink cobran y recompran [1]; es el track 02/03 que la CChC ejemplifica en las bases | ObraLink ya lo hace en hormigón/obra gruesa. Diferenciar en **terminaciones e instalaciones** (donde la grúa ya no está), en el **cierre al EP conciliado** y en la **aprobación humana** explícita del jefe de obra | Alertín + `ventas` |
| **2** | **HH por partida: cruce asistencia (Buk/GeoVictoria/Talana) × avance = rendimiento m²/persona-día** | Es el KPI del gremio (IPLC) [4]; los datos de asistencia ya existen con API [5][6]; con escasez de mano de obra [I MACh] y control de subcontratos, el gerente quiere saber qué cuadrilla rinde | No construir otro reloj control. Cuidar datos personales: agregado por partida/cuadrilla, nunca ranking individual (Ley 21.719 rige desde el 15-oct-2027 por la Ley 21.855, D.O. 23-nov-2026, fecha corregida por el verificador el 27-nov-2026; doctrina DT sobre control laboral) | Alertín + `legal` |
| **3** | **Seguridad sin papeleo: evidencia DS 44 automática** (hallazgos fotografiados en terreno, clasificados, con seguimiento y cierre; charlas y firmas) | Es el tema que la CChC ya premió y lleva a piloto (2025) [14][15]; reduce horas de prevencionista, que es costo directo y medible | Foco PrevenIA ya existe [10]. Diferenciar uniendo el hallazgo al **elemento del modelo y a la partida en curso** (quién estaba trabajando ahí, con qué avance) | NOVA no; Alertín + `legal` |

**Segunda ola (integrar, no construir):** bodega (leer iConstruye: consumo vs avance para detectar pérdidas) y maquinaria (horas de grúa y equipos desde telemetría del fabricante).

**Humo para un piloto con socias CChC [I]:**
- **«Alertín controla cualquier máquina o robot».** Leonard-VINCI: la robótica en obra tiene «adopción todavía marginal; la competitividad de costo frente a la mano de obra es la barrera» [V] [2]. Sirve como demo del hack, no como oferta.
- **Sismo.** Monitoreo estructural interesa al mandante o al edificio terminado; durante la obra no tiene comprador claro ni evidencia de demanda encontrada.
- **Detección de EPP por cámara como producto principal.** Commodity global, falsos positivos, y la Dirección del Trabajo exige que todo control por cámaras esté en el reglamento interno, con uso y almacenamiento de imágenes normados, y pone la dignidad del trabajador como límite [V extractos de dictámenes DT, incl. 2328/130 de 2002] [27]. Ojo: el Ord. 408 (6-jun-2025) sobre cámaras quedó superado por el Ord. DT 388/32 (2-sep-2026) según la nota de casa; no lo leí en esta ronda: lo verifica `legal`.
- **«Gemelo digital vivo completo» desde el día 1** y **chat sobre documentos** (ya es commodity, research BIM).

---

## 6. Qué significa para Alertín

- **Oportunidad.** La CChC es el puente industria-startup más organizado de la región [2] y lleva ganadores a piloto. Alertín entra por el caso 1 con el diferencial de **agente agnóstico que cruza silos** (asistencia + EP + modelo), que ninguno de los locales hace completo.
- **Riesgo 1: ObraLink.** Está financiado por Echeverría Izquierdo (socio CChC) y vende avance + rendimiento de mano de obra con grúa. Un jurado o mentor del sector lo va a conocer. **Recomendación (decide el equipo):** posicionar Alertín como capa de agente que puede consumir el dato de ObraLink, OpenSpace o una cámara propia, y explorar alianza antes de competir.
- **Riesgo 2: Spybee** usa casi la misma narrativa y está respaldado por VINCI. No decir «somos los primeros» ni «único».
- **Recomendación para el Hack (la opción preferida en la discusión del 27-nov):** demo del caso 1 con aprobación humana y borrador de EP, y una lámina con el KPI IPLC calculado en vivo (caso 2). Bicho como un sensor más.

---

## 7. Verificación adversarial

| Conclusión | Qué la contradice | Resolución |
|---|---|---|
| ObraLink es competidor directo | Su foco es obra gruesa y hormigón con hardware propio; no declara asistencia, bodega ni EP | Competidor en avance y HH; no en la capa de agente multisistema. Se mantiene con matiz |
| ObraLink cobra ~UF 40-50/mes por obra | Es inferencia sobre cifras de marketing (ROI 8-10×, USD 200k/año) que el proveedor no audita | Usar solo como orden de magnitud interno; nunca citar como precio de ObraLink |
| Spybee está activo en Chile | Solo lo dice el informe Zacua/Leonard (inversor de Spybee); no encontré clientes chilenos | [I]: confirmar antes de mencionarlo a un cliente |
| La seguridad es dolor alto | La tasa de accidentabilidad baja 5 años seguidos (3,9 → 2,7) | El argumento es mortalidad (6,3 vs 3,3) y severidad (24,6 días), que sí empeoraron en 2025 |
| BIM sube la productividad (0,29 vs 0,24) | Es correlación en una muestra de 74 obras; las empresas con BIM pueden ser las más grandes y mejor gestionadas | Citar como «las obras con BIM midieron más», no «BIM causa +20 %» |
| Buk tiene API de marcaciones | La spec viene de un agregador de terceros (apis.io), no del portal oficial | Confirmar con Buk; el brochure oficial sí confirma «Accesos API» |
| Codecookers ganó 2025 | El nombre sale solo del audio del webinar; ninguna fuente escrita lo nombra | Queda [I] hasta tener un documento (regla: audio no es fuente escrita) |
| Precio Alertín UF 20-45/mes | Piso local muy bajo (Kranio, ObraX) | Esos no capturan dato de campo; la comparación correcta es cámara de obra + gestión (CLP 0,8-2 M/mes) |

---

## 8. Afirmaciones previas que este research corrige o matiza

1. Cualquier versión de «Alertín es el primero en poner IA y cámaras en la obra chilena»: **falso** (ObraLink desde 2022 comercial, Spybee, Foco PrevenIA).
2. «La accidentabilidad en construcción está subiendo»: **falso** para la tasa; **cierto** para mortalidad 2024 → 2025.
3. Cifras de «tiempo improductivo 30-40 %» que circulan en decks del sector: no encontré fuente primaria; la más cercana es ~20 % (CDT, sin leer el original).

## 9. Incertidumbres / no verificado

- Precios de ObraLink, Spybee, Procore Chile, GeoVictoria, Buk y Talana: no publicados.
- APIs de Dalux, Aconex, Talana y bodega de iConstruye: no verificadas en documentación.
- Informe ISP 2021-2025 completo (188 fallecidos): leído solo vía prensa.
- ITD de construcción (CDT/PMG) y estudio Matrix 2020: no leí los originales.
- Lista de seleccionadas de la Aceleradora Construir Innovando y ganadores oficiales del Hack 2025: no encontradas.
- Ninguna cifra de este informe está en la lista de cifras verificadas del equipo: **nada sale hacia afuera** sin verificarse. Candidatas a verificar (fuente T1): las tres tasas SUSESO 2025.

## 10. Fuentes (leídas 27-nov-2026)

1. ObraLink, «IA para automatizar la medición de avances y planificación en construcción», II Cumbre IA Camacol, 23-jul-2026. https://camacol.co/sites/default/files/EMILIANO%20PINTO_0.pdf (PDF leído con pdftotext).
2. Zacua Ventures y Leonard (VINCI), «Latin America: The Next Construction Tech Frontier», 2026. https://leonard.vinci.com/wp-content/uploads/2026/06/LatAm-Report-Construction-Tech-opportunity__Final-ENG.pdf (PDF leído; inversor de Spybee y Lebane: conflicto de interés declarado).
3. SUSESO, «Principales estadísticas de Seguridad y Salud en el Trabajo 2025», Observatorio SST al 23-mar-2026. https://www.suseso.gob.cl/607/articles-790271_archivo_01.pdf (PDF leído). Informe anual 2025 publicado 5-jun-2026: https://www.suseso.gob.cl/619/w3-article-782579.html
4. CPI/Infraestructura Pública, «Productividad en el sector creció un 8 % entre 2020 y 2025…» (IPLC, presentación 4-dic-2025). https://cpichile.org/productividad-en-el-sector-crecio-un-8-entre-2020-y-2025-los-datos-que-dejo-el-indice-de-productividad-laboral-de-la-construccion-en-edificacion-en-altura/
5. Buk: spec de API en https://apis.io/apis/buk/buk-clockings-api/ y https://apis.io/apis/buk/buk-inasistencia-api/ (extractos); brochure oficial https://www.buk.cl/hubfs/2022/BUK/Comunidad/Documentacion%20integracion%20Buk%20con%20Rindegastos.pdf ; https://www.buk.cl/soluciones/control-de-asistencia
6. GeoVictoria, «API GV3». https://wiki.geovictoria.com/wp-content/uploads/2021/07/API-GV3.pdf (existencia verificada; endpoints no leídos).
7. iConstruye, Brochure Subcontratos. https://info.iconstruye.com/hubfs/Brochure%20Iconstruye%20Subcontratos_08-11.pdf
8. iConstruye, Brochure Gestión de Bodega. https://info.iconstruye.com/hubfs/Brochure%20-%20ICONSTRUYE%20-%20Gesti%C3%B3n%20de%20Bodega.pdf
9. Procore, caso Edificar https://www.procore.com/es/casos-de-exito/edificar · API https://www.procore.com/es/plataforma/procore-api
10. Portal Innova, Foco PrevenIA en la II Semana SSL CChC, 16-oct-2026. https://portalinnova.cl/?p=258842
11. PlanOK y Foco en Obra: https://portalinnova.cl/?p=41276 · https://www.getonbrd.com/companies/planok
12. Talana, integraciones. https://web.talana.com/integraciones-y-extensiones-talana
13. SafetyMind. https://portalinnova.cl/?p=202748 · https://ecosistemastartup.com/?p=61222
14. Luma, «Hackathon CChC: Seguridad sin Papeleo». https://luma.com/caomjyxv
15. SUSESO, Semana SSL 2026. https://www.suseso.gob.cl/605/w3-article-791477.html
16. DF Lab, «¿Chile en modo hackathon?» https://www.df.cl/df-lab/innovacion-y-startups/df-lab-opinion-chile-en-modo-hackathon · Chócale https://chocale.cl/2024/06/hackathon-de-openai-llega-a-chile/
17. Pauta, Aceleradora Construir Innovando, 31-jul-2026. https://www.pauta.cl/actualidad/2026/07/31/cchcl-lanza-aceleradora-para-incoprorar-soluciones-tecnologicas-e-impulsar-la-innovacion-en-la-construccion.html
18. Pauta, REVI, 28-ago-2026. https://www.pauta.cl/economia/2026/08/28/ia-entra-a-las-direcciones-de-obras-herramienta-de-la-cchc-reduce-hasta-50-los-tiempos-de-tramitacion.html
19. Portafolio, Spybee 3.0. https://www.portafolio.co/tecnologia/construccion-incorpora-inteligencia-artificial-en-campo-con-nueva-solucion-tecnologica-638604
20. DF, Lebane USD 4 M. https://www.df.cl/america/argentina-lebane-cierra-ronda-de-inversion-de-us-4-millones-y-consolida
21. Senior, construtechs Brasil. https://www.senior.com.br/blog/construtech
22. Emol, informe ISP, 21-oct-2026. https://www.emol.com/noticias/Economia/2026/10/21/1214721/aumento-accidentes-fatales-laboral-isp.html
23. CNEP, Productividad en el sector construcción (resumen ejecutivo, 2020). https://cnep.cl/wp-content/uploads/2025/05/Productividad-sector-de-la-construccioin-resumen-ejecutivo.pdf (devolvió 404 al abrirlo; cifras desde extractos)
24. INE, informalidad oct-dic 2025. https://www.ine.gob.cl/sala-de-prensa/prensa/general/noticia/2026/02/03/tasa-de-ocupaci%C3%B3n-informal-a-nivel-nacional-lleg%C3%B3-a-26-8-en-el-trimestre-octubre-diciembre-de-2025
25. Repositorio USM (gastos generales y plazo). https://repositorio.usm.cl/bitstreams/504a401f-43db-4e46-843c-6ac27f6dcc93/download
26. OxBlue, «Construction camera price». https://oxblue.com/blog/construction-camera-price
27. Dirección del Trabajo, dictámenes sobre cámaras. https://www.dt.gob.cl/legislacion/1624/w3-article-129528.html · https://dt.gob.cl/legislacion/1624/w3-propertyvalue-192793.html
28. Interno: research previo de mercado BIM (19-oct-2026) y bases del Hack CChC 2026.

---

**Cierre.** Fuentes consultadas: arriba (28). No verificado: §9. Espera aprobación: (a) verificar las tasas SUSESO 2025 como cifra citable; (b) decidir si se explora alianza con ObraLink antes del Hack (el equipo); (c) revisión legal sobre cámaras y HH por cuadrilla (DT + Ley 21.719). Siguiente paso: el equipo fija los 3 casos en `docs/arquitectura/agente/`; §4.3 se usa solo como rango interno.
