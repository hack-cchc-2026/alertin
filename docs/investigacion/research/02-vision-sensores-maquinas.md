# Visión por computador, sensores y máquinas en obra: qué existe para entrenar y qué hardware comprar

**Fecha:** 27-nov-2026 · **Autor:** Investigación asistida por IA · **Sirve a:** equipo Alertín (desarrollo de software,
visión y 3D), revisión legal y la decisión de compra de hardware para el Hack CChC
2026 (18-20 dic, Santiago) y para un piloto real en obra.

**Convención.** `[V]` = leído en la fuente primaria (la página del dueño del dato: repositorio, doc oficial, tienda
oficial, norma) el 27-nov-2026. `[I]` = inferido, conocimiento previo no reverificado hoy, o leído en una fuente
secundaria (revisión, agregador, prensa); cuando es secundaria se nombra. Niveles: T1 primaria, T2 secundaria, T3
social (no se usó T3). Todos los precios son USD de lista y se mueven: en 2026 la crisis de memoria RAM subió tres
veces los precios de Raspberry Pi (§3.4), así que todo precio se reconfirma el día de la compra.

---

## 0. Titulares

1. **Para entrenar EPP con permiso comercial hay poco y chico.** Lo limpio: Construction-PPE de Ultralytics (1.000
   imágenes, 12 clases, CC BY 4.0, nov-2026) [V], Hard Hat Workers (dominio público) [V], SHWD (MIT) y GDUT-HWD
   (Apache-2.0) [I, OpenConstruction]. Los grandes (MOCS 41.668 imgs, ACID 10.000, SH17 8.099) son **no
   comerciales** [V/I]. De 51 datasets abiertos de construcción, 13 (25 %) ni declaran licencia [I, OpenConstruction].
2. **El detector define la licencia del producto.** Ultralytics YOLO (YOLO11/YOLO26) es AGPL-3.0 incluso para el
   modelo que entrenás vos y también si corre detrás de una API; venderlo cerrado exige Enterprise License con precio a
   cotizar [V, ultralytics.com/license]. RF-DETR (Apache 2.0 en Nano a Large) [I, Roboflow] y SAM 2 (Apache 2.0) [V,
   Meta] son la vía sin AGPL.
3. **Los VLM (GPT-4o y similares) todavía no sirven como inspector de seguridad solo:** en ConstructionSite10k, GPT-4V
   detectó infracciones de EPP con 89,4 % de recall pero **18,2 % de precisión** (humanos: 95,6 % de precisión), y
   no ubican bien la infracción en la imagen [V, arXiv 2508.11011]. Patrón recomendado: detector rápido en el borde +
   VLM solo para narrar y verificar lo marcado + humano que confirma.
4. **«Cámara en la grúa» significa dos cosas distintas.** Versatile cuelga bajo el gancho una celda de carga con
   cámara (accesorio de izaje certificado) y mide izajes, peso y ciclos, no pisos [V/I, ENR/Construction Dive]. El
   avance por pisos se mide mejor con cámara en la pluma + fotogrametría (Pix4D CraneCamera) o con cámaras fijas
   time-lapse (OxBlue USD 200-900/mes, solar y 4G de serie) [V, oxblue.com] contra el BIM.
5. **Con máquinas, lo realista es leer, no manejar.** ISO 15143-3 (AEMP 2.0) ya expone horas, ubicación, combustible
   y códigos de falla de Cat, Deere y Komatsu por API, con credencial del dueño del equipo [V, digital.cat.com,
   developer.deere.com]. Los kits de autonomía existen (Teleo, Pronto, que compró SafeAI en ago-2025) pero se venden
   por dealer, a precio cotizado, para canteras y movimiento de tierra [I, prensa T2]. Sarcos dejó el hardware y es
   Palladyne AI desde mar-2024 [I, T2].
6. **El celular de asistencia choca con la DT.** Un registro de asistencia con valor laboral en Chile debe ser un
   sistema **certificado por un tercero y autorizado por la Dirección del Trabajo** (Res. Ex. N° 38, 26-abr-2024)
   [V, dt.gob.cl]. Alertín debería contar «quién está en la obra» para seguridad y evacuación, o leer la API de un
   proveedor ya autorizado; no reemplazar el reloj control.
7. **Kit de demo ≤ USD 500 y kit de piloto ≤ USD 5.000 son viables** (§6), con Jetson Orin Nano Super (USD 249 de
   lista al lanzamiento) [V], cámara PoE 4K con zoom (RLC-811A, ~USD 140) [V], celdas de carga + HX711, acelerómetro
   MEMS y el feed sísmico de Chile vía USGS FDSN (probado con GET hoy) [V].

---

## 1. Datasets públicos para entrenar visión en obra

Fuente agregadora principal: **OpenConstruction** (Xiong et al., arXiv 2508.11482v2), revisión sistemática de 51
datasets visuales abiertos de construcción [I, T2, leído 27-nov]. Donde pude, contrasté contra la página del dataset.

### 1.1 Tabla de datasets

| Dataset | Año | Tamaño | Qué anota | Licencia | ¿Uso comercial? | Marca y fuente |
|---|---|---|---|---|---|---|
| **Construction-PPE (Ultralytics)** | nov-2026 | 1.000 imgs · 14.863 cajas · 12 clases (helmet, gloves, vest, boots, goggles, Person, no_helmet, no_goggle, no_gloves, no_boots, forklift, no_vest) · 800/200 | Detección EPP y **ausencia** de EPP | CC BY 4.0 | **Sí**, con atribución | [V] docs.ultralytics.com/datasets/detect/construction-ppe |
| Construction-PPE (versión anterior, Dalvi et al.) | 2025 | 1.416 imgs · 11 clases | EPP | AGPL-3.0 | Sí, pero contagia AGPL | [I] páginas localizadas de Ultralytics no actualizadas |
| **Hard Hat Workers** (Northeastern Univ. China, vía Roboflow) | 2019-2022 | ~5.000-7.000 imgs (la cifra exacta varía por copia; 7.041 no verificado) | casco, cabeza sin casco, persona | Public Domain | **Sí** | [V] public.roboflow.com/object-detection/hard-hat-workers |
| **SHWD** (Safety Helmet Wearing Dataset) | 2019 | 7.581 imgs · 2 clases | casco / cabeza | MIT | **Sí** | [I] OpenConstruction Tabla 4 |
| **GDUT-HWD** | 2019 | 3.174 imgs · 5 clases | cascos por color | Apache-2.0 | **Sí** | [I] OpenConstruction Tabla 4 |
| **CHV** (Color Helmet and Vest) | 2021 | 1.330 imgs · 6 clases | casco por color, chaleco, persona | Sin licencia explícita («open for free use») | **Dudoso**: sin licencia = todos los derechos reservados | [V] github.com/ZijianWang-ZW/PPE_detection · [I] OpenConstruction «N/A» |
| **SH17** | 2024 | 8.099 imgs · 75.994 instancias · 17 clases | EPP industrial | CC BY-NC-SA 4.0 + términos de Pexels; Zenodo «Restricted» | **No** | [V] github.com/ahmadmughees/SH17dataset · zenodo.org/records/12659325 |
| **SODA** (Site Object Detection dAtaset) | 2022 | 19.846 imgs · 286.201 objetos · 15 clases (trabajador, casco, chaleco, andamio, fierro, ladrillo, madera, tablero, gancho, tolva, carretilla, etc.) | objetos de obra | No declarada | **Dudoso** | [V] arxiv.org/abs/2202.09554 · [I] OpenConstruction «N/A» |
| **MOCS** (Moving Objects in Construction Sites) | 2021 | 41.668 imgs · 174 obras · 13 clases | trabajadores y maquinaria, caja + máscara | CC BY-NC 4.0, acceso por formulario, no redistribuible | **No** | [I] formulario de los autores (wjx.cn) + OpenConstruction |
| **ACID** (Alberta Construction Image Dataset) | 2020-21 | 10.000 imgs · 10 tipos de maquinaria | caja, segmentación, caption | CC BY-NC 4.0, por solicitud | **No** | [I] OpenConstruction; los «ACID-x» de Roboflow (CC BY 4.0, ~100 imgs) son otros |
| **Construction Equipment Pose** (excavadora) | 2020 | 1.281 imgs · 6 keypoints | pose de excavadora (brazo, pluma, balde) | CC BY 4.0 | **Sí** | [I] OpenConstruction |
| **Earthmoving Equipment Tracking** | 2019 | 515 clips de video · 7 clases | caja + acción (cargar, excavar, esperar) | CC BY 4.0 | **Sí** | [I] OpenConstruction |
| **ConstructionSite10k** | 2025 | 10.013 imgs | caption, VQA de reglas de seguridad, grounding de 3 objetos | No declarada en el paper (está en Hugging Face) | **Por verificar** en la ficha HF | [V] arxiv.org/html/2508.11011v1 |
| **SDNET2018** (grietas en hormigón) | 2018 | >56.000 imgs 256×256 (losas, muros, pavimento), grietas 0,06-25 mm | clasificación grieta/no grieta | CC BY 4.0 | **Sí** | [V] digitalcommons.usu.edu/all_datasets/48 (DOI 10.15142/T3TD19) |
| **Concrete Crack** (segmentación) | 2019 | 11.300 imgs · 2 clases | segmentación de grietas | CC BY 4.0 | **Sí** | [I] OpenConstruction |
| **ConSLAM** | 2023 | 5 secuencias (imágenes, LiDAR, IMU) + escaneos láser de referencia de una misma obra en el tiempo | SLAM y **monitoreo de avance** | Repositorio Cambridge «All Rights Reserved»; GitHub «other» | **No claro**: pedir permiso | [I] repository.cam.ac.uk/handle/1810/345700 · ecosyste.ms |
| Caída en altura (visión) | 2023 | datasets propios de papers (arnés: Xu et al., IET Image Processing 2023; trabajo en altura: 10.000 imgs con aumento, Frontiers 2023) | arnés, EPP en altura | No publicados con licencia abierta | **No** | [I] doaj.org/article/c804efd6… · ncbi PMC10569216 |
| Caída en altura (IMU wearable) | 2022-2025 | señales de IMU, no imágenes | caída previa al impacto | Un dataset multimodal de MDPI *Electronics* «bajo licencia abierta» | Por verificar | [I] PMC9414759 · PMC12467572 · mdpi.com/2079-9292/12/20/4257 |

Agregados según OpenConstruction (51 datasets): CC BY 19, MIT 7, CC0 2, Apache-2.0 2, ODC-BY 1 (31 de 51, ~61 %,
permisivos con atribución); CC BY-NC 6; GPL 1; **sin licencia 13 (25 %)** [I, OpenConstruction Tabla 4; el conteo
de permisivos lo sumó el lector, el paper no lo afirma].

### 1.2 Lo que falta en lo público (y por qué importa)

- **No hay un dataset público, con licencia comercial, de «avance de obra visto desde la grúa»** ni de «caída en
  altura» en imágenes. Ambos se arman con datos propios [I, conclusión de esta búsqueda: 3 búsquedas sin resultado].
- **No hay datos chilenos.** EPP, colores de casco y faenas de obra gruesa en hormigón armado (lo típico en Chile)
  difieren de los datasets chinos y norteamericanos. Un estudio de EPFL encontró que **300 imágenes del sitio
  propio** mejoran de forma significativa el desempeño en un ambiente nuevo [I, disalw3.epfl.ch, informe de alumno].
  PPE-YOLO cae de 92,36 % mAP en su set de prueba a 66,70 % en otro set [I, PMC8156681]: los modelos no viajan bien
  entre obras.
- **Roboflow Universe** tiene cientos de copias («forks») de Hard Hat Workers, CHV y ACID con licencias distintas a la
  del original. La licencia que vale es la del dueño original, no la del fork [V, búsqueda en universe.roboflow.com].

### 1.3 Recomendación de datos

| Uso | Para el hack (18-20 dic) | Para producto |
|---|---|---|
| EPP | Construction-PPE (CC BY) + Hard Hat Workers (PD) + SHWD (MIT) | lo mismo + **300-1.000 imágenes propias de obras chilenas** con consentimiento y rostros difuminados |
| Maquinaria | Construction Equipment Pose + Earthmoving Tracking (CC BY) | + imágenes propias; MOCS/ACID solo con permiso escrito de los autores |
| Grietas | SDNET2018 (CC BY) | igual |
| Avance | sin dataset: comparación de imágenes contra BIM y conteo de losas por reglas | datos propios desde el piloto |
| No usar en nada que se venda | MOCS, ACID, SH17 (NC), SODA, CHV y ConSLAM (sin licencia clara) | idem, salvo permiso escrito |

---

## 2. Modelos preentrenados y qué tan bien funcionan en obra

### 2.1 Tabla de modelos

| Modelo | Para qué | Licencia | Corre en el borde | Desempeño en obra | Marca y fuente |
|---|---|---|---|---|---|
| **Ultralytics YOLO11 / YOLO26** (YOLO26 lanzado 14-ene-2026) | detección en tiempo real; hay modelos EPP listos en Roboflow Universe y Hugging Face | **AGPL-3.0** para código y para todo modelo entrenado con él, también vía SaaS o API; Enterprise para cerrado, precio a cotizar | Sí (Jetson, Pi + Hailo) | mAP alto en el propio set (PPE-YOLO 92,36 %), cae fuera de él (66,70 %) | [V] ultralytics.com/license · [I] roboflow.com/model-licenses/yolo26 · [I] PMC8156681 |
| **RF-DETR** (Roboflow) | detección y segmentación en tiempo real | Apache 2.0 en Nano, Small, Medium, Large y segmentación; tallas XL/2XL bajo Platform Model License (la lista de tallas difiere entre fuentes) | Sí | sin benchmark de obra encontrado | [I] roboflow.com/model-licenses/rf-detr · blog.roboflow.com |
| **Grounding DINO** | detección por texto («persona sin casco») sin entrenar | Apache 2.0 | Lento para tiempo real en Jetson Nano | en ConstructionSite10k, IoU 63,9 en excavadoras pero 15,6 en fierro y 12,9 en «trabajador con casco blanco» | [V] arXiv 2508.11011 · licencia [I] |
| **OWLv2** | detección por texto | Apache 2.0 | n/a | AP 0,6493 en casco, cero-shot, 5.210 imgs | [I] arXiv 2410.12225 |
| **SAM 2** (Meta) | segmentar y seguir objetos en video (máscara de losa, de zona de exclusión) | Apache 2.0 código y pesos; dataset SA-V CC BY 4.0 | Variantes chicas sí | herramienta de anotación y medición, no detector | [V] ai.meta.com/blog/segment-anything-2-video |
| **Florence-2** (Microsoft) | caption, detección y OCR liviano (0,23B / 0,77B) | MIT | Sí | sin benchmark de obra encontrado | [I] docs.api.nvidia.com · roboflow |
| **Qwen3-VL** (2B a 235B) | VLM abierto: describir escena, grounding | Apache 2.0 (confirmar por checkpoint) | 2B-8B en Jetson con cuantización [I] | sin benchmark de obra encontrado; Qwen2 sí evaluado en tesis U. Houston 2025 | [I] simonwillison.net · arXiv 2511.15720 |
| **GPT-4o / GPT-4V** | describir escena, razonar reglas | API comercial | No | caption: GPT-4o 5-shot SPICE 24,9 / CIDEr-D 169,9 (el mejor); VQA EPP: **18,2 % precisión**, 89,4 % recall; IoU de la infracción 0-33 % | [V] arXiv 2508.11011 |
| **Claude, Gemini** (VLM comerciales) | idem | API comercial | No | **no encontré benchmark de obra publicado** que los compare; no se afirma nada de su desempeño | [I] búsqueda sin resultado |

### 2.2 Conclusión práctica

- **Arquitectura recomendada (cascada):** (1) detector Apache 2.0 (RF-DETR o YOLO si se asume AGPL en el hack)
  corriendo en el Jetson a varias imágenes por segundo; (2) reglas simples (persona en zona de riesgo, persona sin
  casco N segundos seguidos, persona cerca del borde de losa sin arnés); (3) sólo los cuadros marcados suben al VLM
  (Claude u otro) para redactar la alerta y descartar falsos positivos; (4) un humano (prevencionista) confirma.
  Así el VLM no paga por cada cuadro y su sesgo a sobre-reportar queda filtrado [I, diseño inferido de 2508.11011].
- Los VLM generativos autoalojados tardan **4-8 s por imagen** [I, dev.to, T2-T3: guía de un desarrollador, señal no
  hecho]: sirven para resumen diario y verificación, no para alarma en tiempo real.
- **Grounding DINO + SAM 2 son para etiquetar**, no para producción: auto-anotan las imágenes propias de obra y un
  humano corrige, lo que acelera llegar a las 300-1.000 imágenes chilenas [I, EPFL].
- Cita textual de los autores de ConstructionSite10k: «Presently, generative VLMs cannot reliably function as visual
  grounding models at construction sites» [V, arXiv 2508.11011].

---

## 3. Cámaras en grúa y medición de avance

### 3.1 Qué hacen los proveedores

| Proveedor | Hardware | Cómo mide | Precio | Marca y fuente |
|---|---|---|---|---|
| **Versatile (CraneView)** | Unidad bajo el gancho: **celda de carga + cámara**, enlace inalámbrico; es accesorio de izaje certificado ajustado a la capacidad del gancho | Visión identifica qué se iza; registra peso y tiempo de cada ciclo; resumen diario por correo. Casos: Austin Commercial +53 % izajes/día; Turner 0 incidentes en 2.113 izajes y 621 h. Ofrece también reporte de avance 4D BIM, sin detalle de cómo lo deriva del gancho | No publicado | [I] ENR 49509 · Construction Dive · builtin.com (T2; cifras de cliente reproducidas por prensa) |
| **Pix4D CraneCamera** | Cámara montada en la **pluma** que barre la obra al girar | Fotogrametría: ortomosaico y modelo de superficie por día, comparable con BIM y diseño | No publicado | [I] pix4d.com/crane-camera-construction-progress-tracking |
| **Buildots** | Cámara 360° en el **casco** de quien recorre la obra | IA compara cada elemento del BIM y el programa contra el video; depende de un BIM bueno y de que alguien recorra cada semana | A medida, incluye cámaras | [I] ENR 52262 · buildots.com/product |
| **Track3D** (ex ConstructN) | Cualquier captura: 360°, dron, láser, iPhone con o sin LiDAR | Alinea capturas diarias con el BIM, cuantifica obra instalada; integra con Autodesk Construction Cloud y Procore | No publicado | [I] forconstructionpros.com · App Store |
| **Reconstruct** | Video 360°, dron y BIM | Gemelo «4D» realidad vs plan | No publicado | [I] conocimiento previo, **no reverificado hoy** |
| **OxBlue** | Cámaras fijas de alta resolución, **solar y 4G LTE de serie** | Time-lapse + IA | USD 200-450/mes gama baja, 500-900/mes alta; monitoreo desde USD 95/mes | [V] oxblue.com/pricing y blog (cifras del propio vendedor) |
| **EarthCam** | ConstructionCam y SolsticeCam (la más económica 2025); solar y batería opcionales; módem 4G | Time-lapse + EarthCam AI | No publicado | [V] earthcam.net/products/constructioncam.php |

### 3.2 Cómo se miden pisos y losas (métodos)

| Método | Cómo | Precisión esperada | Costo | Marca |
|---|---|---|---|---|
| Conteo de losas desde cámara **fija lateral** (edificio vecino o poste a 50-150 m) | Detectar bordes horizontales de losa y moldajes en la fachada; contar losas hormigonadas; comparar con programa | Buena para «piso N hormigonado», mala para avance interno | Bajo | [I] |
| **Cámara cenital en la pluma** | Imagen vertical diaria del piso en ejecución: área con moldaje, área con fierro, área hormigonada (segmentación con SAM 2) vs planta BIM del nivel | Buena para % de losa por etapa | Bajo-medio; requiere permiso del dueño de la grúa y energía de la grúa | [I] |
| Fotogrametría desde pluma (estilo Pix4D) | Varias imágenes al girar → modelo 3D → altura del último nivel | Alta | Medio (software) | [I] |
| Gancho instrumentado (estilo Versatile) | Qué y cuánto se iza (fierro, moldaje, hormigón en capacho) → productividad, avance indirecto | Indirecta | Alto (accesorio certificado) | [I] |
| Recorrido 360° (Buildots, Track3D) | Avance interno por elemento | Alta, depende del BIM | Medio-alto | [I] |

**Riesgo duro:** nada se cuelga del gancho sin ser accesorio de izaje certificado [I, inferido de que Versatile lo
destaca como certificado]. La cámara en la pluma o en la torre se instala con autorización de la empresa dueña de la
grúa y sin tocar el limitador de carga ni el anemómetro de la grúa [I, a confirmar con revisión legal y con un proveedor de
grúas; la norma chilena de grúas torre aplicable **no la verifiqué hoy**].

### 3.3 Opciones DIY

| Opción | Hardware | Precio | Para qué | Marca |
|---|---|---|---|---|
| Cámara IP 4K PoE con zoom óptico | Reolink RLC-811A (8 MP, zoom 5×) | ~USD 110 (reacondicionada) a 140 (lista Ameridroid) a 183 (Newegg Business) | cámara lateral o cenital; RTSP a cualquier edge | [V] ameridroid.com · walmart.com · neweggbusiness.com |
| Cámara 4K solar 4G | Reolink Go Ultra (8 MP, LTE, panel 6 W) | **Sin precio publicado; marcada descontinuada** en la tienda italiana | punto sin red ni enchufe | [V] reolink.com/product/reolink-go-ultra |
| Celular Android viejo | app de cámara IP (RTSP) + cargador | ~USD 0-80 | demo y punto de asistencia/conteo | [I] |
| Raspberry Pi 5 + cámara | Pi 5 4 GB (~USD 85-110 a oct-2026, fuentes no calzan) · 8 GB (USD 130-180, fuentes no calzan) · 16 GB USD 385 (nov-2026) · HQ Camera ~USD 50 · Camera Module 3 ~USD 25 | ver columna | captura y detección liviana | [V] raspberrypi.com/news · phoronix.com · [I] cámaras |
| Pi 5 + **AI HAT+ 2** (Hailo-10H, 8 GB, 40 TOPS) | acelerador NPU | **USD 200 lista** hoy (lanzado a USD 130 en ene-2026) | detección YOLO/RF-DETR en tiempo real | [V] raspberrypi.com/products/ai-hat-plus-2 · brief jul-2026 |
| **NVIDIA Jetson Orin Nano Super Dev Kit** | 67 TOPS, 102 GB/s | **USD 249 de lista** (dic-2024); SparkFun advierte posibles alzas por aranceles y componentes | detección + un VLM chico local | [V] nvidia.com · developer.nvidia.com · sparkfun.com |
| Energía solar + 4G | panel 100-200 W + batería LiFePO4 + controlador + router 4G industrial | USD 300-700 por punto | cámaras sin red | [I] sin fuente hoy |

### 3.4 Alerta de precios

Raspberry Pi subió precios tres veces en 2026 por la escasez de RAM: el Pi 5 16 GB pasó de USD 120 (2025) a USD 385
(nov-2026) [V, phoronix.com «Raspberry-Pi-5-16GB-385» · omgubuntu.co.uk nov-2026]. Para el hack conviene **comprar
ya** y no depender de modelos de 16 GB.

---

## 4. Sensores

| Sensor | Opción | Precio | Protocolo | Qué le da a Alertín | Marca y fuente |
|---|---|---|---|---|---|
| **Sismo (feed país)** | API USGS FDSN filtrada a Chile (GeoJSON) | gratis | HTTPS | magnitud, epicentro, profundidad en minutos | [V] GET 200 hoy a earthquake.usgs.gov/fdsnws/event/1/query |
| Sismo (feed CSN) | **El CSN no publica API documentada** encontrada. Existe API comunitaria `api.xor.cl/sismo/recent` que lee sismologia.cl | gratis | HTTPS JSON | último sismo CSN (probado: evento 394793, M3,5 Mlv, 27-nov 10:03) | [V] GET 200 hoy · [I] es no oficial, puede romperse; github.com/benocd/csn_json |
| Red FDSN de Chile | Código C1, Red Sismológica Nacional | n/a | FDSN | formas de onda (uso académico) | [V] fdsn.org/networks/detail/C1 |
| Sismógrafo propio | **Raspberry Shake RS3D** (3 geófonos 4,5 Hz, 24 bits) | USD 955 (kit) a 1.135 a 1.405 | FDSN/SEED compatible | registro local; su licencia prohíbe a centros de datos comerciales lucrar con datos compartidos | [V] shop.raspberryshake.org · /license |
| Acelerómetro MEMS | ADXL355 o similar + ESP32; o el del celular | USD 5-60 | MQTT | vibración de grúa y estructura; umbral para protocolo post-sismo | [I] |
| **Peso en bodega** | 4 celdas de 50 kg + HX711 + ESP32 bajo una tarima; o balanza de plataforma industrial con RS-232/RS-485 | USD 15-30 DIY · USD 300-800 industrial | MQTT | stock de sacos de cemento, fierro, consumibles; alerta de faltante | [I] |
| Clima / viento | estación tipo Ecowitt o anemómetro; la grúa torre ya trae anemómetro propio | USD 100-250 | MQTT / HTTP | alerta de viento y lluvia para izaje y hormigonado | [I] |
| RFID UHF | lector + tags en herramientas y pallets | USD 300-1.500 lector | n/a | entradas/salidas de bodega | [I] |
| UWB | tags Qorvo o similares | USD 30-60 por nodo | n/a | ubicación fina de personas y máquinas | [I]; **alto riesgo de privacidad laboral** (§7) |
| LoRaWAN | gateway (RAK u otro) + nodos | gateway USD 150-300 | **AU915** en Chile | sensores lejos del wifi, años de batería | [I] TTN lista Chile en AU915 con norma técnica local; [V] lora-alliance RP002 define AU915 |
| MQTT | Mosquitto en el Jetson o en la nube | gratis | MQTT 3.1.1/5 | bus común de eventos de todos los sensores | [I] |

Nota sísmica: un sensor de obra no compite con la alerta oficial; su valor es (a) disparar el protocolo de la obra
(detener izajes, revisar grúa y andamios) cuando el CSN informa un sismo sobre umbral cerca de la obra y (b) dejar
registro de la aceleración en la estructura en construcción [I].

---

## 5. Máquinas: cómo se conecta un agente hoy

### 5.1 Tres niveles

| Nivel | Cómo | Qué se obtiene | Realista para Alertín | Marca y fuente |
|---|---|---|---|---|
| **1. Telemática del fabricante (ISO/TS 15143-3, AEMP 2.0)** | API REST del OEM con credencial del dueño del equipo | ubicación, horómetro, combustible, estado de motor, códigos de falla, series de tiempo | **Sí, y es el primer paso.** Cat: «Fleet Snapshot», «Equipment Snapshot», fallas, acceso pedido al dealer. Deere: OAuth 2 con cuenta especial creada por Deere. Komatsu: My Komatsu agrega Komtrax e ISO de otras marcas. Agregadores (Trackunit, Motive, Digital Matter) normalizan flotas mixtas | [V] digital.cat.com · developer.deere.com/dev-docs/aemp · komatsu.com · developers.trackunit.com · [V] aem.org/standards/iso15143/3 |
| **2. CAN bus J1939 en lectura** | adaptador CAN (p. ej. Waveshare 2-CH CAN HAT USD 21,99 / HAT+ USD 24,99 con entrada 7-36 V) al conector de diagnóstico, **solo escucha** | RPM, carga, temperatura, presiones, horas | Sí en máquinas viejas sin telemática, con permiso escrito del dueño (garantía y seguro); nunca transmitir al bus | [V] waveshare.com 2-ch-can-hat · [I] J1939 y conector Deutsch 9 pines no verificados hoy |
| **3. Control / autonomía** | kits de retrofit | teleoperación o autonomía supervisada | **No para el hack ni el piloto.** Teleo: kit universal + red mesh + centro de mando, vendido por dealer (RDO, John Deere), ~USD 30 M levantados, «full autonomy still many years away». Built Robotics: Exosystem USD 3.000/mes/máquina + uso (2022), hoy enfocado en pilotaje solar (RPD 35). Pronto: compró SafeAI (ago-2025), autonomía de camiones en canteras con Komatsu y Heidelberg (2 Mt transportadas, ene-2026). Sarcos → Palladyne AI (mar-2024), software y defensa | [I] equipmentworld.com · therobotreport.com · techcrunch.com · businesswire.com · mining.com · en.wikipedia.org/wiki/Palladyne_AI |

### 5.2 Grúas torre

- **Liebherr LiDAT** entrega horas, ubicación y mensajes de evento y error de las series EC-B, EC-H, HC-L, HC, MK y
  grúas de montaje rápido, e integra máquinas de otras marcas [V, liebherr.com brochure LiDAT torres]. Una API pública
  documentada sólo apareció para grúas marítimas (LiDAT smartApp) [V]; para grúas torre **no la encontré** [I].
- **Potain (Manitowoc) CraneSTAR:** sin documentación pública de API encontrada hoy [I, 1 búsqueda sin resultado].
- Realista: pedir a la empresa de arriendo de grúas acceso de lectura a su portal o export, o poner sensores propios
  no invasivos (cámara, acelerómetro, anemómetro) **sin conectarse al sistema de control de la grúa** [I].

### 5.3 Normas de seguridad funcional

| Norma | Qué cubre | Implicancia para Alertín | Marca |
|---|---|---|---|
| **ISO 17757:2019** | Seguridad de máquinas autónomas y semiautónomas (ASAM) de movimiento de tierra (ISO 6165) y minería, máquina + sistemas + infraestructura, todo el ciclo de vida. **Excluye** el control remoto (va por **ISO 15817**). Revisada y confirmada en 2024 | Si Alertín algún día comanda una máquina, entra aquí; leer telemetría no | [V] iso.org/standard/76126.html |
| **ISO 13849-1** | Partes de sistemas de control relacionadas con la seguridad, niveles de desempeño PL a-e | Una «parada» comandada por IA es función de seguridad y exigiría PL certificado; un aviso al operador, no | [I] no reverificado hoy (edición vigente probablemente 2023) |
| ISO 20474 / ISO 19296 | Seguridad general de máquinas de movimiento de tierra y minería | idem | [I] citadas por ISO 17757 |

**Línea roja propuesta:** Alertín **lee y avisa**; no detiene, no mueve, no escribe en el bus de ninguna máquina. Una
alerta de Alertín nunca sustituye los dispositivos de seguridad de la máquina ni la orden del operador o del rigger [I,
recomendación].

---

## 6. Conclusión: kits recomendados

### 6.1 Kit de demo para el Hack CChC (≤ USD 500)

Supuesto: hay un laptop con el que se programa; la maqueta (edificio de cartón o LEGO, excavadora de juguete) la arma
el equipo. Precios de lista o retail hallados hoy; reconfirmar al comprar.

| # | Ítem | Para qué | USD | Marca |
|---|---|---|---|---|
| 1 | NVIDIA Jetson Orin Nano Super Dev Kit | detector en el borde + VLM chico local de respaldo sin internet | 249 | [V] lista |
| 2 | microSD/NVMe 128-256 GB para el Jetson | sistema y modelos | 25 | [I] |
| 3 | Reolink RLC-811A (o reacondicionada) | «cámara de grúa» sobre trípode mirando la maqueta desde arriba | 110-140 | [V] |
| 4 | Inyector PoE + cable | alimentar la cámara | 20 | [I] |
| 5 | 4 celdas de carga 50 kg + HX711 + ESP32 | «bodega» con sacos que se sacan y suenan | 20 | [I] |
| 6 | ESP32 + acelerómetro MEMS (o el del celular) | «sensor sísmico» local + feed USGS/CSN real | 15 | [I] |
| 7 | Celular Android viejo del equipo | «entrada de obra»: conteo de personas presentes para evacuación (no reloj control) | 0 | [I] |
| 8 | Adaptador CAN (Waveshare HAT+ en un Pi existente, o USB-CAN) + log J1939 grabado o simulado | mostrar lectura de telemetría de máquina sin máquina | 25-40 | [V] HAT · [I] USB |
| | **Total** | | **~465-505** | si se pasa, se baja el ítem 1 y se infiere en el laptop |

Software (gratis): RF-DETR o YOLO (en el hack AGPL es aceptable si el repo se publica), Construction-PPE + Hard Hat
Workers + SHWD, Mosquitto MQTT, feed USGS FDSN y `api.xor.cl`, telemetría simulada con forma ISO 15143-3, y un VLM
(Claude u otro por API) sólo para el resumen hablado y la verificación de alertas.

### 6.2 Kit de piloto real en una obra (≤ USD 5.000, 3 meses)

| # | Ítem | Cant. | USD aprox. | Marca |
|---|---|---|---|---|
| 1 | Jetson Orin Nano Super (o Orin NX si el presupuesto lo permite) en caja IP65 con ventilación | 1 | 249 + 150 caja | [V] / [I] |
| 2 | Cámara 4K PoE con zoom en la pluma o torre de la grúa (con OK escrito del dueño de la grúa) | 1 | 140-400 | [V] / [I] |
| 3 | Cámaras 4K PoE de seguridad (acceso, borde de losa, zona de izaje) | 3 | 420 | [V] |
| 4 | Switch PoE industrial + UPS chica | 1 | 250 | [I] |
| 5 | Router 4G industrial + plan de datos 3 meses | 1 | 150 + 90 | [I] |
| 6 | Kit solar (panel 150 W + LiFePO4 + controlador) para un punto sin red | 1 | 500 | [I] |
| 7 | Balanza de plataforma con salida RS-485 o 2 tarimas con celdas + HX711 + ESP32 | 1-2 | 300-600 | [I] |
| 8 | Acelerómetro MEMS de buena calidad (ADXL355) + ESP32 en la estructura y otro en la torre de la grúa | 2 | 120 | [I] |
| 9 | Estación de clima con anemómetro | 1 | 200 | [I] |
| 10 | Gateway LoRaWAN AU915 + 3 nodos (temperatura, humedad, puerta de bodega) | 1+3 | 450 | [I] |
| 11 | Lectura de maquinaria: credencial ISO 15143-3 del arrendador (USD 0) o 1 tracker CAN/GPS de lectura para una máquina sin telemática | 1 | 0-300 | [V] AEMP · [I] tracker |
| 12 | Tablet Android en la entrada (conteo de presentes; asistencia legal vía proveedor DT-autorizado) | 1 | 200 | [I] |
| 13 | Etiquetado de 300-1.000 imágenes propias (horas internas, con Grounding DINO + SAM 2 de pre-etiquetado) | n/a | 0 | [I] |
| 14 | Imprevistos, cables, montaje, seguro | n/a | 500 | [I] |
| | **Total** | | **~4.200-4.900** | |

Fuera de este presupuesto: Raspberry Shake RS3D (USD 955-1.405) [V], Ultralytics Enterprise License (a cotizar) [V],
kits de autonomía (a cotizar con dealer) [I].

---

## 7. Qué significa para Alertín

**Oportunidades.**
- El hueco real no es el detector (es commodity) sino **juntar en un solo agente** cámaras, peso, sismo, clima y
  telemetría de máquinas, hablándole al jefe de obra en español y contra el BIM. Los proveedores de §3.1 cubren uno o
  dos frentes cada uno [I].
- **Datos chilenos propios** de obra gruesa en hormigón son el activo diferencial: no existen en abierto (§1.2).
- ISO 15143-3 permite mostrar «Alertín lee la excavadora» sin tocar la máquina y sin hardware [V].

**Riesgos.**
- **Licencias:** entrenar con MOCS, ACID o SH17 y luego vender = incumplimiento; usar Ultralytics sin Enterprise en un
  producto cerrado o SaaS = obligación AGPL de abrir el código [V].
- **Datos personales y laborales:** cámaras sobre trabajadores son datos personales; reconocimiento facial es dato
  biométrico sensible. La Ley 21.719 rige desde el 15-oct-2027: la prórroga del boletín 18.623-07 ya es la Ley 21.855
  (D.O. 23-nov-2026), que reemplazó la fecha original del 1-dic-2026 (reverificado en LeyChile por el verificador el
  27-nov-2026); hasta entonces rige la Ley 19.628. El Código del Trabajo (art. 154 bis) y la doctrina de la DT sobre cámaras
  limitan el control audiovisual a fines de seguridad, informado y regulado en el reglamento interno, no a vigilar
  productividad individual [I, no reverificado hoy: lo confirma la revisión legal].
- **Asistencia:** registro con efecto laboral = sistema certificado por tercero y autorizado por la DT (Res. Ex. 38 de
  2024, modificada 14-abr-2025; la DT no certifica, autoriza) [V, dt.gob.cl ORD. 737 de 2025].
- **Grúa:** colgar o atornillar hardware a la grúa sin autorización del dueño y sin accesorio certificado es un riesgo
  de seguridad y de seguro [I].

**Recomendación con dueño.**
1. Hack: kit §6.1, datasets comerciales de §1.3, detector Apache o AGPL publicado; rostros difuminados en todo video
   de demo. Dueño: el equipo de desarrollo.
2. Antes del piloto: la revisión legal mira cámaras sobre trabajadores, 21.719, art. 154 bis y asistencia DT; decide Rodrigo.
3. Producto: RF-DETR (Apache) o compra de Ultralytics Enterprise; decisión del equipo cuando haya
   piloto.
4. Máquinas: sólo lectura (ISO 15143-3 y J1939 en escucha) hasta que exista un caso con dealer y análisis ISO 17757.

---

## 8. Verificación adversarial

| Conclusión | Fuente que la contradice o matiza | Resolución |
|---|---|---|
| Construction-PPE de Ultralytics es CC BY 4.0 y comercial | Páginas localizadas de Ultralytics dicen AGPL-3.0 y 1.416 imgs/11 clases | Son la versión vieja (Dalvi 2025) sin actualizar; la página en inglés (nov-2026) declara CC BY 4.0 y uso comercial. Se usa la versión nueva y se cita la URL inglesa |
| Hard Hat Workers es dominio público | Forks en Roboflow con otras licencias; cifra «7.041 imgs» no aparece | La página public.roboflow.com dice Public Domain; la cifra queda sin verificar |
| SHWD MIT, GDUT-HWD Apache, MOCS/ACID NC | Sólo vistas en una revisión secundaria (OpenConstruction) | Quedan [I]; MOCS NC además lo confirma el formulario de los autores. Leer el LICENSE de cada repo antes de entrenar para producto |
| CHV es libre | Repo dice «open for free use»; Roboflow forks dicen CC BY 4.0 | Sin LICENSE explícito vale «todos los derechos reservados»; no usar para producto sin permiso |
| YOLO entrenado por uno mismo sigue siendo AGPL | Roboflow dice que sus planes incluyen licencia comercial de YOLO26 | Ambas ciertas en su canal: Roboflow licencia sólo si corre en su nube (o con add-on Enterprise para hardware propio). Fuera de Roboflow, rige ultralytics.com/license |
| RF-DETR es Apache 2.0 | Roboflow y el README/PyPI no coinciden en qué tallas son PML | Usar Nano/Small/Medium (Apache en ambas fuentes) y leer el LICENSE del release |
| Los VLM no sirven solos como inspector | Captioning de GPT-4o es excelente y razonamiento 4,5-5,7/6 | Sirven para narrar y razonar; fallan en precisión y ubicación. La cascada detector + VLM + humano resuelve |
| Claude o Gemini funcionan bien en obra | No hay benchmark de obra encontrado | No se afirma; se mide en el hack con imágenes propias |
| Jetson Orin Nano Super cuesta USD 249 | SparkFun anuncia posibles alzas; Newegg 3P a USD 718,88 | USD 249 es la lista de NVIDIA; reconfirmar al comprar, la crisis de RAM ya subió los Pi |
| Pi 5 8 GB cuesta X | Phoronix USD 180 vs Tom's Hardware USD 130 (oct-2026) | No se usa precio de 8 GB; el kit no depende del Pi |
| AI HAT+ 2 cuesta USD 130 | Página oficial y brief de jul-2026: USD 200 | Vale USD 200 (lista actual); 130 era el de lanzamiento |
| El CSN tiene API | No hay API documentada; la ruta FDSN en evtdb.csn.uchile.cl dio 404 hoy | Usar USGS FDSN (oficial, probado) y `api.xor.cl` (comunitaria, probada, frágil) |
| Versatile mide avance de pisos | Fuentes describen izajes, peso y ciclos; el «4D BIM» no explica el vínculo | Versatile = productividad de grúa; avance de pisos = pluma/fotogrametría o cámara fija |
| Kits de autonomía están listos para obra | Teleo: «full autonomy many years away»; Pronto opera en canteras, no en edificación | Para edificación en Chile, sólo lectura |
| ISO 17757 cubre teleoperación | La propia ISO lo excluye: control remoto = ISO 15817 | Se citan ambas |

## 9. Afirmaciones del brief de Alertín que este research corrige o matiza

| Afirmación | Dónde | Veredicto | Texto de reemplazo |
|---|---|---|---|
| «Se conecta a cualquier dispositivo» | brief de Alertín | **Se matiza** | «Se conecta a cámaras IP, sensores por MQTT/LoRaWAN y a la telemática estándar de maquinaria (ISO 15143-3)» |
| «Celular en la entrada para asistencia» | brief | **Se matiza** | «Registro de presencia para seguridad y evacuación; la asistencia legal la lleva un sistema autorizado por la DT, que Alertín lee» |
| «A futuro maquinaria (retroexcavadora, grúa torre)» como control | brief | **Se matiza** | «Alertín lee la telemetría de las máquinas y avisa; no las comanda» |
| «Cámaras en la grúa miden avance de pisos y muros» | brief | **Se sostiene con condición** | Sí, con cámara en la pluma o fija lateral + BIM, con permiso del dueño de la grúa; muros interiores requieren recorrido 360° |

## 10. Incertidumbres y no verificado

- Licencias de SHWD, GDUT-HWD, ACID, Concrete Crack, Equipment Pose y Earthmoving Tracking: sólo vía OpenConstruction.
- Cifra exacta de Hard Hat Workers (7.041) y licencia de ConstructionSite10k en Hugging Face.
- Licencias de Grounding DINO, Florence-2 y Qwen3-VL: secundarias; leer el LICENSE del checkpoint.
- Precios de celdas de carga, MEMS, solar, router 4G, LoRaWAN, Pi HQ Camera: estimaciones [I] sin fuente hoy.
- Norma chilena de grúas torre, art. 154 bis y doctrina DT sobre cámaras, estado actual del boletín 18.623-07: los ve
  revisión legal.
- Reconstruct y Potain CraneSTAR: no reverificados.
- ISO 13849-1: edición y requisitos citados de memoria.
- No hay benchmark publicado de Claude ni Gemini en imágenes de obra.

## 11. Fuentes (leídas 27-nov-2026)

1. OpenConstruction, Xiong et al., arXiv 2508.11482v2: https://arxiv.org/html/2508.11482
2. SODA, Duan et al.: https://arxiv.org/abs/2202.09554
3. MOCS, formulario de solicitud: https://www.wjx.cn/vm/wWGwSOc.aspx
4. SH17: https://github.com/ahmadmughees/SH17dataset · https://zenodo.org/records/12659325
5. Ultralytics Construction-PPE: https://docs.ultralytics.com/datasets/detect/construction-ppe/
6. Hard Hat Workers: https://public.roboflow.com/object-detection/hard-hat-workers
7. CHV: https://github.com/ZijianWang-ZW/PPE_detection
8. ConSLAM: https://www.repository.cam.ac.uk/handle/1810/345700
9. SDNET2018: https://digitalcommons.usu.edu/all_datasets/48
10. ACID / CIVAD: https://www.iaarc.org/publications/2025_proceedings_of_the_42nd_isarc_montreal_canada/construction_industry_vision_alberta_dataset_civad_developing_a_comprehensive_object_detection_dataset_for_diverse_construction_applications.html
11. Arnés y altura: https://doaj.org/article/c804efd66e434d798d7c4d663a5a7ef4 · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10569216/ · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12467572/
12. ConstructionSite10k, Chen y Zou: https://arxiv.org/html/2508.11011v1
13. Ultralytics licencia: https://www.ultralytics.com/license · Roboflow YOLO26: https://roboflow.com/model-licenses/yolo26
14. RF-DETR: https://roboflow.com/model-licenses/rf-detr · https://blog.roboflow.com/rf-detr-is-free-to-use-commercially/
15. SAM 2: https://ai.meta.com/blog/segment-anything-2-video/ · Florence-2: https://docs.api.nvidia.com/nim/reference/microsoft-florence-2
16. OWLv2 cascos: https://arxiv.org/html/2410.12225v1 · PPE-YOLO: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8156681/ · EPFL: https://disalw3.epfl.ch/teaching/student_projects/ay_2024-25/ss/DISAL-IP43_summary.pdf
17. Qwen3-VL: https://simonwillison.net/2025/Sep/23/qwen3-vl/
18. Latencia VLM (T2-T3): https://dev.to/pasquale_molinaro/stop-retraining-yolo-a-developers-guide-to-zero-shot-object-detection-with-generative-vlms-37gd
19. Versatile: https://enr.com/articles/49509-turner-construction-finds-major-productivity-gains-in-sensor-system-for-cranes · https://www.constructiondive.com/news/gilbane-deploys-versatile-craneview-on-virginia-project/599902/ · https://builtin.com/articles/austin-commercial-versatile-craneview-042222
20. Pix4D CraneCamera: https://pix4d.com/crane-camera-construction-progress-tracking/
21. Buildots: https://www.enr.com/articles/52262-build-group-sees-results-with-site-intelligence-app-buildots · https://buildots.com/product/
22. Track3D: https://www.forconstructionpros.com/business/company/22946155/track3d
23. OxBlue: https://www.oxblue.com/pricing · https://oxblue.com/blog/construction-camera-price · EarthCam: https://www.earthcam.net/products/constructioncam.php
24. Jetson Orin Nano Super: https://www.nvidia.com/en-us/autonomous-machines/embedded-systems/jetson-orin/nano-super-developer-kit · https://www.sparkfun.com/nvidia-jetson-orin-nano-developer-kit.html
25. AI HAT+ 2: https://raspberrypi.com/products/ai-hat-plus-2
26. Precios Pi 2026: https://phoronix.com/news/Raspberry-Pi-5-16GB-385 · https://raspberrypi.com/news/more-memory-driven-price-rises · https://www.tomshardware.com/raspberry-pi/component-shortages-drive-raspberry-pi-prices-up-by-up-to-23-percent-escalating-lpddr4-lpddr5-costs-trigger-the-third-price-hike-of-the-year
27. Reolink RLC-811A: https://ameridroid.com/products/reolink-rlc-811a · https://www.neweggbusiness.com/reolink-rlc-811a-wired-camera/p/9B-2P0-0059-000K9 · Go Ultra: https://reolink.com/product/reolink-go-ultra/
28. Raspberry Shake: https://shop.raspberryshake.org/product-category/rs-3d/ · https://shop.raspberryshake.org/license/
29. Sismos Chile: https://earthquake.usgs.gov/fdsnws/event/1/ (GET 200) · https://api.xor.cl/sismo/recent (GET 200) · https://github.com/benocd/csn_json · https://fdsn.org/networks/detail/C1/
30. LoRaWAN: https://www.thethingsnetwork.org/docs/lorawan/frequency-plans/ · https://resources.lora-alliance.org/document/rp002-1-0-4-regional-parameters
31. ISO 15143-3: https://aem.org/standards/iso15143/3 · https://developer.deere.com/dev-docs/aemp · https://digital.cat.com/ · https://www.komatsu.com/en-us/newsroom/2022/my-komatsu-telematics-data · https://developers.trackunit.com/docs/api-reference/aemp-iso-api/aemp-iso-api/
32. Waveshare CAN: https://www.waveshare.com/product/raspberry-pi/hats/interface-power/2-ch-can-hat.htm
33. Built Robotics: https://techcrunch.com/2022/04/07/built-robotics-raises-another-64m-to-make-construction-equipment-autonomous/ · https://en.wikipedia.org/wiki/Built_Robotics
34. Teleo: https://www.equipmentworld.com/construction-equipment/article/15709843/teleo-secures-16m-in-funding-for-autonomous-tech · https://www.probuilder.com/building-better/innovation/building-technologies/article/55226436/teleo-turns-construction-machines-into-remotely-operated-semi-autonomous-robots
35. Pronto / SafeAI: https://www.businesswire.com/news/home/20260115545034/en/ · https://www.komatsu.com/en-us/newsroom/2025/komatsu-north-america-and-pronto-launch-autonomy-solution-for-quarry-size-trucks · https://www.mining-technology.com/features/autonomous_vehicles_safeai/
36. Palladyne AI: https://en.wikipedia.org/wiki/Palladyne_AI · https://www.therobotreport.com/sarcos-pivots-from-robotics-to-ai-software-development/
37. Liebherr LiDAT: https://www-assets.liebherr.com/media/bu-media/lhbu-lbc/brochures/service/lidat/liebherr-turmdrehkrane-lidat-en.pdf
38. ISO 17757:2019: https://www.iso.org/standard/76126.html
39. DT asistencia electrónica: https://www.dt.gob.cl/legislacion/1611/w3-article-128557.html · https://www.bcn.cl/leychile/navegar?i=1203415 · https://www.chileatiende.gob.cl/fichas/142649

---

**Cierre.** Fuentes consultadas: 39 grupos arriba, más dos GET propios (USGS y `api.xor.cl`, 200 OK). No verificado:
§10. Espera aprobación (nada irreversible): (1) compra del kit de demo por Rodrigo; (2) revisión legal sobre
cámaras, 21.719, art. 154 bis y asistencia DT antes de cualquier piloto; (3) decisión de licencia del detector
(RF-DETR vs Ultralytics Enterprise) antes de vender. Sirve a: equipo Alertín (desarrollo y revisión legal),
y a quien busque financiamiento para el piloto. Siguiente paso: el equipo de desarrollo arma el pipeline del hack con el
kit §6.1 y mide con 50-100 imágenes propias si el detector y el VLM elegido cumplen.
