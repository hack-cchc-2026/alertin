# Datasets de visión para Alertín y sus licencias · 27-nov-2026 · Autor: Investigación asistida por IA · Sirve a: revisión legal (decide), desarrollo (entrena), Alertín

Plan: `docs/arquitectura/agente/PLAN-ENTRENAMIENTO.md` §c.2 (tabla «a verificar una por una») y `conocimiento/PLAN.md` (semana 27-nov a 3-dic).
Convención: **[V]** licencia leída en la fuente primaria del dataset (página del repositorio de datos, README o formulario del autor) el 27-nov-2026; **[I]** tomada de una fuente secundaria (la revisión OpenConstruction [1] o un espejo de Roboflow) y pendiente de verificar.
Ya descartados (no se reabren): Ultralytics YOLO (AGPL-3.0 [V, 13]) y SH17 (no comercial). Detector elegido: RF-DETR, Apache-2.0 [V, 14]; SAM 2, Apache-2.0 [V, 15].

## 0. Titulares

1. **Tres datasets sirven para el modelo que se vende y tienen licencia comercial verificada en su repositorio: maquinaria en obra de Corea (87.766 imágenes, CC BY 4.0) [V, 2], ConRebSeg, la parte capturada por DTU (enfierradura y hormigón proyectado, CC BY 4.0) [V, 3], y EPP: SHEL5K (CC BY 4.0) [V, 4] más Construction-PPE de Ultralytics (CC BY 4.0, aunque su librería es AGPL) [V, 5].**
2. Los grandes y conocidos de la literatura **no se pueden usar comercialmente**: MOCS (CC BY-NC 4.0) [V, 6], ACID («No commercial usage is allowed») [V, 7], SH17 (CC BY-NC-SA 4.0) [V, 8].
3. SODA (19.846 imágenes, 15 clases, el más útil para acopio y materiales) **no declara licencia de los datos**: el CC BY 4.0 de arXiv cubre el paper, no el dataset [V, 9]. Sin permiso escrito, solo evaluación.
4. CHV y Pictor-v3 tampoco declaran licencia (CHV: «open for free use» [V, 10]; Pictor: sin licencia en el repo [V, 11]) y mezclan imágenes bajadas de internet: solo evaluación.
5. **Licencia de código ≠ licencia de imágenes.** SHWD (MIT) y GDUT-HWD (Apache-2.0) tienen licencia de software en GitHub [V, 12], pero sus imágenes vienen de Google/Baidu: el titular de cada foto no cedió nada. Riesgo medio; no van al modelo que se vende sin OK de la revisión legal.
6. **No existe dataset público de avance de losas desde grúa** (moldaje, enfierradura, hormigonado, descimbre) [I, 1]: se arma con sintético desde IFC + fotos del piloto, como ya dice el plan. ConRebSeg cubre «enfierradura expuesta» y es lo más cercano.

## 1. Tabla de datasets

| Dataset | Contenido | Tamaño | Clases | Licencia exacta | Comercial | Verificación | Uso en Alertín |
|---|---|---|---|---|---|---|---|
| **Object Detection at Construction Sites** (Mendeley `rz8723t6d7` v2, 4-abr-2025) | Maquinaria en obra de vivienda en Corea del Sur, 6 meses de video propio | 87.766 imágenes (train completo) | 12 tipos de maquinaria (excavadora, bulldozer, grúa…) | CC BY 4.0 | **Sí** (atribución) | [V, 2] API Mendeley | **Entrenar**: maquinaria y grúa |
| **ConRebSeg**, parte propia (DTU Data, DOI 10.11583/DTU.26213762) | Obra de hormigón armado en Copenhague, secuencias temporales | ~22 GB; 14.805 imágenes en total con la parte YouTube | 4: enfierradura expuesta, persona, auto, camión | Datos propios: CC BY 4.0 · código: GPL-3.0 · parte YouTube: términos de YouTube | **Sí solo la parte DTU** (no usar su script ni la parte YouTube en producto) | [V, 3] API figshare + README | **Entrenar**: enfierradura (estado de losa) |
| **SHEL5K** (Mendeley `9rcv8mm682` v4, 14-feb-2022) | Casco con etiquetas extendidas | 5.000 imágenes | 6 (casco, cabeza, cabeza con casco, persona con/sin casco, rostro) [I clases] | CC BY 4.0 (Mendeley advierte: puede requerirse permiso para contenido de terceros) | **Sí, con salvedad** (deriva de SHD, imágenes de terceros) | [V, 4] | **Entrenar** EPP casco, previa revisión de `legal` |
| **Construction-PPE** (Ultralytics, 2025) | EPP en obra con clases negativas | 1.000 (800 train / 200 val) | 12: helmet, gloves, vest, boots, goggles, Person, no_helmet, no_goggle, no_gloves, no_boots, forklift, no_vest | «Images and annotations are released under CC BY 4.0» | **Sí los datos** (la librería Ultralytics es AGPL: no usarla) | [V, 5] | **Entrenar** EPP con RF-DETR; bajar el zip sin instalar `ultralytics` |
| PPE Detection Dataset (5-Class) (Mendeley `8vf7z6v5sb` v1, 5-nov-2025) | EPP en obra, cámaras elevadas y oclusiones | sin verificar | 5 | CC BY 4.0 | Sí, procedencia de imágenes sin revisar | [V licencia, 16] | Candidato; revisar procedencia |
| Dataset of PPE (Mendeley `zkzghjvpn2` v7, 23-nov-2026) | EPP industrial | 2.286 (640×640) | casco, chaleco… | CC BY 4.0 | **Dudoso**: declara que las imágenes vienen de GitHub, Kaggle y otras plataformas | [V, 17] | Solo evaluación |
| SODA (2022) | Obra: trabajadores, materiales, maquinaria, layout | 19.846 imágenes, 286.201 objetos | 15 | **No declarada** para los datos (descarga directa en Aliyun OSS; arXiv CC BY 4.0 = paper) | No sin permiso | [V, 9] | Evaluar acopio; pedir permiso por escrito si sirve |
| MOCS (2021) | Objetos móviles, 174 obras | 41.668 | 13 | CC BY-NC 4.0; «only for non-commercial use», por formulario | **No** | [V, 6] | Solo investigación |
| ACID (2020) | Maquinaria | 10.000 | 10 | Términos propios: «Only use the ACID dataset for academic and research purposes. No commercial usage is allowed» | **No** | [V, 7] | Solo investigación |
| SH17 (2024) | EPP industrial (Pexels) | 8.099 | 17 | CC BY-NC-SA 4.0 | **No** (ya descartado) | [V, 8] | Solo evaluación |
| CHV (2021) | Casco por color y chaleco | 1.330 | 6 | Sin licencia; «open for free use» | No sin permiso | [V, 10] | Evaluación |
| Pictor-v3 (2020) | EPP: 774 crowd-sourced + 698 de la web | 1.472 | 3 (trabajador, casco, chaleco) | Sin licencia en el repo | No sin permiso | [V, 11] | Evaluación |
| SHWD (2019) | Casco y cabeza; positivos de Google/Baidu, negativos de SCUT-HEAD | 7.581 | 2 | Repo MIT (código); imágenes de terceros | Riesgo medio | [V, 12] | Evaluación |
| GDUT-HWD (2019) | Casco por color | 3.174 | 5 | Repo Apache-2.0 (código) | Riesgo medio | [V, 12] | Evaluación |
| Hard Hat Workers (Northeastern Univ. China, 2019; versión Roboflow) | Casco, cabeza, persona | ~7.035 | 3 | «Public Domain» según Roboflow; sin fuente del autor | Probable, sin verificar | [I, 18] | Candidato si la revisión legal acepta Roboflow como fuente |
| CIS (2023) | Segmentación de obra | 50.000 | 10 | CC BY-NC 4.0 | No | [I, 1] | Investigación |
| CHVG (2022) | Casco por color, chaleco, lentes | 1.699 | 8 | CC BY 4.0 según [1] | Probable | [I, 1, 19] | Verificar en su repositorio |
| Scaffolding (2023) | Andamios | 3.040 | 15 | CC0 1.0 según [1] | Probable | [I, 1] | Verificar; útil para andamios |
| Concrete Crack (2019) · Rebar Counting (2024) | Grietas · conteo de barras | 11.300 · 728 | 2 · 1 | CC BY 4.0 según [1] | Probable | [I, 1] | P1: calidad de hormigón |
| Avance de losas desde grúa | — | — | — | No existe dataset público | — | [I, 1] | Sintético IFC + piloto (propio) |

## 2. Qué significa para Alertín

- **Recomendación (decide la revisión legal, luego desarrollo):** el primer detector de Alertín se entrena con RF-DETR sobre (a) Construction-PPE + SHEL5K para EPP, (b) el dataset coreano de maquinaria y (c) la parte DTU de ConRebSeg para enfierradura, más fotos propias del piloto. Todo CC BY 4.0: obliga a **atribuir** (un archivo `ATRIBUCIONES.md` en el repo del modelo y una línea en la ficha del producto), no obliga a abrir el modelo.
- **Evaluar con todo, entrenar con lo limpio:** MOCS, ACID, SODA, SH17, CHV y Pictor sirven de banco de prueba interno (es uso de investigación) pero sus pesos no pueden terminar en el modelo que se vende. Separar carpetas y registrar qué dataset tocó qué corrida.
- **Riesgo de procedencia:** un CC BY puesto por quien recopiló fotos de internet no limpia los derechos de las fotos originales (Mendeley lo advierte en su propio texto de licencia [V, 4]). SHEL5K y el PPE de Mendeley `zkzghjvpn2` tienen ese riesgo; Construction-PPE no declara procedencia. Los dos limpios de verdad son los capturados por los autores: el coreano y la parte DTU.
- **Privacidad:** todos tienen rostros de trabajadores. Para el modelo da igual; para las fotos del piloto en Chile aplica la Ley 19.628 hoy y la 21.719 desde el 15-oct-2027 (Ley 21.855) [V, `corpus-legal/articulos/ley-21855.jsonl`]. Lo responde la revisión legal (tarea de cámaras de esta semana).
- **Pedir permiso vale la pena en un caso:** SODA (acopio y materiales, que nadie más cubre). Borrador de correo a los autores (SCUT) se prepara con revisión legal; envía Rodrigo (L1).

## 3. Verificación adversarial

| Conclusión | Fuente que la contradice | Resolución |
|---|---|---|
| SODA no tiene licencia de datos | DeepAI y arXiv muestran CC BY 4.0 | Ese CC BY es la licencia del preprint en arXiv; el paper solo da un enlace de descarga sin términos [V, 9]. Se trata como «sin licencia» |
| ACID no es comercial | OpenConstruction [1] lo pone como CC BY-NC y un espejo Roboflow como CC BY 4.0 | Manda el autor: términos de uso de acidb.net, «No commercial usage is allowed» [V, 7]. El espejo de Roboflow relicenció sin derecho |
| Construction-PPE es usable | Es de Ultralytics, y Ultralytics es AGPL | La página separa: datos CC BY 4.0 [V, 5]. Se baja el zip, no se instala la librería |
| SHWD/GDUT-HWD «son MIT/Apache» | OpenConstruction [1] los lista así | Es la licencia del repositorio de código; las imágenes son de buscadores [V, 12]. Riesgo medio |
| ConRebSeg es CC BY 4.0 | El repo de GitHub es GPL-3.0 | GPL cubre el script; los datos propios en DTU Data son CC BY 4.0 [V, 3]; la parte YouTube queda fuera |

## 4. Incertidumbres / no verificado

- Licencias [I] de CHVG, Scaffolding, Concrete Crack, Rebar Counting, CIS y Hard Hat Workers: vienen de la revisión [1] o de Roboflow; falta abrir el repositorio de cada autor.
- Tamaño y clases exactas del PPE 5-Class (`8vf7z6v5sb`) y lista de clases de SHEL5K.
- No revisé términos de uso de Roboflow Universe como plataforma de descarga.
- No se descargó ningún dataset (solo metadatos y licencias).

## 5. Fuentes (leídas 27-nov-2026)

1. OpenConstruction, revisión sistemática de datasets de construcción, arXiv 2508.11482v2 · https://arxiv.org/html/2508.11482v2 [T2, secundaria para licencias]
2. Mendeley Data `rz8723t6d7` v2, «Development of an AI Dataset for Object Detection at Construction Sites» · https://data.mendeley.com/datasets/rz8723t6d7 (API `public-api/datasets/rz8723t6d7`, licencia CC BY 4.0) [T1]
3. ConRebSeg: README https://github.com/DTU-PAS/ConRebSeg (GPL-3.0) y DTU Data https://doi.org/10.11583/DTU.26213762 (API figshare 26213762: CC BY 4.0, 22-jul-2024) [T1]
4. SHEL5K, Mendeley Data `9rcv8mm682` v4 · https://data.mendeley.com/datasets/9rcv8mm682 (CC BY 4.0) [T1]
5. Ultralytics, Construction-PPE · https://docs.ultralytics.com/datasets/detect/construction-ppe [T1]
6. MOCS, formulario de solicitud y términos · https://www.wjx.cn/vm/wWGwSOc.aspx [T1]
7. ACID, términos de uso · https://www.acidb.net/term-of-use [T1]
8. SH17, README §License · https://github.com/ahmadmughees/SH17dataset [T1]
9. SODA, arXiv 2202.09554 (sección Data Availability, descarga en scut-scet-academic.oss-cn-guangzhou.aliyuncs.com) · https://arxiv.org/abs/2202.09554 [T1]
10. CHV, README · https://github.com/ZijianWang-ZW/PPE_detection [T1]
11. Pictor-PPE, README · https://github.com/ciber-lab/pictor-ppe [T1]
12. SHWD https://github.com/njvisionpower/Safety-Helmet-Wearing-Dataset (MIT) · GDUT-HWD https://github.com/wujixiu/helmet-detection (Apache-2.0) [T1]
13. Ultralytics, licencia AGPL-3.0 (API GitHub) · https://github.com/ultralytics/ultralytics [T1]
14. RF-DETR, Apache-2.0 (API GitHub) · https://github.com/roboflow/rf-detr [T1]
15. SAM 2, Apache-2.0 (API GitHub) · https://github.com/facebookresearch/sam2 [T1]
16. Mendeley Data `8vf7z6v5sb` v1 · https://data.mendeley.com/datasets/8vf7z6v5sb [T1]
17. Mendeley Data `zkzghjvpn2` v7 · https://data.mendeley.com/datasets/zkzghjvpn2 [T1]
18. Roboflow, «Introducing an improved hard hat dataset» · https://roboflow.com/blog/introducing-an-improved-hard-hat-dataset-for-computer-vision-in-workplace-safety [T2]
19. «PPE detector: a YOLO-based architecture…», PMC9299268 · https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9299268/ [T1 para tamaño y clases de CHVG]

## Cierre

- Espera aprobación: (L1) correo a autores de SODA pidiendo permiso comercial, borrador con revisión legal, envía Rodrigo.
- Siguiente paso: la revisión legal aprueba o ajusta la lista de entrenamiento (sección 2); desarrollo baja solo esos y escribe `ATRIBUCIONES.md`.

## Actualización 27-nov (ficha deteccion-defectos-hormigon-vision)
- Concrete Crack Images (Mendeley): CC BY 4.0 **verificada** en la fuente (antes [I]). SDNET2018: CC BY 4.0 (la insignia de la página dice 3.0).
- No comerciales: CODEBRIM (licencia propia, prohíbe lucrar con modelos entrenados), dacl10k (CC BY-NC 4.0), HiC nidos (solo investigación), Crack500 (sin licencia, pavimento).
- Para nidos de piedra, armadura expuesta y juntas frías no hay dataset comercial verificado → fotos propias.
