# Alertín · Mapa ConTech Chile y con qué software se puede integrar · 27-nov-2026

**Autor:** Investigación asistida por IA (borrador interno, no sale sin revisión de una persona)
**Sirve a:** Alertín (qué conectores construir primero), equipo del Hack CChC 2026 (18-20 dic: qué integración se muestra en vivo), conversación con constructoras (con qué software trabajan) y posibles alianzas con proveedores.
**Lee antes:** `04-mercado-competencia-chile.md` (ObraLink, Spybee, Foco PrevenIA, Buk, GeoVictoria e iConstruye ya están ahí). Este informe agrega el mapa completo y el estado de las APIs; no repite el análisis competitivo.

**Convención.** `[V]` = leído en la fuente hoy (página, portal de desarrolladores o especificación). `[I]` = inferido, de terceros o de un extracto de buscador. «(vendedor)» = el dato sale de la web del propio proveedor: es T1 sobre sí mismo, no auditado. Fecha de lectura: 27-nov-2026.
**Facilidad de integración:** *alta* = docs públicas + autenticación por clave/OAuth + sandbox o plan gratis; *media* = docs públicas pero credenciales por cliente o contrato; *baja* = sin docs públicas, solo exportación o acuerdo comercial.

---

## 0. Titulares

1. **El Mapa ConTech existe y está vivo:** lo publica la **CChC con su programa Construir Innovando** en `mapacontech.cl` (sitio rehecho en 2025, última publicación 24-sep-2026). Tiene **79 fichas en Chile de 74 empresas** (139 fichas en 6 países) y las clasifica en 9 servicios, 4 procesos y 13 tecnologías [V, sitemap y 79 fichas leídas] [1]. Ninguna ficha publica clientes ni API: eso hubo que buscarlo en cada proveedor.
2. **«Calidad Cloud» sí existe, y es la mejor puerta de entrada en calidad:** tiene **API pública documentada en Swagger** (`developers.calidadcloud.com`, clave `x-api-key`) con endpoints de proyectos, unidades, **partidas**, fichas y revisiones de calidad, recepción y **guías de despacho y ensayos de hormigón** [V] [2]. Su web muestra logos de Echeverría Izquierdo, Besalco, Inarco, EBCO, DVC, Exxacon y Mena y Ovalle, entre otros (vendedor) [3].
3. **iConstruye ya abrió un portal de desarrolladores:** `developers.iconstruye.com` lista **13 APIs con OAuth2**: Compra, Recepción, Pedidos de Materiales, Cotizaciones, DTE (facturas, boletas de honorarios), Pago, Rendiciones y Nóminas [V] [4]. Esto corrige el `04` §1, que decía «API solo en Subcontratos; bodega sin documentación».
4. **Asistencia: Talana es la más abierta, Buk sigue sin docs oficiales visibles.** Talana tiene portal propio con turnos, tarjetas de reloj control, enrolamientos y webhooks [V] [5]. GeoVictoria publica un PDF de API GV3 (2021) [V existencia] [6]. Buk solo aparece documentado en un espejo de terceros (apis.io), con API de marcaciones, inasistencias, turnos y webhooks [I, T2] [7].
5. **De 79 fichas chilenas del mapa, solo 4 tienen API pública verificada** (Calidad Cloud, iConstruye, Luuk, eSkuad) y una quinta declarada sin docs leídas (Kizeo) [V/I]. El resto se integra por exportación (Excel, PDF, IFC) o por acuerdo. **En total verifiqué 17 APIs públicas** entre locales e internacionales (§3, §5).
6. **Las internacionales están todas abiertas:** Autodesk APS (Forma/ACC), Procore, Trimble Connect, Bentley iTwin, Fieldwire, Catenda, Oracle P6 y SAP tienen docs públicas [V]; Dalux (SwaggerHub, clave solo con licencia empresa) y Aconex (guías por módulo, BCF API) [V extracto de su propia ayuda] [8][9].
7. **Para el hack, una sola integración real y honesta:** leer partidas y fichas desde **Calidad Cloud** si una socia CChC presta una clave de solo lectura antes del ~10-dic; si no llega, **Procore con su sandbox gratuito de desarrollador** (lectura y escritura real, webhooks) más IFC y BCF como estándar abierto. No decir «integrado con Buk/iConstruye» sin haberlos llamado (§6).

---

## 1. El Mapa ConTech Chile

| Campo | Dato | Marca |
|---|---|---|
| Quién lo publica | Cámara Chilena de la Construcción (CChC) y su programa **Construir Innovando**. «Curatoría realizada por» con logos de CChC, Construir Innovando, CIUC, Open Beauchef, ProChile, CTEC, Brinca, Nodo de Innovación, Melón, Polpaico y Constructora Carrán | [V, `/sobre-la-iniciativa`] [1] |
| Método | Scouting anual con revisión técnica y estratégica de expertos de Construir Innovando, la CChC y partners; entran «solo las que cumplen criterios de impacto, innovación y escalabilidad» | [V] [1] |
| Versiones | 1.ª: 2021 (lanzada con Construye2025, ~50 soluciones) [I, Descubre.vc] [10]; 2.ª: 2023, «más de 50 startups» en servicios/proceso/tecnología [I, suplemento DF] [10]; vigente: sitio Webflow `mapacontech.cl`, última publicación **24-sep-2026** [V, cabecera HTML] | mixta |
| URL | https://www.mapacontech.cl (países: `/chile`, `/peru`, `/colombia`, `/argentina`, `/uruguay`, `/costa-rica`). Mapas hermanos: Medio Ambiente (`mapamedioambiente.cl`) y Métodos Modernos (`mapammc.cl`) | [V] |
| Postulación | Formulario Tally `tally.so/r/wgkRb1`; el próximo proceso se anunciaba para marzo de 2026 | [I, extracto del formulario] |
| Tamaño | **79 fichas en Chile (74 empresas; PlanOK tiene 4 fichas y Hilti 3)**; 139 fichas en total en 6 países | [V, sitemap] |
| Taxonomía oficial: **Servicios** (fichas en Chile) | Gestión de proyectos y obra (45) · Digitalización de proyectos (38) · Administración y mantenimiento inmobiliario (21) · Seguridad (15) · Materiales y métodos constructivos (13) · Marketplaces (13) · Diseño e ingeniería (11) · Planificación urbana (11) · Inversión y financiamiento inmobiliario (5) | [V, conteo propio sobre las 79 fichas] |
| **Procesos** | Desarrollo · Planificación · Construcción · Operación | [V] |
| **Tecnologías** | Desarrollo web (30) · RA e IA (19) · Datos y analítica (14) · IoT (13) · Blockchain (13) · BIM (11) · Digitalización de procesos (10) · Nuevos materiales (5) · Prefabricación (4) · Gestión en la nube (1) · Electroquímica (1) · Mobile/microlearning (1) | [V] |

**Lo que el mapa no tiene [V]:** clientes, precios, APIs, ni a los grandes que usan las constructoras (Procore, Autodesk, Dalux, Buk, GeoVictoria, Talana, Softland, Defontana, SAP, Rex+). Es una vitrina de startups curada por la CChC, no un censo de uso. Para «qué usa cada constructora» hay que cruzar con las webs de los proveedores (§2-§4).

---

## 2. Las 79 fichas de Chile, reagrupadas por lo que importa a Alertín

La categoría es mía (la taxonomía del mapa mezcla inmobiliario y obra). «API» = estado verificado hoy en la web del proveedor.

### 2.1 Planificación, avance y gestión de obra (núcleo de Alertín)

| Solución (empresa) | Qué hace (ficha) | API / exportación | Facilidad |
|---|---|---|---|
| **Calidad Cloud** | Calidad y productividad, de excavaciones a postventa; también prevención SST y benchmark | **API pública Swagger** (§3.1); integra SharePoint, Procore, Autodesk, SAP, Drive, Dropbox, HubSpot (vendedor) | **Alta** [V] |
| **Foco en Obra** | Suite: planificación (Last Planner), avance, calidad, productividad, prevención (PrevenIA), costos | «Se integra con una amplia gama de plataformas» (vendedor); sin docs públicas | Baja [V] |
| **OnStageObra** | Calidad y avance con IA predictiva, visor de planos/IFC/Revit, 5D | Lee DWG, PDF, IFC, Revit; integración con EPLA; sin API pública | Baja-media [V] |
| **Bimtrazer** | IA sobre modelo BIM: secuencia óptima, % avance, atraso en días, gemelo digital | «Nos integramos con las herramientas de productividad más usadas»; sin docs | Baja [V] |
| **ObraLink** | Cibot en grúa, avance de hormigón/moldaje vs BIM, HH | Sin API pública (ver `04`) | Baja [I] |
| **Holo** | 4D, Takt, Last Planner, BIM y RA | Sin API pública | Baja [V] |
| **Kubic** | BIM + análisis algorítmico, KPIs | Web mínima; sin docs | Baja [V] |
| **Followit** | App que conecta oficina técnica y obra; **genera EP según avance real** | Sin API pública | Baja [V] |
| **Crew Plan** (Incoval) | Last Planner por hora (estado de tareas por color) | Sitio no respondió | Sin dato |
| **Mawi** | Licitaciones, presupuesto, seguimiento diario, inspecciones, RFI; importa Excel y «Smart Budget» | Sin API pública | Baja [V] |
| **Nearway** | Flujos configurables de inspección y avance, offline | «Nos integramos con todo tipo de sistemas (IN y OUT)» (vendedor); sin docs | Media [V] |
| **Besimplit** | Producción, costos, certificaciones, petróleo, máquinas y camiones (obra civil) | Sin API pública | Baja [V] |
| **Nubatic** | Presupuesto y avance en tiempo real, OC con firma, inventario por unidad | Sin API pública | Baja [V] |
| **Nupav** | Todas las etapas, alertas tempranas | Web sin contenido legible | Sin dato |
| **ConProjecto** | Costos, OC, flujo de caja con IA | «Nos integramos con iConstruye, ConstruIt, SAP, Buk» (vendedor) | Baja (sin docs) [V] |
| **Proactiveoffice.com** | Iniciativas, proyectos y contratos, integrable | Sin docs | Baja [I] |
| **BrickWorks** | Servicio de planificación en MS Project, 360° y dron | Archivos MS Project | Baja [V ficha] |
| **BeeRuf / APOLO** | Pruebas eléctricas de estanqueidad + plataforma de avance y calidad | Sin docs | Baja [V ficha] |
| **Didox (Digitech)** | Flujos documentales digitales | Sitio bloqueó la lectura | Sin dato |

### 2.2 Terreno: formularios, checklist, comunicación

| Solución | Qué hace | API | Facilidad |
|---|---|---|---|
| **Luuk** | Controles diarios: EPP, ingresos, checklist de maquinaria, incidencias; offline | **API REST + webhooks documentados** en `luuk.cl/docs` y `/integraciones`; Power BI | **Alta** [V] [11] |
| **eSkuad** | Formularios móviles offline, integra ERP/BI/SAP «vía API o base intermedia» | **«API docs: full API reference»** en Notion público | **Media-alta** [V enlace; contenido no renderizado] [12] |
| **Kizeo Forms** | Formularios configurables (ingreso a obra, material, incidentes) | API REST conocida del producto; no logré abrir la doc hoy | Media [I] |
| **Kraaft** | Chat de obra con fotos geolocalizadas; integra SharePoint | Sin docs | Baja [V ficha] |
| **Flip** | Microlearning para trabajadores de terreno | — | — |

### 2.3 Prevención / SST

| Solución | Qué hace | API | Facilidad |
|---|---|---|---|
| **Tazki** | HSEC, planificación con PEC Mutual, hallazgos; clientes con logo: EBCO, Echeverría Izquierdo, Icafal, Ingevec, Socovesa, Santolaya (vendedor) | Exporta Excel; sin API pública | Baja [V] [13] |
| **CanarIA (Neos AI)** | «SafetyAgent»: documentación de prevención por voz y riesgos por cámaras existentes | Sitio bloqueó la lectura | Sin dato |
| **SafetyMind** | Visión artificial sobre cámaras existentes | Sitio bloqueó la lectura | Sin dato |
| **Luuk** | (ver 2.2) EPP y checklist | API + webhooks | Alta |
| **Pignus Rehaviour**, **Yoy**, **IMOVA** | Capacitación conductual con RV/RA | — | No es integración |
| **Discóbolo** | Certificados de trabajadores verificables (blockchain) | Sin docs | Baja |
| **ON!Track (Hilti)** | Activos, herramientas, certificaciones de seguridad | API existe en el mercado global; la URL que probé dio 404 | Media [I] |

### 2.4 Bodega, compras, costos, equipos

| Solución | Qué hace | API | Facilidad |
|---|---|---|---|
| **iConstruye** | Abastecimiento, OC, recepción, bodega, DTE, pagos, marketplace; «+1,5 k empresas» (vendedor) | **Portal de desarrolladores, 13 APIs, OAuth2** (§3.2) | **Media** (credencial por cliente) [V] |
| **Adam (INQSOL)** | Activos arrendados: moldajes, equipos, herramientas | Sin docs | Baja |
| **Sharemaq**, **Rendalomaq**, **Grupo TusMaquinas**, **Wymaq** | Arriendo y datos de maquinaria | Sin docs | Baja |
| **Corte y Doblado** | Del modelo a la planta de acero (enfierradura) | Sin docs | Baja |
| **ECMAT**, **BorK** | Inteligencia de precios de materiales | Sin docs | Baja |
| **Recylink**, **ReBuilding**, **Revaloriza** | Residuos y RCD | Sin docs | Baja |

### 2.5 Monitoreo, IoT y sensores

| Solución | Qué hace | API | Facilidad |
|---|---|---|---|
| **Nawi** | Monitoreo ambiental IoT (ruido, material particulado) con alertas a vecinos | Sitio bloqueó la lectura | Sin dato |
| **Sistema Oval (TEDS)** | Monitoreo ambiental, geoespacial, satélite | Sin docs | Baja |
| **Huella Estructural** | Salud estructural en tiempo real (sismo) | Sin docs | Baja |
| **Boetek** | Central térmica prefabricada con monitoreo | — | No aplica |

### 2.6 BIM y diseño

**Bimtool** (catálogo BIM de productos), **BIM by Hilti** y **PROFIS** (diseño de anclajes), **Spay cork / Isolcork** (plugin Revit de colgadores), **BuildaLab** (configuraciones tempranas), **Replikes** (gemelos digitales), **IGEO / Velociti** (gemelo para O&M). Todas exportan a Revit/IFC por definición; ninguna publica API [V fichas]. Relevancia para Alertín: baja (son de diseño, no de obra en curso).

### 2.7 Inmobiliario, venta, postventa y ciudad (fuera del foco de obra)

PlanOK (Comercial, Documentos, Postventa, iClavis), BREAL, Bheed, Cliperty, ComunidadFeliz, Pop Estate, Plan Go/SellGO, TOCTOC, PortalTerreno, Citify, Cidatum, BAUDATA, Big Data (Vulcanus), EPECI, Homespotter, Wbuild, Paperlux, Binario Tech, Yaku, Vetro+. **Excepción útil: PlanOK Documentos** (gestión documental de proyectos) y **PlanOK Postventa** (la observación de postventa vuelve a la partida), sin API pública: «integración a ERP» declarada [V].

---

## 3. Software chileno o regional clave fuera del mapa, con su API

| Software | País | Qué hace | Clientes chilenos conocidos | API pública documentada | Webhooks | Exportación | Facilidad |
|---|---|---|---|---|---|---|---|
| **Calidad Cloud** | Chile (opera en PE, CO, CR, MX, BR) | Calidad, recepción, postventa, hormigón, SST | Echeverría Izquierdo, Besalco, Inarco, EBCO, DVC, Exxacon, Mena y Ovalle, Inmobiliaria Manquehue, ICF, Carza, Lo Campino, Urbana, VyV Bravo (vendedor) [3]; «+200 clientes, 13.000 usuarios» [I, prensa] | **Sí** [V]: https://developers.calidadcloud.com · base `…execute-api.us-east-1.amazonaws.com/v1`, `x-api-key`. **17 endpoints, 16 GET + 1 POST** (`/proyectos`, `/unidades`, `/calidad/partidas`, `/calidad/fichas`, `/calidad/revisiones`, `/calidad/kpi/{kpi}`, `/recepcion/*`, `/hormigon/fichas`, `/hormigon/kpi/{kpi}`, `POST /trabajadores`) | No documentados | Excel/PDF [I] | **Alta** |
| **iConstruye** | Chile (CO, MX) | Compras, bodega, DTE, subcontratos, pagos | «70 % de las grandes cotizan en iConstruye» (vendedor, `04`); testimonios Euroconstructora, Easy (vendedor) | **Sí** [V]: https://developers.iconstruye.com/docs · OAuth2; Compra v2 (4), Recepción (3), Pedidos de Materiales (3), Cotizaciones (4), DTE Facturas (9), Consulta DTE (7), Boleta Honorarios (4), Pago (2), Rendiciones v3 (1), Nóminas (7), IP Ranges | No vistos | Excel | **Media** |
| **Talana** | Chile (PE) | Remuneraciones, asistencia, turnos | Logos no leídos | **Sí** [V]: https://developers.talana.com (índice `llms.txt`): turnos, asignación de turnos, tarjetas reloj control, enrolamientos, ausentismos | **Sí**, sección Webhooks [V] | Excel | **Media** (token por empresa) |
| **GeoVictoria** | Chile (15 países) | Asistencia: reloj, app, cuadrillas, facial; «+20.000 empresas» (vendedor) | Página de construcción muestra Ingevec, Aconcagua, Armas, Eurocorp, Ictino (vendedor, versión Venezuela del sitio) [14] | **Sí, PDF** API GV3 (2021) [V existencia, `04`] [6]; sin portal moderno | No vistos | Excel | **Media** |
| **Buk** | Chile (PE, CO, MX, BR) | Remuneraciones, asistencia, marcaciones | Logos generales (Falabella, Tur Bus, UC Christus…), ninguna constructora visible en la portada [V] | **Solo espejo de terceros** (apis.io): Colaboradores, marcaciones/clockings, inasistencias, turnos, días trabajados; `auth_token` en header; marcaciones con `x-provider-name`/`x-provider-token` [I, T2] [7] | AsyncAPI de webhooks en el espejo: avisan el cambio sin traer el registro [I] | Excel | **Media** (confirmar con Buk) |
| **Rex+** | Chile | Remuneraciones y RR.HH.; anuncia **MCP** y agente «SmartRex» | — | Centro de integraciones; MCP anunciado [V portada]; sin docs de API leídas | — | — | Media [I] |
| **Softland** | Chile | ERP, RR.HH. | — | Página «APIs e Integraciones» (contabilidad, conciliación) [V existencia]; sin referencia técnica abierta | — | — | Baja-media [I] |
| **Defontana** | Chile | ERP pyme | — | Token API se activa desde administrador (caso Rindegastos) [I, ayuda Intercom]; **sin docs públicas** | — | — | Baja [I] |
| **Nubox** | Chile | Contabilidad y facturación pyme | — | **Sí** [V]: https://developers.nubox.com | — | — | Media |
| **SAP** (S/4HANA, Business One) | Global | ERP de grandes constructoras | Calidad Cloud y ConProjecto declaran integrarse con SAP (vendedor) | **Sí** [V]: https://api.sap.com · B1 Service Layer [V help.sap.com] | Eventos según producto | — | Media-baja (por cliente) |
| **PlanOK** | Chile | Inmobiliario, documentos, postventa | «+240 clientes» [I, `04`] | No pública | — | — | Baja |
| **ObraLink** | Chile | Avance por cámara en grúa | Boetsch, Echeverría Izquierdo (`04`) | No pública | — | — | Baja (alianza) |
| **Mercado Público** | Chile | Licitaciones del Estado | — | **Sí** [V]: https://www.chilecompra.cl/api/ (ticket gratuito) | — | JSON | Alta (útil para prospección, no para obra) |

---

## 4. Plataformas internacionales y su API

| Plataforma | Uso en Chile | API pública (URL) | Webhooks | Estándares abiertos | Facilidad |
|---|---|---|---|---|---|
| **Autodesk Platform Services (Forma Build, ex ACC)** | Grandes y medianas con Revit; Calidad Cloud declara integración (vendedor) | **Sí** [V]: https://aps.autodesk.com/en/docs/acc/v1/overview/ (issues, assets, RFIs, docs, locations) | **Sí** [V]: https://aps.autodesk.com/en/docs/webhooks/v1/developers_guide/overview/ | IFC por Model Derivative (se cobra por token, `04`) | **Alta** técnica; requiere hub del cliente |
| **Procore** | Casos públicos: Fundamenta (Chile) [I extracto], Edificar (país sin confirmar) [15] | **Sí** [V]: https://developers.procore.com | **Sí** [V]: https://developers.procore.com/documentation/webhooks | Importa IFC/BCF vía partners [I] | **Alta** (sandbox gratuito de desarrollador [I, conocido; confirmar al registrarse]) |
| **Trimble Connect** (Tekla) | Estructuras de acero y hormigón, Tekla | **Sí** [V]: https://developer.trimble.com/docs/connect (Core, Model, Issues, SDK JS/.NET; anuncia **cliente MCP**) | Sí [I] | IFC, BCF Topics [I] | **Alta** |
| **Bentley iTwin** | Infraestructura, minería | **Sí** [V]: https://developer.bentley.com/apis/ (incluye *Project Scheduling*, *Reality Modeling*, *Issues*) | Sí [I] | IFC, iModel | Media-alta |
| **Dalux** | un prospecto (memoria `04`); obras con BIM en sitio | **Sí**, SwaggerHub (Build API y FM API); clave por «API identity», las claves antiguas vencieron el 28-feb-2026; **solo con licencia empresa**, se pide al Customer Success | No mencionados | IFC, BCF [I] | **Media** [V extracto de su soporte] [8] |
| **Fieldwire** (Hilti) | Pymes y subcontratos | **Sí** [V]: https://developers.fieldwire.com (API v3.1, OpenAPI) | Sí [I] | PDF/planos | **Alta** |
| **Oracle Aconex** | Megaproyectos, minería, infraestructura | **Sí** [V extracto]: https://help.aconex.com/apis/getting-started-with-apis/ (Documents, Mail, Field, Cost, Models con **BCF API**) | — | BCF | Media (sandbox «Training & Practice») [9] |
| **Oracle Primavera P6** | Infraestructura, MOP, minería | **Sí** [V]: REST + `openapi.json` en docs.oracle.com | — | XER/XML | Media |
| **MS Project / Excel** | Programa de casi todas las obras [I, `04`] | Archivos (`.mpp`, XML, `.xlsx`); Graph para Project Online | — | — | Alta por archivo |
| **Catenda (Bimsync)** | CDE openBIM | **Sí** [V]: https://developers.catenda.com (Project, Model, Document, Organization API) | — | IFC, **BCF API** | **Alta** |
| **OpenSpace** | Captura 360°, megaproyectos | Integraciones con Procore, Autodesk, P6, MS Project, Excel [V]; Track API (`04`) | — | — | Media |
| **Evercam** (cámaras de obra) | Global | API «Request API Access» [V]: https://www.evercam.com/ie/api | — | BIM integration | Media (por solicitud) |
| **OxBlue / EarthCam / DroneDeploy / Pix4D** | Global | No verifiqué docs hoy (404 o Cloudflare) | — | — | Sin dato [I] |
| **Sensores de hormigón (SmartRock/Giatec, Maturix)** | SmartRock usado en obras chilenas de hormigón masivo [I, tesis U. de Chile 2019]; NCh3565 regula el método de madurez [I] | No verifiqué docs hoy (404/400) | — | — | Sin dato [I] |
| **WhatsApp Business Cloud API** | Canal de terreno de facto | **Sí** [V]: developers.facebook.com | Sí | — | Alta (canal, no fuente de dato) |

---

## 5. Top 10 integraciones para Alertín (impacto × facilidad)

Impacto = cuánto mueve los 3 casos del `04` §5 (avance → EP, HH por partida, SST sin papeleo) y cuántas socias CChC lo usan. Facilidad = §0.

| # | Integración | Para qué la usa Alertín | Impacto | Facilidad | Qué falta |
|---|---|---|---|---|---|
| 1 | **Calidad Cloud** (GET partidas, fichas, revisiones, unidades, hormigón) | Avance por partida y unidad ya inspeccionado; despacho y ensayos de hormigón; cerrar el ciclo calidad → avance → EP | Alto (constructoras grandes de la CChC en su web) | Alta | Una clave de un cliente o un acuerdo con Calidad Cloud |
| 2 | **iConstruye** (Recepción, Pedidos de Materiales, Compra, DTE) | Consumo de material vs avance (pérdidas), recepción vs partida, borrador de EP | Alto | Media | Credencial OAuth2 por cliente |
| 3 | **Autodesk APS / Forma** (issues, locations, docs, webhooks) | Modelo y observaciones donde ya trabaja el equipo BIM | Alto donde hay Forma | Alta | Hub del cliente; Model Derivative tiene costo |
| 4 | **IFC + BCF abierto** (Catenda, Trimble Connect, Aconex Models, Dalux) | Leer el modelo y devolver hallazgos como BCF a cualquier CDE: un conector para varios | Alto | Alta | Nada (estándar) |
| 5 | **Talana** (turnos, reloj, enrolamientos, webhooks) | HH por cuadrilla y partida (KPI IPLC) | Alto | Media | Token por empresa; datos personales agregados (Ley 21.719) |
| 6 | **GeoVictoria** (API GV3) | Ídem, con marcaje de cuadrillas en obra | Alto | Media | Docs de 2021; confirmar versión vigente |
| 7 | **Buk** (marcaciones, inasistencias, turnos) | Ídem | Alto | Media | Docs oficiales no visibles; confirmar con Buk |
| 8 | **Procore** (REST + webhooks) | Observaciones, daily logs, RFIs, inspecciones | Medio en Chile | **Alta** (sandbox) | Nada para demo; clientes chilenos escasos |
| 9 | **Luuk** (API + webhooks) | Evidencia SST (EPP, checklist, incidencias) unida a partida y elemento | Medio | Alta | Cliente con Luuk |
| 10 | **Dalux** (Build API) | Obras con Dalux (un prospecto) | Medio | Media | Licencia empresa + clave del CSM |

Transversales que no cuento como «integración con el software de la constructora»: WhatsApp Cloud API (canal), MS Project/P6/Excel por archivo (programa), Mercado Público (prospección).

---

## 6. Qué se puede demostrar honestamente en el Hack (18-20 dic)

**Regla:** una integración en vivo contra una API real, con datos de prueba declarados; lo demás va en la lámina como «hoja de ruta», nunca como «integrado».

| Opción | Qué se ve en vivo | Requisito | Riesgo |
|---|---|---|---|
| **A (preferida si llega la clave): Calidad Cloud solo lectura** | Alertín lee `/calidad/partidas` y `/calidad/revisiones` de un proyecto real, cruza con el IFC y propone el avance por partida | Clave de una socia CChC cliente de Calidad Cloud o de Calidad Cloud mismo, **pedida antes del ~10-dic** | Datos de un cliente en un escenario público: usar un proyecto cerrado o anonimizado; sin datos de trabajadores (`/calidad/fichas/trabajadores` no se llama) |
| **B (plan seguro): Procore sandbox + IFC/BCF** | Alertín detecta un desvío contra el IFC, crea una *Observation* en el sandbox de Procore y recibe el webhook de vuelta; exporta el mismo hallazgo como BCF | Cuenta gratuita de desarrollador Procore [I, confirmar al registrarse] | Procore es poco usado en Chile: decirlo, y mostrar que el conector BCF sirve a Dalux/Trimble/Aconex/Catenda |
| No hacer | «Integrado con Buk, iConstruye y GeoVictoria» en la lámina | — | Sin haberlos llamado es humo; el jurado puede tener esos sistemas |

Recomendación (decide el equipo): construir **B** ya y pedir **A** en paralelo por correo de Rodrigo (borrador, no envío). Si A llega a tiempo, se muestra A y B queda como respaldo.

---

## 7. Verificación adversarial

| Conclusión | Qué la contradice | Resolución |
|---|---|---|
| El Mapa ConTech lo publica la CChC | El dominio no dice CChC y la curatoría lista 12 instituciones | La página «Sobre la iniciativa» nombra a Construir Innovando y la CChC como responsables del scouting; los demás son partners [V] |
| 79 soluciones en Chile | La portada dice «Mostrando 0 de 64 resultados» y «40 soluciones en Chile» | Son contadores de la plantilla Webflow; el sitemap tiene 79 URL `ch-*` y abrí las 79 [V]. Varias fichas «chilenas» son empresas extranjeras con cobertura en Chile |
| Calidad Cloud tiene API utilizable | El Swagger es de feb-2025 y solo lectura (salvo trabajadores) | Para Alertín, leer basta; escribir avance no está disponible: se devuelve el hallazgo por BCF u otro canal |
| Clientes de Calidad Cloud | Son logos en su web | Marcado «(vendedor)»; no citar hacia afuera sin confirmación del cliente |
| iConstruye tiene API de bodega | El portal no tiene una API llamada «Bodega» | Tiene Recepción y Pedidos de Materiales, que cubren el ingreso y la demanda; el consumo y los traspasos entre obras no aparecen [V]. Corrige parcialmente el `04` |
| Buk tiene API | Solo la vi en un espejo de terceros | [I] hasta tener la doc oficial o una respuesta de Buk |
| Procore tiene sandbox gratis | No lo abrí hoy | [I]: confirmar al crear la cuenta antes de comprometer la demo B |

## 8. Afirmaciones que este research corrige

1. `04` §1 y §9: «iConstruye declara API solo en Subcontratos; bodega sin docs» → **desactualizado**: hay portal con 13 APIs y OAuth2 (Compra, Recepción, Pedidos de Materiales, DTE, Pago, Nóminas, Rendiciones) [V].
2. `04` §1: «Talana: sin docs públicas» → **falso hoy**: `developers.talana.com` con webhooks [V].
3. `04` §9: «API de Dalux y Aconex no verificadas» → ambas documentadas en su propia ayuda [V extracto]; Dalux exige licencia empresa.

## 9. Incertidumbres y no verificado

- No abrí: docs de Buk oficiales, Kizeo, Hilti ON!Track, OxBlue, EarthCam, DroneDeploy, Pix4D, Giatec, Maturix (404, 400 o Cloudflare). Sitios que bloquearon la lectura: CanarIA, SafetyMind, Didox, Nawi, Crew Plan, ObraLink (esta vez).
- El contenido de la doc pública de eSkuad (Notion) no se renderizó: verifiqué el enlace, no los endpoints.
- No hice la búsqueda de licitaciones en Mercado Público para ver qué software compran las constructoras públicas: queda como siguiente paso.
- «Qué constructora usa qué»: solo hay logos de vendedores; ninguna constructora lo publica. Antes de la demo, preguntarles directo a las socias del piloto.
- Nada de este informe es cifra verificada para uso externo.

## 10. Fuentes (leídas 27-nov-2026)

1. Mapa ConTech: https://www.mapacontech.cl · https://www.mapacontech.cl/sobre-la-iniciativa · `sitemap.xml` (79 fichas `/soluciones/ch-*` leídas una por una).
2. Calidad Cloud API: https://developers.calidadcloud.com/ (Swagger `ccloud-oficial-v1-swagger-apigateway.0000137.json`, versión 2025-02-12).
3. Calidad Cloud, portada con integraciones y logos de clientes: https://www.calidadcloud.com
4. iConstruye Dev Portal: https://developers.iconstruye.com/docs
5. Talana Dev Portal: https://developers.talana.com/ y https://developers.talana.com/llms.txt
6. GeoVictoria API GV3 (PDF): https://wiki.geovictoria.com/wp-content/uploads/2021/07/API-GV3.pdf ; https://www.geovictoria.com/llms.txt
7. Buk en apis.io (tercero): https://apis.io/providers/buk/ · https://apis.io/apis/buk/buk-clockings-api/ · https://apis.io/asyncapis/buk/buk-webhooks/
8. Dalux, «API identities in Dalux Build API»: https://support.dalux.com/hc/en-us/articles/20892369915292 · https://support.dalux.com/hc/articles/9544314902556 (extractos vía buscador; la página bloqueó la lectura directa).
9. Aconex APIs: https://help.aconex.com/apis/getting-started-with-apis/ · https://help.aconex.com/apis/models-api-developer-guide/ (extractos).
10. Descubre.vc, lanzamiento Mapa ConTech 2021: https://www.descubre.vc/noticia/la-c-mara-chilena-de-la-construcci-n-y-construir-innovando-lanzaron-la-plataforma-mapa-contech-2021-10-19 · suplemento DF 2023: https://www.df.cl/noticias/site/docs/20230127/20230127135938/suplemento_20230130.pdf (extractos).
11. Luuk: https://luuk.cl/docs · https://luuk.cl/integraciones
12. eSkuad: https://eskuad.com (enlace a «Documentation Public API» en Notion).
13. Tazki: https://tazki.cl/
14. GeoVictoria construcción: https://www.geovictoria.com/es-ve/industrias/construccion/
15. Procore casos: https://www.procore.com/es/casestudies/fundamenta · https://www.procore.com/es/casos-de-exito/edificar (extractos).
16. APIs internacionales leídas: https://aps.autodesk.com/en/docs/acc/v1/overview/ · https://aps.autodesk.com/en/docs/webhooks/v1/developers_guide/overview/ · https://developers.procore.com · https://developers.procore.com/documentation/webhooks · https://developer.trimble.com/docs/connect · https://developer.bentley.com/apis/ · https://developers.fieldwire.com · https://developers.catenda.com · https://docs.oracle.com/cd/F37125_01/English/Integration_Documentation/rest_api/index.html · https://api.sap.com · https://developers.nubox.com · https://www.evercam.com/ie/api · https://www.openspace.ai/integrations/ · https://www.chilecompra.cl/api/
17. Otros locales: https://www.softland.com/cl/recursos/apis-e-integraciones/ · https://rexmas.com/centro-de-integraciones/ · https://conprojecto.com · https://onstageobra.cl · https://nearway.com · https://focoenobra.com · https://www.besimplit.com · https://mawi.io · https://www.holo.cl · https://bimtrazer.com · Defontana (ayuda Intercom, extracto).
18. Interno: `docs/investigacion/research/04-mercado-competencia-chile.md`.

---

**Cierre.** Fuentes: arriba (18 grupos, ~110 páginas). No verificado: §9. Espera aprobación, descompuesto: (a) que Rodrigo envíe el pedido de clave de solo lectura a Calidad Cloud o a una socia cliente (borrador del equipo; envía Rodrigo); (b) que Alertín elija la demo A o B (el equipo si hay alianza de por medio); (c) una revisión legal de el uso de datos de asistencia agregados (Talana/GeoVictoria/Buk) antes de cualquier piloto. Siguiente paso: el equipo arma el conector B (Procore sandbox + BCF) esta semana; el equipo pregunta a cada socia del piloto qué software usa, con la lista del §5.
