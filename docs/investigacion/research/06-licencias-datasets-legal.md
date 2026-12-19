# Licencias de datasets de visión y fotos de obra para Alertín · 27-nov-2026 · Revisión legal asistida por IA (no es asesoría legal)

> **Aviso:** análisis informativo preparado por un agente de IA. No es asesoría legal ni reemplaza a un abogado
> habilitado. Revisar con abogado antes de firmar, publicar o vender el modelo.

Base: `docs/investigacion/research/05-datasets-vision-licencias.md` (Investigación asistida por IA, 27-nov). Las licencias marcadas ahí como
[V] no las reabrí en la fuente; las tomo como verificadas por el investigador ese día. Jurisdicción: Chile para
datos personales; las licencias CC son internacionales (versión 4.0, sin port nacional).
Vocabulario: **verificado** (fuente primaria + fecha) · **inferido** (de qué) · **sin verificar**.

## 0. Veredicto

| Dataset | Semáforo | Uso permitido en el modelo que se vende |
|---|---|---|
| Mendeley `rz8723t6d7` (maquinaria, Corea) | 🟢 | Sí, con atribución |
| ConRebSeg, parte DTU (DOI 10.11583/DTU.26213762) | 🟢 | Sí, solo la parte DTU y sin el código GPL |
| Construction-PPE (Ultralytics) | 🟡 | Sí los datos, sin instalar la librería; procedencia de imágenes no declarada |
| SHEL5K (Mendeley `9rcv8mm682`) | 🟡/🔴 | Solo evaluación hasta resolver procedencia; para el modelo comercial, no por ahora |
| SODA | 🔴 | No sin permiso escrito (correo en §2) |

Requiere abogado: **sí, antes de vender el modelo** (no antes de entrenar prototipos internos). Pregunta ya formulada
en §4.

## 1. Semáforo por dataset

### 1.1 Mendeley `rz8723t6d7` · «Object Detection at Construction Sites» · 🟢
- Licencia: CC BY 4.0 (verificado por investigador en API Mendeley, 27-nov).
- Procedencia: video propio de los autores en obra de vivienda en Corea del Sur. El que licencia es quien capturó:
  es el caso más limpio.
- Riesgo residual: rostros de trabajadores coreanos (dato personal bajo ley coreana PIPA). CC BY no licencia
  derechos de imagen ni de privacidad (CC BY 4.0 §2(b)(1): derechos de publicidad y privacidad no se licencian).
  Mitigación: no publicar imágenes del dataset en marketing ni en la demo; usarlas solo para entrenar.
- Alertín: entrenar maquinaria y grúa.

### 1.2 ConRebSeg, parte DTU · 🟢
- Licencia de los datos propios: CC BY 4.0 en DTU Data (verificado por investigador vía figshare, 27-nov).
- Código del repo GitHub `DTU-PAS/ConRebSeg`: GPL-3.0. **No copiar ni incorporar ese script** en el producto ni en
  el repo de entrenamiento que se distribuya; escribir el cargador propio.
- Parte YouTube: queda fuera. Son videos de terceros bajo términos de YouTube; ni DTU puede licenciarlos.
- Separación práctica: filtrar por la lista de secuencias de captura propia que publica el README; registrar en
  `ATRIBUCIONES.md` qué subconjunto se usó.
- Mismo riesgo residual de rostros que 1.1; mismas mitigaciones.
- Alertín: entrenar enfierradura expuesta.

### 1.3 Construction-PPE (Ultralytics) · 🟡
- Licencia de datos: «Images and annotations are released under CC BY 4.0» (verificado por investigador en
  docs.ultralytics.com, 27-nov).
- **¿Se usan los datos sin la librería AGPL? Sí.** La AGPL-3.0 rige el software `ultralytics`; un conjunto de
  imágenes y etiquetas con licencia propia no queda sujeto a la AGPL por estar alojado por el mismo titular
  (inferido del texto de la página, que separa ambas licencias). Condiciones:
  1. Bajar el zip directo (URL del YAML del dataset) con `curl`/`wget`; **no** `pip install ultralytics` en
     ningún entorno del operador de Alertín que produzca el modelo.
  2. No copiar el YAML ni scripts de conversión de Ultralytics al repo: si se necesita convertir formato YOLO a
     COCO para RF-DETR, script propio.
  3. Guardar captura fechada de la página de licencia (los términos de una página web pueden cambiar).
- Por qué 🟡 y no 🟢: la página no declara de dónde salen las 1.000 imágenes. Si son de buscadores, el CC BY de
  Ultralytics no limpia los derechos de los fotógrafos originales. El titular es una empresa identificable que
  asume la licencia, lo que baja el riesgo práctico; no lo elimina.
- Acción: abrir un issue o correo a Ultralytics preguntando procedencia (opcional, bajo costo). Entrenar sí.

### 1.4 SHEL5K · 🟡 para evaluar · 🔴 para el modelo comercial (por ahora)
- Licencia: CC BY 4.0 en Mendeley, con la advertencia del propio repositorio de que puede requerirse permiso para
  contenido de terceros (verificado por investigador, 27-nov).
- Problema: deriva del Safety Helmet Detection (SHD), cuyas imágenes vienen de internet (inferido de [4] y [1]
  del informe 05). Los autores de SHEL5K agregaron etiquetas; sobre las etiquetas tienen derecho a licenciar,
  sobre las fotos probablemente no.
- Riesgo real: bajo en probabilidad de reclamo, pero el modelo que se vende quedaría con una cadena de derechos
  que no podemos demostrar. En una due diligence de cliente grande o inversionista eso aparece.
- Recomendación: evaluación y benchmark sí; en el modelo comercial, reemplazar con Construction-PPE + fotos propias
  del piloto. Si el EPP de casco no alcanza calidad sin SHEL5K, decisión de Rodrigo con abogado (§4).

### 1.5 SODA · 🔴
- No declara licencia de los datos; el CC BY 4.0 de arXiv cubre el paper (verificado por investigador, 27-nov).
  Sin licencia, rige el derecho de autor por defecto: no hay permiso de uso.
- Acción: correo de §2. Mientras no haya respuesta escrita, solo banco de prueba interno, separado en carpeta,
  y sus pesos nunca en el modelo que se vende.

### 1.6 Qué exige la atribución CC BY 4.0 y dónde ponerla

CC BY 4.0 §3(a)(1) pide, en forma razonable según el medio: (i) nombre de los creadores, (ii) aviso de derechos si
lo hay, (iii) aviso de la licencia con enlace, (iv) aviso de exención de garantías, (v) enlace a la obra cuando sea
razonable, e (vi) indicar si se modificó (verificado contra el texto de la licencia, creativecommons.org/licenses/by/4.0/legalcode,
lectura de 27-nov). Si el titular lo pide, se retira la atribución.

Si los pesos de un modelo entrenado son «material adaptado» de las imágenes es una pregunta abierta (sin
verificar, sin jurisprudencia chilena). Criterio conservador: atribuir igual. Cuesta nada.

| Dónde | Qué va |
|---|---|
| **Repo del modelo** (`ATRIBUCIONES.md`, raíz) | Por dataset: título, autores, año, DOI o URL, versión, licencia con enlace, subconjunto usado, «modificado: reetiquetado/convertido a COCO, filtrado» y fecha de descarga. Más la licencia Apache-2.0 de RF-DETR y SAM 2 con su NOTICE. |
| **Ficha del modelo** (model card que acompaña los pesos, aunque no se publiquen) | Sección «Datos de entrenamiento» con la misma lista resumida y enlace al `ATRIBUCIONES.md`. Viaja con los pesos si se entregan a un cliente. |
| **Landing / ficha del producto (alertin.cl)** | Una línea al pie o en «Créditos»: «El detector de Alertín se entrenó en parte con datasets públicos bajo CC BY 4.0: [lista con enlaces]». Sin logos de los autores ni nada que sugiera respaldo (CC BY 4.0 §2(a)(6): no implicar aval). |
| **Contrato o anexo técnico con cliente** | Cláusula corta: el modelo incluye componentes de terceros con licencias abiertas listadas en el anexo. |

Plantilla de línea (para cada dataset):
```
<Título>. <Autores> (<año>). <Repositorio>, <DOI/URL>. Licencia CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Modificado por el equipo Alertín: <qué>. Descargado <fecha>.
Se entrega sin garantías, según la licencia.
```

## 2. Borrador de correo a los autores de SODA (lo envía Rodrigo)

Destinatarios: autor de correspondencia del paper (arXiv 2202.09554, South China University of Technology).
**Confirmar nombre y correo en el PDF del paper antes de enviar** (sin verificar por mí). Enviar desde
`<correo del equipo>`. Guardar la respuesta: si es un sí, es la licencia y va al repo.

**Asunto:** Permission request: commercial use of the SODA dataset

> Dear Professor [apellido] and co-authors,
>
> I am Rodrigo Requena, a member of team Alertín, which is taking part in the Construction Hackathon of the Chilean
> Chamber of Construction (Hack CChC, 18-20 December 2026) in Santiago, Chile.
> We have read your paper "SODA: Site Object Detection dAtaset for Deep Learning in Construction" with great
> interest. As far as we can tell, the dataset itself is published without a license, so we would like to ask for
> your permission before using it.
>
> **Intended use.** We are training an object detection model (RF-DETR) for Alertín, a construction progress
> assistant for construction sites. SODA would be one of several training sources, mainly for materials and
> site layout classes. After the hackathon, the model could be offered to construction companies as part of a
> commercial service.
> We would not redistribute the images or the annotations, and we would not use them to identify individual
> workers.
>
> **Attribution.** We would cite your paper and name the dataset and its authors in the model documentation, in
> the attribution file of our repository and on the product page, in whatever form you prefer.
>
> Could you let us know whether commercial use is acceptable, and under which terms or license? If it is not, we
> will keep SODA for internal evaluation only, or not use it at all, as you indicate.
>
> Thank you for making this work available to the community.
>
> Kind regards,
>
> Rodrigo Requena
> Team Alertín · Hack CChC 2026
> <correo del equipo>

Notas: el correo no promete exclusividad, pago ni co-autoría. Si piden firmar un acuerdo, pasa por revisión legal y
abogado antes. Si la respuesta es verbal o ambigua («feel free»), pedir que confirmen por escrito «commercial use
permitted with attribution».

## 3. Fotos propias de obra con trabajadores

### 3.1 Marco
- **Hoy rige la Ley 19.628.** La imagen de una persona identificable es dato personal (art. 2 letra f). El
  tratamiento requiere autorización por escrito del titular o que la ley lo permita (art. 4), con información
  previa del propósito (verificado en texto conocido de la ley; reverificar contra BCN antes de citar en un
  documento externo).
- **La Ley 21.719 rige desde el 15-oct-2027** (Ley 21.855, art. único N° 2, que sustituye la fecha del art.
  primero transitorio; DO 23-nov-2026; verificado en `conocimiento/corpus-legal/articulos/ley-21855.jsonl`, 27-nov). Es
  el estándar al que conviene diseñar desde ya: bases de licitud, minimización, deber de información, y **datos
  biométricos como sensibles** cuando sirven para identificar. El piloto va a cruzar esa fecha.
- **Contexto laboral:** el consentimiento de un trabajador frente a su empleador es débil (asimetría). Además, el
  Código del Trabajo protege la intimidad y la dignidad del trabajador; las cámaras con fines de control laboral
  tienen criterios de la DT (dictámenes sobre videovigilancia: sin verificar número y fecha, no citar hasta abrir
  dt.gob.cl). Alertín mide **avance de obra**, no personas: eso hay que decirlo y sostenerlo en el diseño.

### 3.2 Roles
- Si las fotos o cámaras son de la constructora cliente: la constructora es **responsable** y el operador de Alertín es
  **encargado de tratamiento** → contrato de encargo firmado antes de recibir la primera foto (regla cero).
- Si el operador de Alertín usa esas fotos para entrenar su modelo general (no solo el servicio a ese cliente), el operador de Alertín pasa a ser
  responsable de ese segundo tratamiento → necesita autorización expresa en el contrato y aviso a los trabajadores.

### 3.3 Consentimiento e información
1. **Contrato con la constructora** con: finalidad (medir avance y EPP agregados), prohibición de usar el
   sistema para evaluar o sancionar a personas individuales, autorización (o no) para que el operador de Alertín entrene con las
   imágenes anonimizadas, plazo de conservación, borrado al término, seguridad, subencargados (nube, proveedor de
   modelo).
2. **Aviso a los trabajadores** puesto por la constructora: letrero visible en accesos y zonas con cámara + texto
   breve en la charla de seguridad o inducción: quién trata, para qué, que no hay reconocimiento facial, cuánto
   se guarda, a quién reclamar.
3. **Autorización escrita individual** (art. 4 Ley 19.628) solo si se van a guardar imágenes **sin**
   anonimizar (por ejemplo, para reetiquetar). Si se anonimizan en origen (3.4), se reduce a aviso + contrato
   (inferido: dato anonimizado deja de ser dato personal; la anonimización tiene que ser real).
4. Nunca condicionar el trabajo a aceptar; el trabajador que se opone queda fuera de encuadre o difuminado.

### 3.4 Anonimización (en este orden)
1. **En el borde, antes de guardar:** difuminar rostros con detector de caras y desenfoque gaussiano fuerte o
   pixelado irreversible; también placas patentes y nombres en cascos o chalecos.
2. **No guardar el original** sin difuminar, salvo autorización escrita de 3.3 punto 3; si se guarda, carpeta
   cifrada, acceso nominado, borrado a 30 días.
3. **Encuadre:** cámaras apuntando a losas y frentes de trabajo, no a casinos, baños, vestidores ni accesos
   donde se identifica a la gente.
4. **Metadatos:** quitar EXIF y GPS fino; conservar solo obra y fecha.
5. **Sin biometría:** el modelo detecta «persona», «casco», «chaleco», nunca identidad, marcha ni rostro. Las
   métricas de EPP salen agregadas por zona y hora, nunca por persona.
6. **Revisión humana por muestreo** (5 %) de que el difuminado funcionó antes de etiquetar.
7. Registro de actividades de tratamiento (RAT) de la cámara: qué se capta, base, retención, encargados.

### 3.5 Regla para la demo del Hack CChC (18-20 dic)
- **Solo maqueta.** Cero fotos o videos de obras reales con trabajadores, ni propias ni de datasets, en
  pantalla, slides, video o repo público del hack.
- Personas en la maqueta: figuras a escala o renders; nada de rostros reales.
- Si el detector se muestra corriendo, que sea sobre la maqueta en vivo o sobre sintético desde IFC.
- Pesos entrenados con SODA, SHEL5K u otro dataset 🔴/🟡 no se muestran como «el modelo de Alertín»; si se usan
  en la demo, se dice «prototipo de investigación».
- Si alguien del jurado o del público sale en cámara durante la demo en vivo: no se graba ni se guarda.

## 4. Pendiente (descompuesto)

1. Enviar el correo a SODA (§2), tras confirmar nombre y correo del autor. Reversible: sí.
2. Decidir si SHEL5K queda fuera del modelo comercial (recomendación: fuera). Reversible: sí mientras no se venda.
3. Abogado de PI y datos antes de vender el modelo. Pregunta formulada: «¿Los pesos de un modelo entrenado con
   imágenes CC BY 4.0 son obra derivada o material adaptado en Chile, y basta con el `ATRIBUCIONES.md` y la línea en
   la landing? ¿Qué cláusula de encargo y qué aviso a trabajadores necesitamos para entrenar con fotos anonimizadas
   de obra de un cliente, bajo 19.628 hoy y 21.719 desde el 15-oct-2027?».
4. Plantilla de contrato de encargo para cámaras de obra (se redacta con revisión legal cuando haya cliente piloto).

## Cierre

- **Fuentes consultadas:** `docs/investigacion/research/05-datasets-vision-licencias.md` (y sus fuentes T1 citadas ahí);
  `conocimiento/corpus-legal/articulos/ley-21855.jsonl` (art. único N° 2); texto de CC BY 4.0 (secciones 2 y 3).
- **No verificado:** número y fecha de los dictámenes DT sobre videovigilancia; nombre y correo del autor de
  correspondencia de SODA; procedencia de las imágenes de Construction-PPE; texto de Ley 19.628 arts. 2 y 4
  releído hoy contra BCN (citado de memoria institucional, reverificar).
- **Espera aprobación:** envío del correo SODA (L1, Rodrigo); exclusión de SHEL5K; consulta a abogado.
- **Siguiente paso:** el equipo de desarrollo baja solo los 🟢 y Construction-PPE por zip, escribe `ATRIBUCIONES.md`
  con la plantilla de §1.6 y separa carpetas `eval-only/` para SODA y SHEL5K.
