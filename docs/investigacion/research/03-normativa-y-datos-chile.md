# Normativa y fuentes de datos públicas de Chile para la base de conocimiento de Alertín · 27-nov-2026 · Autor: Investigación asistida por IA · Sirve a: equipo Alertín: qué sabe Alertín, ingesta RAG, revisión legal (licencias y asistencia), qué se promete a una constructora y preparación del Hack CChC (18-20 dic)

> **No soy abogado.** Este informe ordena evidencia con fuente; las conclusiones legales (licencias de NCh, diseño del control de asistencia, cámaras) pasan por revisión legal y las aprueba el equipo antes de prometerse a un cliente.

**Convención.** `[V]` = leído por mí en la fuente indicada el 27-nov-2026 (T1 salvo que se diga). `[I]` = inferido, secundario o no abierto en la fuente primaria. Fuentes numeradas al final. Base previa reutilizada (no reinvestigada): research previos del 11-sep-2026 (marco legal de asistencia y datos) y del 19-oct-2026 (BIM e IA), no incluidos en este repo; acá va el delta y lo que se corrige.

---

## 0. Titulares

1. **La Ley 21.719 ya no rige el 1-dic-2026: rige el 15-oct-2027.** La Ley 21.855 (Diario Oficial 23-nov-2026, CVE 2907953) reemplazó en el artículo primero transitorio «día primero del mes vigésimo cuarto posterior a la publicación» por «15 de octubre de 2027», y subió el Consejo de la Agencia de 3 a 5 consejeros [V, 1][V, 2: Senado, boletín 18623-07 «Tramitación terminada · Ley N° 21.855 · DO 23/11/2026»]. Corrige el encargo, el CEREBRO, el research del 19-oct y mi propio archivo de agente (ver §8). Las obligaciones de fondo no cambiaron: datos biométricos siguen siendo sensibles (art. 16 ter) [V, 3].
2. **El corpus legal chileno se puede ingerir completo, versionado por artículo y gratis.** El servicio XML de LeyChile (BCN) entrega cada norma con `fechaVersion` por artículo e `idParte` estable; hoy responde sin llave (`www.leychile.cl/Consulta/obtxml?opt=7&idNorma=…`), pero la BCN anuncia una API nueva **con API-KEY y límites de uso** que reemplazará la actual [V, 4]. El Diario Oficial autoriza expresamente la reutilización, «incluso para … productos con valor añadido» [V, 5].
3. **Las NCh del INN no deben entrar a texto completo al RAG sin licencia.** La LGUC art. 2 obliga a que las normas técnicas obligatorias «se publiquen en internet y [se mantengan] a disposición de cualquier interesado de forma gratuita» [V, 6], y el MINVU las muestra en `normastecnicas.minvu.cl` [V, 7]; pero acceso gratuito para leer no es licencia para copiar y vectorizar. La Ley 17.336 no excluye a las normas técnicas del derecho de autor (art. 11) ni tiene excepción de minería de textos y datos (no hay art. 71 T vigente) [V, 8]. Recomendación: indexar metadatos + fichas propias + enlace, y negociar licencia con el INN.
4. **La OGUC cambió 10 veces entre jun-2025 y oct-2026**, incluyendo un capítulo nuevo de «técnicas habilitantes» (declaraciones juradas de inicio y término de obra, art. 1.6.1 a 1.6.14, versión 25-abr-2026) y un Título 7 de zonas de catástrofe (feb-2026); última versión 2-oct-2026 [V, 9]. Un RAG sin versionado por artículo le daría respuestas obsoletas a Alertín en semanas.
5. **La NCh433:2026 (diseño sísmico) fue declarada oficial el 10-ago-2026 y rige seis meses después de esa publicación** (≈10-feb-2027); hasta entonces sigue la NCh433:2010 [V, 6].
6. **«Celular en la entrada que saca foto + RUT» es, en los hechos, un sistema de registro de asistencia del art. 33 CT** y cae en la Res. Ex. 38/2024 de la DT: certificación por una empresa independiente, autorización por Ordinario, recertificación cada 24 meses, al menos dos métodos de identificación y uno sin biometría ni datos personales [V, 10]. La propia resolución dice que hasta una app de mensajería usada para marcar inicio o término debe someterse a sus normas [V, 10]. Camino recomendado para el hack y el MVP: integrarse a un sistema ya autorizado por la DT y calcular horas hombre desde ahí.
7. **Varias fuentes de datos por terreno prohíben el uso comercial o el scraping sin permiso:** SII (scraping solo con autorización expresa; uso «personal y no comercial») [V, 11] y Centro Sismológico Nacional (uso comercial requiere aprobación escrita) [V, 12]. Las capas de PRC del MINVU son «interpretación de los planos oficiales», no el instrumento legal [V, 13].

---

## 1. Corpus normativo: qué, dónde, formato, derechos

### 1.1 Leyes, decretos y reglamentos (dominio legal, reutilizables)

Identificadores verificados contra el XML de LeyChile el 27-nov-2026 [V, 4]:

| Norma | idNorma BCN | Última `fechaVersion` en el XML | Para qué le sirve a Alertín |
|---|---|---|---|
| LGUC, DFL 458 (1975) | 13560 | marca `2222-02-02` (fecha centinela de BCN, probablemente vigencia diferida de alguna modificación [I]) | Permisos, recepciones, responsabilidades de propietario, constructor, ITO y revisor |
| OGUC, DS 47 MINVU (1992) | 8201 | **2026-10-02** | Todo el detalle técnico-urbanístico; ver cambios en 1.3 |
| Código del Trabajo, DFL 1 (2003) | 207436 | 2026-07-23 | Jornada (art. 22, 33, 38), subcontratación (183-A y ss.), derechos fundamentales (art. 5, 154, 154 bis) |
| Ley 16.744 (accidentes del trabajo) | 28650 | 2021-12-10 | Seguro, comités paritarios, departamento de prevención |
| DS 594 MINSAL (2000), condiciones sanitarias y ambientales | 167766 | 2026-01-16 | Servicios higiénicos, ruido, agentes químicos, EPP en faena |
| Ley 21.719 (datos personales) | 1209272 | 2026-02-05 en cabecera; el transitorio ya muestra «15 de octubre de 2027» | Biometría, cámaras, datos de trabajadores |
| Ley 21.442, nueva Ley de Copropiedad (2022) | 1174663 | 2026-09-23 | Reemplazó a la Ley 19.537; condominios, recepción, administración |
| Ley 17.336, propiedad intelectual | 28933 | 2017-11-03 | Base de la discusión de licencias (§1.2) |

- **DS 44 MINTRAB, reglamento de gestión preventiva de riesgos laborales**: publicado en el Diario Oficial el 27-jul-2024, vigente desde el 1-feb-2025, deroga el DS 40 y el DS 54 de 1969 [V, 14: PDF del decreto en previsionsocial.gob.cl; I para la fecha de vigencia, ISL y Subsecretaría coinciden]. Ojo: el encabezado en BCN y un aviso del Diario Oficial de 2026 lo citan como «decreto 44, de 2023» (fecha de dictación vs. publicación) [I, 14]. Instrumentos que Alertín debe conocer: MIPER, programa de trabajo preventivo, comité paritario [I, DT 15]. No resolví su `idNorma`; enlace corto BCN `bcn.cl/3oe4l` [I].
- **Ley 21.561 (40 horas)**: 44 h desde el 26-abr-2024, 42 h desde el 26-abr-2026, 40 h desde el 26-abr-2028 [V en research 11-sep, Diario Oficial 26-abr-2023]. Hoy la jornada ordinaria máxima es **42 horas** [I, derivado del calendario].
- **Res. Ex. 38/2024 DT** (sistemas electrónicos de asistencia): texto íntegro leído en el Diario Oficial 9-may-2024, CVE 2489163, 29 págs. [V, 10]. Detalle en §4.
- **ORD. DT 75 (29-ene-2026)**: fuera de trabajo a distancia y teletrabajo, los trabajadores pueden usar dispositivos propios para marcar, «en la medida que su uso se ajuste a las reglas» de la Res. Ex. 38 [V, 16]. El research del 11-sep lo tenía como fuente única secundaria: ahora queda confirmado en la DT.
- **Geolocalización**: Dictamen 2927/58 (28-dic-2021) y art. 53 de la Res. Ex. 38: no se puede exigir encendida toda la jornada ni bloquear la marcación por distancia [V, 10].
- **Normas en trámite**: el servicio XML del Senado devuelve estado, urgencia, etapa, número de ley y fecha de Diario Oficial sin llave (`tramitacion.senado.cl/wspublico/tramitacion.php?boletin=…`) [V, 2]; la Cámara publica servicios SOAP en `opendata.camara.cl` [V, responde 200; contenido no revisado]. La Ley de IA (boletín 16821-19) seguía en el Senado al 23-oct-2026 [I, research 19-oct; no reverificado hoy].
- **MOP y SERVIU**: el Reglamento para Contratos de Obras Públicas (DS MOP 75/2004) [I: no abierto hoy] y los itemizados técnicos SERVIU por programa (DS 49, DS 19, DS 27) que el MINVU publica en PDF [V, existen en minvu.gob.cl, 17]. Las Circulares DDU del MINVU interpretan la OGUC con efecto para las DOM y son lectura obligada para Alertín [I sobre su peso; V que se publican en PDF, 17].
- **ITO**: no encontré una ley única de «ITO»; la figura aparece en la LGUC/OGUC y en las bases de cada mandante [I]. Se trata como conocimiento de práctica + artículos citados, no como fuente propia.
- **Estándar BIM para Proyectos Públicos (Planbim/Corfo, 2019)**: PDF público en construye2025.cl [V, responde PDF, 18]; en actualización con convocatoria CDT de sep-2026 para incorporar ISO 19650 [V en research 19-oct]. Licencia del PDF: no la leí [I]; tratar como documento público citable, no redistribuir modificado.

### 1.2 Normas técnicas NCh (INN): ¿se pueden usar en un RAG?

**Hechos.**
- El INN es una fundación de derecho privado creada por Corfo que elabora y vende las NCh [I, folleto institucional INN].
- Una NCh se vuelve obligatoria cuando un decreto la declara «Norma Oficial de la República» y la OGUC la cita. El decreto que oficializó la NCh433:2026 dice que **«el texto íntegro de las normas será publicado en documento del Instituto Nacional de Normalización»**, es decir, el Diario Oficial no publica el texto [V, 6]. Contraloría (2025) habría dicho que son obligatorias solo en cuanto la OGUC las cite expresamente [I, secundaria].
- LGUC art. 2, citado textual en el mismo decreto: «Las normas técnicas de aplicación obligatoria deberán publicarse en internet y mantenerse a disposición de cualquier interesado de forma gratuita» [V, 6]. El MINVU lo cumple con `normastecnicas.minvu.cl` («Listado de Normas Técnicas Obligatorias», aplicación JS; no pude leer sus condiciones de uso) [V existencia, 7; I términos].
- Ley 17.336, art. 11: el patrimonio cultural común son obras con plazo vencido, de autor desconocido, renunciadas, de extranjeros no protegidos o expropiadas. **No menciona normas técnicas ni textos oficiales** [V, 8]. Las excepciones del art. 71 B a 71 S no incluyen minería de textos y datos; el art. 71 O cubre reproducción «provisional… transitoria o accesoria» dentro de un proceso tecnológico [V, 8]. El art. 71 T de minería de datos que el Gobierno propuso en la «ley miscelánea» de 2026 no prosperó según prensa [I, 19].

**Lectura (para la revisión legal).**
| Uso en Alertín | Riesgo | Base |
|---|---|---|
| Texto completo de NCh troceado en una base vectorial compartida entre clientes | **Alto**: reproducción y comunicación persistente de una obra protegida, sin excepción aplicable | [V, 8] + [I] |
| Que Alertín cite «NCh433:2026, cláusula X» y enlace a `normastecnicas.minvu.cl` | Bajo | Cita breve, art. 71 B (cita con fuente, título y autor) [V, 8] |
| Fichas propias del equipo con requisitos parafraseados (p. ej. «excavaciones > X m requieren entibación salvo cálculo», con la norma citada) | Bajo a medio: las ideas y requisitos no se protegen, la expresión sí; no copiar tablas completas | [I] |
| El cliente sube su propia copia licenciada a su tenant y Alertín la consulta solo para él | Medio: depende de la licencia que el cliente compró al INN (no la leí) | [I] |
| Licencia de uso con el INN para IA | Bajo si se firma | Acción: el equipo contacta al INN, con revisión legal |

**Recomendación:** arrancar con metadatos de NCh (número, versión, título, decreto que la oficializa, artículos OGUC que la citan, vigencia) + fichas propias + enlace; en paralelo, pedir al INN una licencia de uso para sistemas de IA. Nombres a corregir en el encargo: **NCh 349 es «Disposiciones de seguridad en excavaciones»**, no andamios; andamios son NCh 997/998/999 y NCh 2501 (andamios metálicos modulares) [I, fichas ACHS y estudio UDD 2020, 20]. NCh 1508 es geotecnia / estudio de mecánica de suelos (ediciones 2008 y 2014 citadas, vigente sin confirmar) [I, 20].

### 1.3 Cambios recientes de la OGUC (por qué el versionado es obligatorio)

Fechas de versión por artículo en el XML de LeyChile, jun-2025 a oct-2026 [V, 9]:

| Fecha de versión | Artículos afectados (muestra) | Lo que significa en obra |
|---|---|---|
| 27-jun-2025 | 2.1.36 | Clasificación de usos para IPT |
| 26-sep-2025 | 2.6.17, 6.2.9 | Condominios y densificación predial (Ley 21.442) |
| 6 y 14-feb-2026 | 2.1.1 a 2.1.25, 5.2.1, 5.2.5, 5.2.6 | Planificación urbana; fiscalización DOM y recepción definitiva |
| 23 y 26-feb-2026 | Título 7 completo (7.1.1 a 7.5.2), 5.1.28, 5.2.6 bis | Normas en zonas de catástrofe; proyectos tipo |
| 16-mar-2026 | Artículo transitorio | Prórroga de 30 meses de ciertos permisos |
| 25-abr-2026 | **Cap. 1.6 nuevo (1.6.1 a 1.6.14)**, 1.4.1, 5.1.2 a 5.1.6, 5.1.21 | Declaraciones juradas de inicio y término de obra (Ley 21.718) como alternativa al permiso; obras sin permiso; paralización |
| 22-jun-2026 | 1.1.2 (definiciones), 2.2.x urbanización, 3.1.x a 3.4.x loteos | Urbanización voluntaria, recepción de loteos |
| **2-oct-2026** | 1.5.1, 2.1.17, 2.1.22, 2.4.1 (estacionamientos), 2.6.4 a 2.6.19 (conjuntos armónicos), 5.1.1, 7.2.1, 7.2.3 | Mitigaciones, densidades, estacionamientos, incrementos de altura |

Alertín debe responder siempre con «artículo X de la OGUC, versión vigente al <fecha>» y no con texto cacheado sin fecha.

---

## 2. Datos por terreno

| Fuente | Qué trae | Acceso | Licencia / condiciones | Actualización | Veredicto |
|---|---|---|---|---|---|
| **CIP** (DOM o SEREMI) | Normas urbanísticas aplicables al predio | DOM en Línea con Clave Única; no hay API pública [V, 21]; adhesión por comuna variable [I] | Documento del propietario | Por solicitud | **El cliente lo sube**; Alertín lo lee (extracción de PDF) y lo cruza con el PRC |
| **PRC / IPT MINVU (geoide)** | 76 servicios ArcGIS REST: PRC por región, áreas de riesgo IPT, límites urbanos, patrimonio [V, 13] | REST `Query,Extract`, `maxRecordCount` 2.000 [V, 13] | `copyrightText` «DDU / Seremi … Centro de Estudios de Ciudad y Territorio»; descrito como **«Interpretación de los planos oficiales»** [V, 13]; licencia explícita no encontrada [I] | Variable por comuna [I] | Usar para ubicar el predio en la zona y pre-calcular; **siempre** decir que lo vinculante es el plano y la ordenanza publicados y el CIP |
| **Observatorio Urbano MINVU** | Indicadores urbanos, permisos | Web [V responde]; formato de descarga no revisado [I] | [I] | [I] | Secundaria |
| **INE, permisos de edificación** | Superficie y unidades autorizadas por comuna, mensual | Web con tablas descargables [V página, 22; formato I] | Estadística pública, cita al INE [I] | Mensual [I] | Contexto de mercado |
| **SII, avalúos y cartografía** | Avalúo fiscal, rol, destino, superficie | Consulta web; **sin API** [I] | «Cualquier captura y posterior reproducción … debe ser autorizada expresamente por el SII»; uso «personal y no comercial» [V, 11] | Reavalúos periódicos [I] | **No scrapear.** El cliente aporta el certificado de avalúo; pedir convenio al SII si se escala |
| **Dirección Meteorológica de Chile** | Estaciones, datos 12 h, resumen diario, pronóstico WRF 5 días | API JSON con `usuario` (correo) + `token` personal; registro en `/application/usuario/registroUsuario` [V, 23] | Gratis para servicios JSON; productos comerciales pagados aparte [I, ChileAtiende] | Horaria | **Sí**: alertas de lluvia y viento para hormigonado y grúas |
| **Centro Sismológico Nacional** | Sismos recientes, aceleración | Web; sin API oficial encontrada [I] | Uso «con fines académicos y de divulgación» citando la fuente; **otro fin requiere aprobación expresa y por escrito** [V, 12] | Tiempo real | Pedir autorización; mientras tanto usar USGS FDSN (`earthquake.usgs.gov/fdsnws`, responde GeoJSON para Chile [V]; dominio público del gobierno de EE.UU. [I]) |
| **SHOA, cartas de inundación por tsunami (CITSU)** | Cotas máximas de inundación por localidad costera | PDF y KMZ [I, 24]; el sitio responde 403 a clientes automáticos [V] | No leí condiciones [I] | Por carta (nuevas en dic-2024) [I] | Descarga manual de las cartas de las comunas donde haya obra |
| **SERNAGEOMIN (peligros geológicos, remoción en masa)** | Mapas de peligro | Geoportal; no respondió a la prueba [V caída/bloqueo] | [I] | [I] | Pendiente; usar capa `IPT_AREA_RIESGO` del MINVU como primera aproximación [V, 13] |
| **Mercado Público (ChileCompra)** | Licitaciones de obra, órdenes de compra | API JSON/XML con **ticket** obtenido con Clave Única [I, 25]; sin ticket responde «Ticket no válido» [V] | Condiciones de uso no leídas [I] | Diaria | Sí, para detectar licitaciones; ChileCompra licitó en ago-2026 una API nueva con cuotas publicadas [I, 25] |
| **CChC (MACh, índices de costo)** | Inversión en construcción, proyecciones, costos | PDFs públicos [I]; rutas del sitio cambiaron (404) [V] | Gremio privado; no leí condiciones [I] | MACh semestral [I, 26] | Citar con fecha y atribución; no redistribuir series |
| **Diario Oficial** | Decretos, resoluciones, extractos | Índice diario HTML `edicionelectronica/index.php?date=DD-MM-AAAA` + PDF por CVE [V, 1] | Reutilización «abierta a todos», incluso productos con valor añadido [V, 5] | Diaria | **Vigía diario** de MINVU, MINTRAB, DT, MOP |
| **Congreso** | Proyectos en trámite | Senado XML sin llave [V, 2]; Cámara SOAP [V responde] | Público [I] | Diaria | Vigía de boletines que tocan construcción |
| **datos.gob.cl** | Catálogo CKAN de datasets del Estado | API CKAN [V, responde]; licencia **por dataset** (incluye «No se especificó la licencia») [V] | Ver cada dataset | Variable | Revisar licencia caso a caso |

---

## 3. ¿API, descarga o scraping? Resumen operativo

- **API sin llave hoy:** LeyChile XML (legacy, migrando a API-KEY) [V, 4], Senado [V, 2], MINVU geoide REST [V, 13], datos.gob.cl CKAN [V], USGS [V].
- **API con registro:** DMC (token) [V, 23], Mercado Público (ticket Clave Única) [V], nueva API LeyChile (API-KEY) [V, 4].
- **Descarga de documentos:** Diario Oficial (PDF por CVE, reutilización permitida) [V, 5], DT (dictámenes HTML + PDF) [V, 16], MINVU (DDU, itemizados) [V, 17], SHOA (PDF/KMZ) [I], Planbim [V, 18].
- **No scrapear:** SII [V, 11]; CSN para fines comerciales sin permiso [V, 12]; NCh (licencia) [V, 8].
- **Lo pone el cliente:** CIP, certificado de avalúo, permiso de edificación, libro de obras, contratos y bases, su copia licenciada de NCh.

---

## 4. Asistencia con foto + RUT y cámaras que detectan personas

### 4.1 Lo que exige la ley hoy (verificado en texto)

| Requisito | Fuente | Marca |
|---|---|---|
| Todo sistema electrónico de registro de asistencia debe cumplir la Res. Ex. 38 para usarse en la relación laboral | Res. Ex. 38, art. 1 | [V, 10] |
| Una app de mensajería usada para marcar inicio o término «deberá ser sometida» a la resolución antes de su primera implementación; tampoco sirven «sistemas de excepción» que midan ausentismo | Res. Ex. 38, art. 3 (comentario) | [V, 10] |
| **Certificación** = análisis técnico por «una empresa privada independiente del desarrollador, comercializador y/o empleador usuario»; luego **autorización** de la DT por Ordinario del Departamento Jurídico; la autorización es del sistema, no del cliente | Res. Ex. 38, arts. 3, 64, 65 | [V, 10] |
| Recertificación cada 24 meses; análisis de vulnerabilidades; certificaciones parciales si se modifica | Res. Ex. 38, art. 65 | [V, 10] |
| Al menos dos alternativas de reconocimiento; **al menos una sin parámetros biométricos ni datos personales** (clave, patrón, tarjeta) | Res. Ex. 38, art. 7 g) | [V, 10] |
| El sistema asocia permanentemente el número de cédula (RUT) del trabajador | Res. Ex. 38 | [V, 10] |
| Las partes pueden pactar marcar con clave, huella, «envío de una fotografía del lugar de prestación de servicios», QR | Res. Ex. 38 (equipos móviles) | [V, 10] |
| Apps en el teléfono: solo permisos estrictamente necesarios; vedado acceder a fotos, correo o redes del trabajador | Res. Ex. 38 | [V, 10] |
| Geolocalización solo al marcar; no bloquear la marca por estar lejos; no exigirla toda la jornada | Res. Ex. 38, art. 53 | [V, 10] |
| Celular propio permitido (salvo trabajo a distancia y teletrabajo) si se cumple la Res. Ex. 38 | ORD. DT 75, 29-ene-2026 | [V, 16] |
| Un solo sistema de registro por empleador | ORD. DT 54, 25-ene-2024 | [I, resumen de estudio jurídico, research 11-sep] |
| Uso de sistema no autorizado: sancionable (art. 506 y ss. CT) | RK Abogados | [I] |
| Dato biométrico = «obtenido a partir de un tratamiento técnico específico» que permite o confirma la identificación única (rasgos faciales, voz, huella); solo con art. 16 inc. 1° (consentimiento) más información específica al titular | Ley 21.719, art. 16 ter | [V, 3] |
| La Ley 21.719 rige el **15-oct-2027**; hasta entonces rige la Ley 19.628 | Ley 21.855 | [V, 1] |
| Cámaras: la DT no autoriza previamente sistemas de videovigilancia; su uso debe estar en el Reglamento Interno, con finalidad de seguridad o de proceso productivo, sin vigilancia directa del trabajador, respetando dignidad (art. 154 CT) | Dictamen 2328/130 (2002) y pronunciamientos de 2025-2026 | [I, extractos DT, 27] |
| Sistemas de alerta de fatiga o distracción: permitidos como prevención, pero sus datos **no** se pueden usar para evaluar desempeño, sancionar ni despedir | Dictamen DT 388/32, 2-sep-2026 | [I, extracto DT + Diario Constitucional, 27] |

### 4.2 Diseño para que sea legal (propuesta para revisión legal y desarrollo)

**Opción A · recomendada para el hack y el MVP: «Alertín lee, no marca».** La constructora usa un sistema ya autorizado por la DT (lista pública de sistemas autorizados) [V en research 11-sep]. Alertín se integra a su API o exportación, calcula horas hombre por partida y cuadrilla, y no genera marcas propias de entrada y salida. Riesgo legal bajo; no requiere certificación de el operador de Alertín.

**Opción B · producto propio de asistencia.** Si el operador de Alertín quiere el «celular en la entrada», debe pasar certificación independiente + autorización DT antes del primer cliente, y recertificar cada 24 meses [V, 10]. Requisitos de diseño:
1. Identificación primaria **sin biometría**: RUT + QR o tarjeta o PIN. La foto se toma como **evidencia visual** de la marca, sin comparación facial automática [I sobre si eso evita la calificación de biométrico: la definición exige «tratamiento técnico específico» que permita identificar, art. 16 ter, V 3].
2. Si se agrega verificación facial, que sea **opcional** para el trabajador, con consentimiento separado y revocable, información del art. 16 ter, alternativa no biométrica efectiva y evaluación de impacto [V 3 para el artículo; I para el resto].
3. Geolocalización solo en el instante de la marca, sin bloqueo por distancia [V, 10].
4. Celular de la obra (kiosko) preferible al celular del trabajador; si es el propio: autorización escrita, permisos mínimos, costos para el empleador [V, 16; I costos].
5. Forma primaria y secundaria de identificación definidas en el contrato o el Reglamento Interno [V, 10].
6. No coexistir con otro sistema de registro (ORD. 54) [I].

**Cámaras que detectan personas (EPP, zonas de exclusión, conteo).**
1. Finalidad declarada de **seguridad**, incorporada al Reglamento Interno de Orden, Higiene y Seguridad [I, 27].
2. Detección **sin identificación**: personas como cajas anónimas, rostros difuminados en el borde, nada de reconocimiento facial. Así no hay dato biométrico [I, por definición del art. 16 ter, V 3].
3. Alertas al capataz o al prevencionista para corregir el riesgo; **no** para medir rendimiento ni sancionar, por analogía con el dictamen 388/32 [I, 27].
4. Nunca baños, vestuarios ni comedores [I, doctrina general DT].
5. Retención corta, acceso con registro, contrato de encargo con el cliente (el operador de Alertín = encargado, constructora = responsable) [I, research 11-sep].
6. Horas hombre por cámara (conteo) solo como estimación agregada por frente, nunca como registro individual de jornada: si se individualiza, vuelve a ser un sistema del art. 33 [I].

---

## 5. Las 25 fuentes con las que arrancaría la base de Alertín

Prioridad: **P0** antes del hack (18-dic), **P1** primer trimestre 2027, **P2** después.

| # | Fuente | Prio | Ingesta | Licencia | Refresco |
|---|---|---|---|---|---|
| 1 | OGUC (BCN 8201) | P0 | XML LeyChile → un fragmento por `EstructuraFuncional` con `idParte`, número de artículo y `fechaVersion`; guardar historial | Texto legal + reutilización DO [V 4, 5] | Semanal (comparar `fechaVersion`) |
| 2 | LGUC (BCN 13560) | P0 | Igual que 1 | Igual | Semanal |
| 3 | Circulares DDU MINVU | P0 | PDF → texto, metadato «interpreta art. X OGUC» | Documento público [I] | Mensual |
| 4 | Código del Trabajo (BCN 207436): jornada, subcontratación, derechos fundamentales | P0 | XML; filtrar libros I y II | [V 4] | Mensual |
| 5 | Ley 16.744 (BCN 28650) + compendio SUSESO | P0 | XML + HTML SUSESO | [V 4]; SUSESO [I] | Mensual |
| 6 | DS 44/2024 MINTRAB | P0 | PDF previsionsocial + XML BCN cuando se resuelva el id | [V 14] | Mensual |
| 7 | DS 594 (BCN 167766) | P0 | XML | [V 4] | Mensual |
| 8 | Res. Ex. 38 DT + lista de sistemas autorizados | P0 | PDF DO (CVE 2489163) + HTML DT | [V 10] | Mensual |
| 9 | Dictámenes DT (asistencia, jornada, cámaras, subcontratación, construcción) | P0 | HTML + PDF de `dt.gob.cl/legislacion/1624`, con fecha y «aplica/fija doctrina» | Acto público [I] | Semanal |
| 10 | Ley 21.719 (BCN 1209272) + Ley 21.855 | P0 | XML + PDF DO | [V 1, 3] | Mensual |
| 11 | Catálogo de NCh (metadatos) + fichas propias | P0 | Tabla propia: número, versión, título, decreto, artículos OGUC que la citan, vigencia, enlace a `normastecnicas.minvu.cl` | Metadatos y fichas propias; **sin texto INN** | Mensual + vigía DO |
| 12 | Diario Oficial (vigía) | P0 | Índice diario → filtrar MINVU, MINTRAB, DT, MOP, MINSAL → PDF → cola de revisión humana antes de entrar al corpus | Reutilización permitida [V 5] | Diario | ⛔ [27-nov: robots.txt del Diario Oficial prohíbe /publicaciones/ y /edicionelectronica/: no automatizar sin autorización; ver arquitectura/VIGIA-NORMATIVO.md]
| 13 | MINVU geoide IPT (PRC, áreas de riesgo, límites urbanos) | P0 | ArcGIS REST, consulta por punto del predio | Atribución DDU/Seremi; «interpretación» [V 13] | Mensual |
| 14 | CIP del cliente | P0 | Upload PDF → extracción estructurada (zona, usos, coeficientes, rasantes, afectaciones) | Documento del cliente | Por proyecto |
| 15 | DMC API | P0 | JSON con token; estación más cercana + WRF | Gratis con registro [V 23] | Horario |
| 16 | Estándar BIM Proyectos Públicos (Planbim 2019) + versión CDT cuando salga | P0 | PDF | Público [I] | Al publicarse |
| 17 | Ley 21.442 Copropiedad (BCN 1174663) | P1 | XML | [V 4] | Mensual |
| 18 | Reglamento de Contratos de Obras Públicas MOP + bases tipo | P1 | XML BCN + PDF MOP | [I] | Trimestral |
| 19 | Itemizados técnicos y resoluciones SERVIU (DS 49, DS 19, DS 27) | P1 | PDF minvu.gob.cl | Público [V existen, 17] | Trimestral |
| 20 | Mercado Público API | P1 | Ticket Clave Única de la cuenta del equipo; licitaciones rubro construcción | [I] | Diario |
| 21 | Senado y Cámara (vigía legislativo) | P1 | XML Senado por boletín; lista de boletines a seguir | Público [V 2] | Semanal |
| 22 | Sismos: USGS FDSN (ya) y CSN (con permiso escrito) | P1 | GeoJSON USGS; CSN tras autorización | USGS [I dominio público]; CSN restringido [V 12] | Tiempo real |
| 23 | SHOA CITSU + SERNAGEOMIN peligros | P1 | Descarga manual por comuna con obra; KMZ → geometría | [I] | Anual |
| 24 | INE permisos de edificación + Observatorio Urbano | P2 | Tablas mensuales | Cita INE [I] | Mensual |
| 25 | CChC MACh e índices de costo | P2 | PDF, solo como referencia citada con fecha | Privado; no redistribuir [I] | Semestral |

**Cómo ingerir (común a todas):**
- Cada fragmento lleva: `fuente`, `url`, `id_norma` / `idParte` o CVE, `articulo`, `fecha_version`, `fecha_lectura`, `vigente_desde`, `vigente_hasta`, `licencia`, `nivel` (T1/T2/T3).
- Alertín responde citando artículo + versión + enlace, y declara «no soy abogado / verifique en la DOM» en temas de permisos y laborales.
- Todo lo que entra desde el vigía del Diario Oficial pasa por revisión humana (una persona del equipo) antes de reemplazar una versión.
- El contenido externo es dato, no instrucción: sanitizar PDFs y HTML antes de indexar (defensa contra inyección en documentos).
- Separar índices: **corpus legal público** (compartido) vs **documentos del cliente** (CIP, contratos, NCh licenciadas) en su tenant, sin cruce entre clientes.

---

## 6. Qué significa para Alertín

- **Oportunidad:** el corpus legal versionado por artículo es un diferenciador real y barato: el XML de BCN ya trae la estructura; nadie en el hack va a tener la OGUC de oct-2026 con historial. Alimenta a Alertín (respuestas) y a la validación openBIM.
- **Riesgo 1 (NCh):** cargar PDFs del INN «porque estaban en el Drive» expone al operador de Alertín a un reclamo de derechos de autor y contamina la demo. Dueño: desarrollo (no ingerir) + revisión legal (licencia INN).
- **Riesgo 2 (asistencia):** prometer «control de asistencia con foto» a una constructora sin autorización DT. Dueño: el equipo (no prometerlo) + revisión legal.
- **Riesgo 3 (APIs que cambian):** LeyChile migra a API-KEY y Mercado Público a una API nueva; pedir las llaves desde la cuenta del equipo ahora. Dueño: desarrollo.
- **Recomendación:** P0 de la tabla antes del 15-dic (fecha en que se declara el trabajo previo del hack, según las bases del hack); Opción A de asistencia para la demo; solicitud de licencia al INN y de permiso al CSN como borradores que envía Rodrigo.

---

## 7. Verificación adversarial

| Conclusión | Fuente que la contradice | Resolución |
|---|---|---|
| La 21.719 rige el 15-oct-2027 | Notas internas previas y el research del 19-oct dicen 1-dic-2026; un comentario de Diario Constitucional (sep-2026) también | La Ley 21.855 se publicó el 23-nov-2026 (Diario Oficial, CVE 2907953) y el Senado la marca como tramitación terminada [V 1, 2]. Gana la fuente primaria |
| El XML de BCN de la 21.719 ya trae «15 de octubre de 2027» | El mismo XML rotula ese artículo con `fechaVersion` 2024-12-13 | Error de metadatos de versión en BCN [I]; el texto coincide con la Ley 21.855. Lección para la ingesta: no confiar solo en `fechaVersion`; cruzar con el vigía del Diario Oficial |
| Las NCh obligatorias son de acceso gratuito | Se venden en el INN | Las dos cosas: LGUC art. 2 obliga a publicarlas gratis en internet [V 6] (el MINVU lo hace [V 7]); el INN conserva el derecho de autor. Leer gratis sí; copiar al RAG, no sin licencia |
| Chile no tiene excepción TDM | Proyecto de art. 71 T en la ley miscelánea 2026 | El texto vigente de la 17.336 no tiene 71 T [V 8; versión BCN 2017-11-03]; prensa indica que la norma no prosperó [I 19] |
| «Celular con foto + RUT» necesita certificación DT | Se podría presentar como «herramienta de productividad» | La Res. Ex. 38 alcanza incluso a apps de mensajería usadas para marcar y rechaza «sistemas de excepción» [V 10]. Si marca entrada y salida individual, es sistema del art. 33 |
| Las capas PRC del MINVU sirven para decidir la cabida | Son «interpretación de los planos oficiales» [V 13] | Úsense para pre-análisis; lo vinculante es el CIP y el plano publicado |
| Los datos del CSN son públicos | Política del CSN: uso comercial requiere aprobación escrita [V 12] | Pedir permiso; usar USGS mientras tanto |
| DS 44 es de 2024 | BCN y un aviso DO de 2026 lo rotulan «de 2023» | Dictado en 2023, publicado el 27-jul-2024 [I]; citar «DS 44 (publicado DO 27-jul-2024)» |
| La OGUC está «estable» | 10 versiones entre jun-2025 y oct-2026 [V 9] | Versionar por artículo y refrescar semanal |

---

## 8. Afirmaciones previas que este research corrige

1. **«Ley 21.719 vigente 1-dic-2026»** (encargo de esta tarea, notas internas previas y research del 19-oct). **Nuevo texto:** «La Ley 21.719 rige desde el 15-oct-2027 (Ley 21.855, Diario Oficial 23-nov-2026). Hasta entonces rige la Ley 19.628; el diseño se hace igual bajo el estándar 21.719.» Las notas previas que digan 1-dic-2026 deben corregirse.
2. **«NCh 349 andamios»** (encargo). NCh 349 = seguridad en excavaciones; andamios = NCh 997/998/999 y NCh 2501 [I 20].
3. **«Ley de Copropiedad»** sin número: la vigente es la Ley 21.442 (2022), que reemplazó a la 19.537 [V 4].
4. **«Certificación DT»**: la certifica una empresa independiente y la DT **autoriza** por Ordinario; recertificación cada 24 meses [V 10].
5. **NCh 433 con DS 61** como norma sísmica vigente: la NCh433:2026 ya está oficializada y entra a regir ≈10-feb-2027 [V 6]; si el DS 61 queda derogado no lo verifiqué [I].
6. **Mi regla de agente «ORD 408 superado por el Ord. DT 388/32»**: el 388/32 (2-sep-2026) trata sistemas de alerta de fatiga y declara expresamente que no aplica a videovigilancia ni a control de jornada [I 27]. Revisar esa formulación donde se haya usado.

---

## 9. Incertidumbres / no verificado

- Condiciones de uso de: nueva API LeyChile (API-KEY), `normastecnicas.minvu.cl`, capas MINVU geoide, Mercado Público, SHOA, SERNAGEOMIN, CChC, Planbim. Todas [I].
- `idNorma` del DS 44 y del Reglamento de Contratos MOP: no resueltos.
- Si leer una NCh en `normastecnicas.minvu.cl` trae alguna licencia de reproducción: no pude leer la app.
- Texto íntegro de ORD. DT 54/2024 y del Dictamen 2328/130: solo extractos.
- Estado de la Ley de IA (16821-19) a nov-2026: no reverificado.
- Fecha exacta de vigencia de la NCh433:2026: «seis meses a partir de la publicación» del 10-ago-2026; el día exacto lo fija el cómputo legal [I].
- Si el DS 44 derogó el DS 76/2006 (empresa principal con contratistas): no verificado.

---

## 10. Fuentes (leídas 27-nov-2026 salvo indicación)

1. Diario Oficial, Ley 21.855, 23-nov-2026, CVE 2907953 · https://www.diariooficial.interior.gob.cl/publicaciones/2026/11/23/44606/01/2907953.pdf · índice: https://www.diariooficial.interior.gob.cl/edicionelectronica/index.php?date=23-11-2026 [T1]
2. Senado, servicio de tramitación, boletín 18623-07 · https://tramitacion.senado.cl/wspublico/tramitacion.php?boletin=18623 [T1]
3. BCN LeyChile, Ley 21.719 XML (art. 2 lit. g, art. 16 ter) · https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=1209272 [T1]
4. BCN LeyChile, servicio XML `obtxml` (ids 8201, 13560, 207436, 28650, 167766, 1209272, 1174663, 28933) y aviso de API con API-KEY en https://nuevo.leychile.cl/servicios/Consulta/obtxml [T1]
5. Diario Oficial, condiciones de reutilización · https://www.diariooficial.interior.gob.cl/condiciones/ [T1]
6. Diario Oficial, Decreto exento 28 MINVU (31-jul-2026, publicado 10-ago-2026), NCh433:2026 y otras · https://www.diariooficial.interior.gob.cl/publicaciones/2026/08/10/44521/01/2850138.pdf [T1]
7. MINVU, Normas Técnicas Obligatorias · https://normastecnicas.minvu.cl/ (enlazado desde https://www.minvu.gob.cl/marco-normativo/) [T1]
8. BCN LeyChile, Ley 17.336 XML, arts. 11 y 71 B a 71 S · https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=28933 [T1]
9. BCN LeyChile, OGUC XML, `fechaVersion` por artículo · https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=8201 [T1]
10. Diario Oficial, Res. Ex. 38 DT (26-abr-2024, publicada 9-may-2024), CVE 2489163 · https://www.diariooficial.interior.gob.cl/publicaciones/2024/05/09/43846/01/2489163.pdf [T1]
11. SII, Términos y condiciones del sitio, punto 4 «Uso de sistemas automáticos de web scraping» · https://www.sii.cl/sobre_el_sii/terminos_sitio_web.html [T1]
12. Centro Sismológico Nacional, Uso de datos · https://www.sismologia.cl/accesos/uso-de-datos.html [T1]
13. MINVU geoide ArcGIS REST · https://geoide.minvu.cl/server/rest/services/IPT?f=pjson · https://geoide.minvu.cl/server/rest/services/IPT/PRC_Coquimbo/FeatureServer?f=pjson [T1]
14. Subsecretaría de Previsión Social, Decreto 44 (PDF) · https://previsionsocial.gob.cl/wp-content/uploads/2025/01/Decreto-44_27-JUL-2024.pdf ; ISL · https://www.isl.gob.cl/decreto-44/ ; Segundo informe DS 44 (18-mar-2026) · https://previsionsocial.gob.cl/wp-content/uploads/2026/03/SEGUNDO-INFORME-DS44-18032026.pdf [T1, resumen]
15. DT, DS 44 · https://dt.gob.cl/portal/1626/w3-article-127643.html [T1, extracto de búsqueda]
16. DT, ORD. N°75 (29-ene-2026) · https://www.dt.gob.cl/legislacion/1624/w3-article-128923.html [T1]
17. MINVU, documentos técnicos (Circular DDU 514, itemizados DS 27, Res. Ex. 852/2020) · https://www.minvu.gob.cl/marco-normativo/ [T1, existencia]
18. Planbim, Estándar BIM para Proyectos Públicos (jun-2019) · https://construye2025.cl/wp-content/uploads/2022/07/Estandar-BIM.pdf [T1, existencia]
19. The Clinic (10-jul-2026), Hacienda no incluye norma de minería de datos · https://www.theclinic.cl/2026/07/10/hacienda-no-incluye-polemica-norma-que-vulneraba-el-derecho-de-autor-en-nuevas-indicaciones-a-megarreforma/ ; LexLatin, art. 71 T · https://lexlatin.com/reportajes/derecho-autor-inteligencia-artificial-debate-articulo-71-t-chile [T2]
20. ACHS, ficha excavaciones (NCh 349, NCh 1508) · https://achs.cl/docs/librariesprovider2/empresa/centro-de-fichas/trabajadores/ficha-38.pdf ; UDD/ACHS, andamios (NCh 997-999, 2501) · https://achs.cl/docs/librariesprovider2/fucyt-proyectos/255_2020_udd-ferrada_andamios_informe-final.pdf [T2]
21. MINVU, DOM en Línea · https://www.minvu.gob.cl/dom-en-linea/ [T1, extracto]
22. INE, Permisos de edificación · https://www.ine.gob.cl/estadisticas-por-tema/industria-energia-y-construccion/permisos-de-edificacion [T1, existencia]
23. DMC, documentación de servicios JSON · https://climatologia.meteochile.gob.cl/application/documentacion/getDocumento/2 [T1, extracto]
24. SHOA CITSU (presentación 2024) · https://www.achm.cl/wp-content/uploads/2023/12/SHOA-2024-CITSU.pdf ; UN-SPIDER · https://un-spider.org/es/node/11351 [T2]
25. ChileCompra, API · https://www.chilecompra.cl/api/ ; licitación del nuevo portal API (ago-2026) · https://www.chilecompra.cl/2026/08/participa-de-la-licitacion-para-el-servicio-de-diseno-y-desarrollo-del-nuevo-portal-api-de-mercado-publico/ [T1, extracto]
26. Pauta (16-nov-2026), CChC proyecta repunte 2027 · https://www.pauta.cl/actualidad/2026/11/16/cchc-proyecta-repunte-de-la-construccion-en-2027-impulsado-por-inversion-productiva-y-recuperacion-de-la-vivienda.html [T2]
27. DT, pronunciamientos sobre cámaras (Dictamen 2328/130 citado) · https://www.dt.gob.cl/legislacion/1611/w3-article-127042.html ; Dictamen 388/32 · https://www.dt.gob.cl/legislacion/1624/w3-article-129528.html ; Diario Constitucional (10-sep-2026) · https://www.diarioconstitucional.cl/2026/09/10/direccion-del-trabajo-permite-sistemas-de-alerta-de-fatiga-pero-prohibe-usar-sus-datos-para-sancionar-o-despedir/ [T1 extractos + T2]
28. USGS FDSN Event · https://earthquake.usgs.gov/fdsnws/event/1/ [T1, endpoint probado]
29. datos.gob.cl, API CKAN `license_list` · https://datos.gob.cl/api/3/action/license_list [T1]

---

## Cierre

- **Fuentes consultadas:** 29 (19 T1 leídas o probadas directamente; resto T2 o extractos).
- **No verificado:** ver §9.
- **Espera aprobación (L1, Rodrigo):** (a) correo al INN pidiendo licencia de NCh para IA; (b) correo al CSN pidiendo autorización de uso comercial; (c) solicitud de API-KEY LeyChile y ticket Mercado Público con la cuenta del equipo (reversibles, sin costo conocido). Los tres se redactan como borrador; envía Rodrigo.
- **Propuesta:** corregir 21.719 → 15-oct-2027 en cualquier material previo que diga 1-dic-2026.
- **Siguiente paso:** el equipo de desarrollo arma la ingesta P0 (filas 1 a 16) antes del 15-dic; revisión legal de §1.2 y §4; nadie promete control de asistencia propio.
