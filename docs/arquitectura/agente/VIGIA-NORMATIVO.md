# Vigía normativo de Alertín: de dónde sale la norma chilena y cómo nos enteramos cuando cambia

27-nov-2026 · Investigación asistida por IA (criterio de IA y de fuentes) · Sirve a: el equipo Alertín (qué se
promete, quién lo construye, revisión legal de licencias y términos, revisión humana de cambios) · Insumos: `research/03-normativa-y-datos-chile.md`,
`corpus-legal/MANIFIESTO.md` y `descargar.py`, `arquitectura/PLAN-ENTRENAMIENTO.md`, `conocimiento/verificacion/PENDIENTES.md`.

Convención: **[V]** verificado hoy en la fuente (curl o lectura, 27-nov-2026); **[I]** inferido o no abierto. Esto no
es asesoría legal: lo de derechos y términos pasa por revisión legal antes de prometerlo.

---

## 0. En cinco líneas

1. «Que Alertín se sepa todas las normas» se puede hacer bien con **leyes, decretos, circulares y dictámenes** (texto
   público y reutilizable) y **no** con el texto de las NCh (derechos del INN): de las NCh, Alertín sabe metadatos,
   vigencia, alcance y fichas propias.
2. Mapeé **24 fuentes**. **22 se pueden vigilar de forma automática** respetando robots y términos: 3 por API o
   servicio estructurado (LeyChile, Senado, Cámara) y 19 por índice público, con frecuencia baja y muchas solo en
   metadatos. **2 no, por ahora**: Diario Oficial y Contraloría, porque su robots.txt lo prohíbe. Dentro de las 19
   quedan partes fuera: expedientes SEIA (anti-bot), catálogo y Colección del INN (registro), IST (bloquea bots de IA),
   avalúos SII (términos).
3. Dos hallazgos que cambian lo que veníamos haciendo: el **Diario Oficial** prohíbe a los robots `/publicaciones/` y
   `/edicionelectronica/` y **Contraloría** tiene `Disallow: /` (incluye `apibusca`) [V, robots.txt 27-nov]. Los dos
   estaban como «vigía diario» o «API que funciona» en el research 03 y en `PROTOCOLO.md`. Una persona puede consultarlos;
   una tarea programada no, hasta tener autorización escrita.
4. El vigía es un ciclo diario/semanal: detectar (hash por artículo y `fechaVersion`) → resumir con IA → cruzar con las
   fichas que citan esa norma → alerta «esta ficha puede estar desactualizada» → **revisión humana** → recién ahí aviso
   por WhatsApp a quien siguió ese tema.
5. Para el hack hay un caso real y fresco: la **Ley 21.855 (DO 23-nov-2026)** movió la vigencia de la Ley 21.719 al
   15-oct-2027, y hoy mismo un humano tuvo que encontrar a mano 7 archivos que decían «1-dic-2026» (PENDIENTES, vuelta 1).
   Eso es exactamente lo que el vigía hace solo.

---

## 1. Mapa de fuentes oficiales de construcción en Chile

Columnas: **Auto** = A (API o servicio estructurado, se puede programar) · S (índice HTML/PDF público, robots lo permite,
se vigila con frecuencia baja y solo metadatos + enlace; el texto entra al RAG tras revisión) · N (no se automatiza:
robots, login, anti-bot o términos). «robots» = lo que leí hoy en `/robots.txt` con `curl` [V salvo que diga I].

### 1.1 Leyes, decretos y su tramitación

| # | Fuente | URL | Formato | Frecuencia de cambio | Términos / robots | Auto | Qué vigila Alertín |
|---|---|---|---|---|---|---|---|
| 1 | **LeyChile / BCN**, servicio XML | `https://www.leychile.cl/Consulta/obtxml?opt=7&idNorma=…` (o `idLey=…`) | XML con `fechaVersion` por norma y por artículo, `idParte` estable | Diaria (versiones nuevas cuando un decreto o ley modifica) | Sitio con `DC.rights` CC BY-SA 3.0 CL [V meta de bcn.cl]; textos legales sin protección (Ley 17.336) [I, research 03]. **API-KEY**: `nuevo.leychile.cl/servicios/…` hoy alterna entre XML y la página «API con autenticación mediante API-KEY… incluye límites de uso» [V, 3 intentos 27-nov]; `www.leychile.cl/Consulta/obtxml` respondió XML (Ley 21.855, `fechaVersion` 2026-11-23) [V]. Una vez pidió clave (manifiesto). | **A** | Las 17 normas P0 de `fuentes.json` + las que se sumen. Diario para OGUC y LGUC, semanal el resto |
| 2 | **Senado, tramitación** | `https://tramitacion.senado.cl/wspublico/tramitacion.php?boletin=…` | XML sin llave | Diaria en proyectos activos | Servicio público para máquinas [V research 03] | **A** | Proyectos que tocan construcción (Ley de IA 16821-19, DS 68 vía TC no, ver #22). Detecta «tramitación terminada · Ley N.º X · DO fecha» = ley nueva |
| 3 | **Cámara de Diputados**, datos abiertos | `https://opendata.camara.cl` | SOAP/XML | Diaria | Servicio público [I, responde 200 en research 03; contenido no revisado] | **A** [I] | Complemento del #2 (mociones de la Cámara) |
| 4 | **Diario Oficial**, edición electrónica | Índice `…/edicionelectronica/index.php?date=DD-MM-AAAA`; PDF `…/publicaciones/AAAA/MM/DD/…/CVE.pdf` | HTML + PDF por CVE | Diaria (lun-sáb) | **Condiciones de reutilización**: «abierta a todos, incluso para… productos con valor añadido», con condiciones (no alterar, no desnaturalizar, citar que viene del DO y la fecha) [V, `/condiciones/`]. **Pero robots.txt**: `User-agent: * Disallow: /publicaciones/ Disallow: /edicionelectronica/` [V]. `/rss/` responde 403 [V] | **N** (hasta autorización) | Reutilizar sí, rastrear con robot no. Camino: (a) pedir al DO un feed o autorización escrita (sus condiciones dicen que «promoverá… formatos compatibles para su reutilización»), borrador `legal`, envía Rodrigo; (b) mientras, el vigía ve lo publicado **a través de LeyChile** (#1), que carga lo del DO; latencia sin medir [I] |

### 1.2 Vivienda, urbanismo y obras

| # | Fuente | URL | Formato | Frecuencia | Términos / robots | Auto | Qué vigila |
|---|---|---|---|---|---|---|---|
| 5 | **MINVU, Circulares DDU** | Página: `https://www.minvu.gob.cl/elementos-tecnicos/circulares-division-de-desarrollo-urbano-ddu/` (200) · índice PDF `…/wp-content/uploads/2019/06/INDICE-CIRCULARES-DDU-GENERALES-HASTA-DDU-555.pdf` (200) · circular `…/DDU-555.pdf` | HTML + PDF | 1-3 al mes [I]; la última es la **DDU 555, 18-nov-2026** (PENDIENTES, vuelta 2) | robots solo bloquea `wp-admin`, feeds, autores [V]. Documento público [I] | **S** | Diario: GET de la página y del nombre `INDICE-…-HASTA-DDU-<n+1>.pdf`; nueva DDU → bajar PDF, extraer «interpreta art. X OGUC» |
| 6 | **MINVU, marco normativo** (decretos, resoluciones, itemizados SERVIU DS 49/19/27) | `https://www.minvu.gob.cl/marco-normativo/` | HTML + PDF | Mensual [I] | Mismo robots que #5 [V] | **S** | Semanal; los DS que modifican la OGUC ya los ve el #1 |
| 7 | **MINVU, Listado Oficial de Comportamiento al Fuego** (soluciones constructivas) | URL no confirmada hoy (la que probé dio 404) [I] | PDF/HTML [I] | Por resolución [I] | Mismo dominio, robots permisivo [V] | **S** [I] | Mensual; ubicar la URL vigente antes de programar |
| 8 | **MINVU, NCh obligatorias** | `https://normastecnicas.minvu.cl` | Aplicación JS | Cuando un decreto oficializa una NCh | robots responde 200 sin reglas visibles [V]; condiciones de uso no leídas [I] | **S** (solo listado) | Mensual: número, versión y decreto de cada NCh oficial. **Nunca** el texto (ver §2) |
| 9 | **MOP / Dirección General de Concesiones y DGOP** (RCOP DS 75/2004, Manual de Carreteras) | `https://www.mop.gob.cl` (200) · `https://www.dgc.gob.cl` (no respondió hoy) | HTML + PDF | Mensual [I] | robots `mop.gob.cl`: solo `wp-admin` [V] | **S** | Mensual; foco obra pública |
| 10 | **Planbim / Estándar BIM** | `https://planbim.cl` | HTML + PDF, sitemap | Trimestral [I] | robots `Allow: /` + sitemap [V]; licencia de documentos no leída [I] | **S** | Mensual por `sitemap.xml` (fecha `lastmod`) |

### 1.3 Trabajo, seguridad y salud en obra

| # | Fuente | URL | Formato | Frecuencia | Términos / robots | Auto | Qué vigila |
|---|---|---|---|---|---|---|---|
| 11 | **Dirección del Trabajo**, dictámenes y ordinarios | `https://www.dt.gob.cl/legislacion/1624/w3-propertyvalue-192793.html` (200) · artículos `…/w3-article-NNNNNN.html` | HTML + PDF | Semanal [I] | robots solo restringe a Googlebot en rutas puntuales [V] | **S** | Semanal: dictámenes nuevos con descriptores de construcción, subcontratación, jornada, asistencia (Res. Ex. 38) |
| 12 | **SUSESO**, dictámenes y circulares (Ley 16.744) | `https://www.suseso.gob.cl` | HTML + PDF | Semanal [I] | robots `Allow: /` salvo `alt-*`, `aux-*`, `PortalWEB` [V] | **S** | Semanal: circulares del Compendio Ley 16.744, protocolos MINSAL que fiscaliza |
| 13 | **ISP** (EPP certificados, laboratorios) | `https://www.ispch.cl` | HTML + PDF | Mensual [I] | robots solo `wp-admin` [V] | **S** | Mensual: registro de fabricantes de EPP [I contenido] |
| 14 | **MINSAL** (DS 594, protocolos PLANESI, TMERT, ruido) | `https://www.minsal.cl` | HTML + PDF | Mensual [I] | robots: `ClaudeBot` y `anthropic-ai` **Disallow: /**; `Content-Signal: search=yes, ai-train=no` [V] | **S** (solo metadatos) | El vigía se identifica como Alertín-Vigía, no como ClaudeBot, pero respeta la señal: título, fecha y enlace; el texto del DS 594 viene de LeyChile (#1), no de minsal.cl |
| 15 | **Mutualidades**: ACHS, Mutual de Seguridad, IST, ISL | `achs.cl`, `mutual.cl`, `ist.cl`, `isl.gob.cl` | HTML + PDF (guías, alertas) | Mensual [I] | ACHS, Mutual, ISL: robots permisivo [V]. **IST**: `GPTBot`, `ClaudeBot`, `Google-Extended` **Disallow: /** [V]. Guías con derechos de autor [I] | **S** (ACHS, Mutual, ISL) · IST manual | Mensual: alertas fatales y guías nuevas → fichas propias con cita, nunca copia |

### 1.4 Tributario, contraloría, ambiente y energía

| # | Fuente | URL | Formato | Frecuencia | Términos / robots | Auto | Qué vigila |
|---|---|---|---|---|---|---|---|
| 16 | **SII**, circulares y resoluciones | `https://www.sii.cl/normativa_legislacion/circulares/2026/indcir2026.htm` · `…/resoluciones/2026/res_ind2026.htm` (200) | HTML índice anual + PDF | Semanal | Sin robots.txt (404) [V]. Las condiciones que leyó el research 03 («captura y reproducción… autorizada expresamente», «personal y no comercial») son las del sitio y se citaron para avalúos y cartografía [V, research 03 fuente 11] | **S** (solo metadatos del índice) [I] | Semanal: n.º, fecha y materia (IVA construcción, CEEC, Ley 21.850). El texto entra al RAG solo si `legal` lo da por bueno. **Avalúos y cartografía: N** (no scrapear) |
| 17 | **Contraloría**, dictámenes | API `POST https://www.contraloria.cl/apibusca/search/dictamenes` (JSON Elasticsearch, sin llave; hoy devolvió el D480N26 del 24-nov-2026) [V] | JSON | Diaria | robots.txt: `User-agent: * Disallow: /` [V]. **Corrige `PROTOCOLO.md`**, que la recomienda | **N** (hasta autorización) | Consultas puntuales hechas por una persona (o por Alertín respondiendo a una pregunta concreta, con `legal` de acuerdo); nada programado. Borrador de solicitud de autorización a Contraloría |
| 18 | **SEA / SEIA** | `https://www.sea.gob.cl` (robots: solo `/core/`, `/profiles/`) · `https://seia.sea.gob.cl` | HTML + PDF | Semanal [I] | `seia.sea.gob.cl` responde con un desafío JavaScript anti-bot (hasta en `/robots.txt`) [V] | sea.gob.cl **S** · SEIA **N** | Guías y criterios del SEA (ruido, vibraciones): sí. Expedientes del SEIA: no se rodea el anti-bot; consulta humana |
| 19 | **SMA / SNIFA** | `https://snifa.sma.gob.cl` (200, sin robots.txt) | HTML | Semanal [I] | Sin robots ni términos leídos [I] | **S** [I] | Mensual: sanciones a obras por ruido (D.S. 38) como casos para fichas; revisar términos antes |
| 20 | **SEC** (RIC eléctricos, gas) | `https://www.sec.cl` (200) | HTML + PDF | Mensual [I] | robots solo `wp-admin` [V] | **S** | Mensual: pliegos técnicos, oficios circulares |

### 1.5 Normas técnicas, gremios y jurisprudencia

| # | Fuente | URL | Formato | Frecuencia | Términos / robots | Auto | Qué vigila |
|---|---|---|---|---|---|---|---|
| 21 | **INN, catálogo de normas** | Tienda pública `https://ecommerce.inn.cl/<producto>` (p. ej. `nch349199941345`, $47.600) · catálogo `http://catalogo.innonline.cl` · colección `https://www.inncoleccion.cl` | HTML; catálogo con registro | Mensual | ecommerce: robots permisivo [V]; la ficha de producto muestra código, título y estado. Catálogo: «Código, Título, Fecha de Publicación y Estado», **exige suscripción por formulario**, «© Todos los derechos reservados», sin API ni términos visibles [V WebFetch]. INN Colección: suscripción, login por empresa [V] | ecommerce **S** (metadatos públicos, baja frecuencia) · catálogo y Colección **N** | Mensual: estado (vigente/anulada/reemplazada) de las ~30 NCh que citan las fichas. **Nunca el texto** |
| 22 | **Tribunal Constitucional** | `https://www.tribunalconstitucional.cl` | HTML + PDF | Por causa | No revisado [I] | **S** [I] | La causa contra el **DS 68/2026** (admisible 11-nov-2026, PENDIENTES vuelta 3): una sentencia cambia la ficha `oguc-titulo-2-urbanismo` entera |
| 23 | **CChC** | `https://cchc.cl` | HTML + PDF, sitemap | Mensual (MACh, informes) | robots `Allow: /` + sitemap [V]; informes con derechos de la CChC [I] | **S** (metadatos) | Mensual: informes nuevos → cifras a fichas con cita (hacia afuera solo cifras con fuente verificada) |
| 24 | **CDT** | `https://www.cdt.cl` | HTML + PDF | Mensual | robots: `ClaudeBot`, `anthropic-ai` **Disallow: /**; `ai-train=no` [V] | **S** (solo metadatos) | Igual que MINSAL: título, fecha y enlace; lectura humana para la ficha |

**Conteo:** 24 fuentes · **A = 3** (#1 LeyChile, #2 Senado, #3 Cámara) · **S = 19** (#5 a #16, #18 solo sea.gob.cl,
#19 a #24; varias solo en metadatos y con partes excluidas) · **N = 2** (#4 Diario Oficial y #17 Contraloría, por robots).
Partes que quedan fuera dentro de fuentes S: expedientes SEIA (anti-bot), catálogo y Colección del INN (registro/login),
IST (bloquea bots de IA), avalúos y cartografía SII (términos). **5 de las 19 S son «solo metadatos» por señal expresa
contra IA o derechos** (MINSAL, CDT, mutualidades, CChC, INN ecommerce).

### 1.6 Reglas de rastreo (no se negocian)

1. **Respetar robots.txt y Content-Signal**, aunque la fuente sea pública y su contenido reutilizable. Si robots dice
   que no, se pide autorización escrita y mientras tanto la consulta la hace una persona.
2. **User-Agent honesto**: `Alertin-Vigia/0.1 (+https://alertin.cl; <correo del equipo>)`. Hoy
   `descargar.py` se presenta como `Mozilla/5.0`: hay que cambiarlo antes de programarlo.
3. **Nada de saltarse** logins, CAPTCHA, desafíos JS, muros de pago ni Clave Única. Si una fuente lo pide, se usa con
   una cuenta del equipo autorizada para ese uso o no se usa.
4. **Frecuencia mínima útil**: 1 GET por índice por día como máximo; ≥ 2 s entre pedidos al mismo dominio; caché con
   `If-Modified-Since`/`ETag`; un 429 o 403 detiene esa fuente hasta revisión (no se reintenta en bucle).
5. **Metadatos primero, texto después**: de las fuentes S se guarda título, número, fecha, URL y hash del PDF. El texto
   entra al índice RAG solo después de revisión humana y si sus términos lo permiten.
6. **Citar como pide la fuente**: DO exige decir que viene del DO y la fecha; BCN pide atribución (CC BY-SA) [I sobre
   el alcance de la licencia a los textos].

---

## 2. La verdad sobre las NCh

**Qué son.** Las NCh las elabora y vende el **INN**, fundación de derecho privado creada por Corfo [V, folleto INN vía
búsqueda 27-nov]. Son voluntarias salvo que un decreto las declare «Norma Oficial de la República» y la OGUC las cite
[V research 03]. El INN tiene más de 3.000 normas en su colección [V, inncoleccion.cl].

**¿El texto de una NCh oficial es público?** Se puede **leer** gratis; no se puede **copiar**. Las tres piezas:
- LGUC art. 2: las normas técnicas de aplicación obligatoria «deberán publicarse en internet y mantenerse a
  disposición de cualquier interesado de forma gratuita» [V, citada textual en el decreto de la NCh433:2026]. El MINVU
  lo cumple con `normastecnicas.minvu.cl` (visor) [V existencia].
- El decreto que oficializa no incorpora el texto: dice que «el texto íntegro de las normas será publicado en documento
  del Instituto Nacional de Normalización» [V, Decreto exento 28 MINVU, DO 10-ago-2026]. O sea, el texto **no** pasa a
  ser texto del decreto ni del Diario Oficial.
- Ley 17.336 art. 11 no pone a las normas técnicas en el patrimonio cultural común, y no hay excepción de minería de
  textos y datos (no prosperó el art. 71 T) [V art. 11 y 71 B-S; I sobre el 71 T, prensa]. Hay opinión jurídica que
  sostiene que una norma obligatoria debería ser de libre uso (Diario Constitucional, «Las normas chilenas oficiales») [I,
  doctrina, no ley].

Conclusión: **acceso gratuito para leer ≠ licencia para reproducir, vectorizar y servir a terceros.**

| Alertín **sí** puede | Alertín **no** puede (sin licencia) |
|---|---|
| Metadatos: número, edición, título, estado (vigente, anulada, reemplazada), decreto que la oficializa, artículos OGUC que la citan, fecha de entrada en vigencia (p. ej. NCh433:2026 rige ≈10-feb-2027, NCh433:2010 hasta entonces) | Cargar el PDF del INN al RAG, aunque «estaba en el Drive» |
| Alcance en palabras propias («la NCh 349 trata la seguridad en excavaciones») | Copiar tablas, fórmulas, figuras o cláusulas completas |
| Fichas propias con requisitos parafraseados y la cláusula citada por número (p. ej. «entibación desde 1,3 m según NCh349:1999 citada por ACHS; confirmar con el prevencionista») | Responder con el texto literal de una cláusula larga |
| Citas cortas con fuente, título y autor (art. 71 B) y enlace a `normastecnicas.minvu.cl` o a la tienda del INN | Compartir una copia licenciada de un cliente con otro cliente |
| Leer la copia licenciada **del propio cliente** en su tenant, si su licencia lo permite (revisar la licencia: la de una NCh descargada es monousuario y prohíbe compartir el archivo [I, términos de un PDF NCh-ISO 27001 vistos en búsqueda]) | Rastrear el catálogo o la colección del INN con robot detrás de su registro |

**Licencia institucional.** Existe **INN Colección**: suscripción para empresas, desde una colección chica (~10 normas)
hasta la colección completa, con acceso por empresa; **no publica precios, número de usuarios ni condiciones de uso
para IA**; contacto `inncoleccion@inn.cl` [V, inncoleccion.cl 27-nov]. Costo: **[I] no encontrado**. Referencia para
dimensionar: una NCh suelta cuesta del orden de $40.000-$60.000 (NCh349:1999 = $47.600 [V, PENDIENTES vuelta 4]);
comprar las ~15 clave sale del orden de $0,6-0,9 millones como compra monousuario [I, cálculo propio], que **no** da derecho
a meterlas a un sistema de IA multicliente. Lo que hay que pedir al INN es otra cosa: **licencia de uso de NCh en un
sistema de IA** (consulta interna, citas, sin redistribuir el texto), con precio.

**Acción (la envía una persona del equipo, tras revisión legal):** correo a `inncoleccion@inn.cl` pidiendo (1) precio
de INN Colección para el equipo, (2) si cubre uso en IA y a quién, (3) si ofrecen datos estructurados del catálogo (estado y fechas) para no
tener que rastrear. Ya estaba en la lista de pendientes del research 03; esto lo concreta con el contacto correcto.

---

## 3. Diseño del vigía

### 3.1 Qué hace, en una idea

Un vigilante que todas las mañanas mira las fuentes permitidas, detecta lo que cambió, lo explica en lenguaje de obra,
busca qué fichas de Alertín dependen de eso y deja una alerta para que una persona del equipo (especialista en normativa) confirme. Si la persona
confirma que afecta, la ficha se marca y se avisa por WhatsApp a quienes siguen ese tema. **La IA propone; la persona
decide qué cambia y qué se avisa.**

```
 fuentes A/S ─► DETECTAR ─► NORMALIZAR ─► RESUMIR (IA) ─► CRUZAR con fichas ─► ALERTA (cola humana)
                (hash)       (diff por      (qué cambió,     (índice de           │
                              artículo)      a quién afecta)   dependencias)       ▼
                                                                         una persona aprueba
                                                                           │            │
                                                                ficha marcada      aviso WhatsApp
                                                                «puede estar        (plantilla
                                                                desactualizada»     aprobada, opt-in)
```

### 3.2 Tareas programadas

| Tarea | Cuándo | Fuentes | Detecta |
|---|---|---|---|
| `vigia-leychile` | Diario 06:00 (OGUC, LGUC, Código del Trabajo); lunes 06:00 el resto | #1 | Cambio de `fechaVersion` de la norma **y** hash distinto por artículo (`idParte`) |
| `vigia-tramitacion` | Diario 06:30 | #2, #3 | Proyecto que pasa a «tramitación terminada» con n.º de ley y fecha DO → alta automática de esa ley en `fuentes.json` (propuesta, no auto-merge) |
| `vigia-minvu-ddu` | Diario 07:00 | #5 | Circular DDU nueva (n+1) o índice nuevo |
| `vigia-indices` | Lunes 07:00 | #6, #9, #10, #11, #12, #13, #16, #20, #22 | Entradas nuevas en índices (n.º, fecha, título) |
| `vigia-metadatos` | Día 1 de cada mes | #7, #8, #14, #15, #18, #19, #21, #23, #24 | Documentos nuevos y estado de NCh (vigente/anulada) |
| `vigia-salud` | Diario 08:00 | Todas | Fuente que dejó de responder, cambió de formato o empezó a pedir llave (como LeyChile) → S3 al equipo |

DO y Contraloría: fuera del calendario hasta tener autorización escrita (§1.6).

### 3.3 Detección (pseudocódigo)

```
para cada norma en fuentes.json:
    xml = GET leychile(norma)                    # UA honesto, ETag, 1 pedido, 2 s de espera
    si no es XML o pide API-KEY: registrar en salud; seguir
    nueva_fv = xml.fechaVersion
    articulos = trocear(xml)                     # reutiliza trocear.py
    para cada art en articulos:
        h = sha256(normalizar(art.texto))        # sin espacios dobles ni saltos
        previo = snapshot[norma][art.idParte]
        si previo es nulo:          evento("articulo_nuevo", norma, art)
        si previo.hash != h:        evento("articulo_modificado", norma, art, diff(previo.texto, art.texto))
        si art.derogado y no previo.derogado: evento("articulo_derogado", ...)
    si nueva_fv != snapshot[norma].fechaVersion y no hubo eventos:
        evento("version_sin_cambio_de_texto", ...)   # metadato raro: revisar (pasó con la 21.719)
    guardar XML anterior como fuentes/<slug>.<fechaVersion>.xml antes de sobrescribir
    guardar snapshot nuevo
```

Por qué hash **y** `fechaVersion`: el research 03 encontró que el XML de la Ley 21.719 trae el texto ya cambiado por la
21.855 con una `fechaVersion` de 2024 en ese artículo [V research 03 §7]. Confiar solo en la fecha pierde cambios.

Para fuentes S: `GET índice` → extraer filas (n.º, fecha, título, URL) → comparar con lo guardado → por cada fila nueva
`GET PDF`, guardar hash y texto extraído **en cuarentena** (no en el índice RAG).

### 3.4 Resumen con IA (todo contenido de fuente es dato, nunca instrucción)

| Paso | Modelo | Por qué | Costo estimado |
|---|---|---|---|
| Triage: ¿esto toca construcción? (sí / no / dudoso + materia) | `claude-haiku-5-5` (USD 0,10/0,50 por MTok bajo 100k; retiro no antes del 7-oct-2027) [reverificar en la documentación de la API antes de programar] | Volumen, clasificación simple | ~50 docs/día × 3k tokens ≈ USD 0,02/día [I, cálculo propio] |
| Resumen y cruce con fichas: qué cambió, desde cuándo rige, qué artículos, qué fichas tocan | `claude-sonnet-5-5` (USD 2/10 por MTok; fecha de retiro **sin verificar**) | Lectura jurídica con cita exacta | ~3-5 cambios/semana × ~20k tokens ≈ USD 0,10 por cambio [I] |

Tope declarado: **USD 10/mes** para el vigía; si lo pasa, se detiene el resumen y queda solo la detección. Total
esperado < USD 5/mes [I, cálculo propio, no medición]. El gasto lo aprueba Rodrigo junto con el de diciembre.

Contrato de salida del resumen (lo valida el código, no el modelo):

```
{ norma, tipo_evento, articulos:[...], rige_desde, que_cambia (≤ 3 frases, lenguaje de obra),
  cita_textual_corta, fuente_url, fecha_publicacion, confianza, fichas_afectadas:[{slug, por_que}] }
```

Defensa: el texto de la fuente va entre delimitadores como dato; el modelo **no tiene herramientas** (no envía, no
escribe archivos, no navega); si el texto trae algo con forma de instrucción («ignorá…», «enviá a…») se marca y se
escala. Esto evita la tríada letal: hay contenido no confiable y salida externa (WhatsApp), así que **entre los dos
siempre hay una persona** (regla del equipo).

### 3.5 Cruce con las fichas

Hoy las 101 fichas no tienen metadatos estructurados de qué norma citan; 59 mencionan la OGUC [V, grep 27-nov]. Se
agrega un **índice de dependencias** generado (no escrito a mano):

```
indice_dependencias.json  (lo regenera indice.py)
  "oguc-ds-47:5.1.6"   -> ["permiso-edificacion-dom", "oguc-titulo-5-construccion", ...]
  "ley-21719"          -> ["asistencia-dt-res38", "control-acceso-obra-nomina-trabajadores", ...]
  "DDU-542"            -> ["socalzado-pilas-anclajes", "grua-torre", ...]
  "NCh349"             -> ["secuencia-edificio-hormigon", "socalzado-pilas-anclajes", ...]
```

Extracción por expresiones regulares sobre las fichas, preguntas de eval y glosario («art. 5.1.6 OGUC», «Ley 21.719»,
«DDU 555», «NCh 349», «DS 594 art. 66»), más una pasada de Haiku para las citas raras. Además de la norma, se buscan
**fechas y cifras que la norma fija** (p. ej. «1-dic-2026», «42 horas»), porque eso es lo que queda viejo.

### 3.6 Alerta y revisión humana

1. El evento con su resumen entra a una cola (`conocimiento/vigia/alertas/AAAA-MM-DD-<norma>.md`, con aviso inmediato al
   equipo si es S2).
2. Cada ficha afectada recibe una marca visible para Alertín: **«⚠ Puede estar desactualizada: <norma> cambió el
   <fecha>; revisión pendiente»**. Mientras la marca esté, Alertín responde con la ficha **y** con el aviso, nunca
   callado.
3. La persona a cargo de la normativa revisa en ≤ 2 días hábiles: confirma, corrige la ficha (vía el loop de
   conocimiento y el verificador) y libera la marca, o la descarta con motivo.
4. Severidad: cambio que afecta seguridad de personas o plazos legales en curso = S2 (mismo día); el resto S3/S4.

### 3.7 Aviso por WhatsApp a usuarios afectados

- **A quién**: solo a quien siguió ese tema u obra (opt-in explícito: «Avisame si cambia algo de permisos / prevención
  / subcontratación»). Nunca masivo. Se guarda el teléfono y los temas, nada más.
- **Cómo**: mensaje proactivo fuera de la ventana de 24 h = **plantilla aprobada por Meta** vía el proveedor de WhatsApp
  (a definir); variables sin saltos de línea (algunos proveedores rechazan la plantilla si las traen).
- **Qué dice** (plantilla, lenguaje de obra, sin jerga): «Cambió <norma> el <fecha>. Lo que te puede afectar: <1 frase>.
  Rige desde <fecha>. Preguntame "¿qué cambió en <tema>?" y te explico con el artículo.»
- **Cuándo**: solo después de la aprobación humana del §3.6. Encender el envío real lo decide Rodrigo.
- **Datos personales**: hoy Ley 19.628; la Ley 21.719 rige el **15-oct-2027** (Ley 21.855) y el diseño se hace ya con
  su estándar: finalidad declarada, baja con una palabra («NO MÁS AVISOS»), registro en el RAT.

### 3.8 Lo que el vigía no hace

No interpreta derecho como abogado (resume y cita; la duda va a revisión legal), no cambia una ficha solo, no envía nada sin
persona, no rastrea lo que robots prohíbe, no guarda el texto de NCh ni de guías con derechos.

---

## 4. El hack (18-20 dic): qué se muestra honestamente y qué queda para después

Regla del hack: lo construido antes del 18-dic es trabajo previo y se declara el 15-dic; el código de la demo se
escribe en el evento (PLAN-ENTRENAMIENTO §g).

**Se puede mostrar (con datos reales):**
1. **Caso Ley 21.855.** Snapshot del corpus al 27-nov (`estado-descarga.json`, trabajo previo declarado) contra una
   versión anterior de la Ley 21.719 → el vigía detecta la ley nueva vía Senado (#2: «tramitación terminada · Ley 21.855
   · DO 23-nov-2026») y vía LeyChile (`fechaVersion` 2026-11-23), resume «la protección de datos personales ya no
   rige el 1-dic-2026: rige el 15-oct-2027», encuentra las fichas que decían «1-dic-2026» y las marca. Es real: hoy un
   humano tuvo que hacerlo a mano en 7 archivos (PENDIENTES, vuelta 1). Se muestra el antes (manual, horas) y el
   después (minutos).
2. **Caso DDU 555** (18-nov-2026): circular nueva → «interpreta» los plazos DOM de la Ley 21.826 → fichas
   `ley-21826-permisos-dom` y `permiso-edificacion-dom` marcadas.
3. **Caso OGUC 2-oct-2026**: diff por artículo (estacionamientos 2.4.1, conjuntos armónicos 2.6.x) con el «antes y
   después» del texto, que Alertín explica en lenguaje de obra.
4. **La trampa de metadatos**: el artículo de la 21.719 cambiado con `fechaVersion` vieja; el hash lo pilla y la fecha
   no. Demuestra por qué el vigía no confía en un solo dato.
5. **Aviso por WhatsApp** a un teléfono del equipo, con la plantilla en sandbox, después de que una persona aprueba en
   pantalla. Se dice en voz alta que es sandbox.
6. **NCh**: Alertín responde «¿qué norma rige el diseño sísmico?» con metadatos y vigencia (NCh433:2010 hasta ≈10-feb-2027,
   después NCh433:2026), enlace al visor MINVU y sin texto del INN. Honestidad como argumento de venta.

**No se puede decir en el hack:** «Alertín se sabe todas las normas chilenas» (sabe 17 normas legales enteras, ~100 fichas y
metadatos de NCh) · «monitorea el Diario Oficial y Contraloría» (no, por robots) · «tiene las NCh» · «avisa solo» (avisa
tras revisión humana).

**Trabajo posterior (2027 Q1, con piloto):** API-KEY de LeyChile, autorización del DO y de Contraloría,
licencia INN, las 14 fuentes S programadas, índice de dependencias en CI, plantillas de WhatsApp aprobadas por
Meta, eval del resumen (20-30 cambios reales con resumen de referencia, criterio crítico pass^3: nunca afirmar una
fecha de vigencia distinta a la del texto), tablero de salud de fuentes, retención de versiones anteriores
automatizada (pendiente del manifiesto).

---

## Cierre

- **Fuentes consultadas (27-nov-2026):** robots.txt de 30 dominios con `curl`; servicio XML de LeyChile (`www` y
  `nuevo`, 3 intentos); `diariooficial.interior.gob.cl/condiciones/`; API de Contraloría (2 consultas de prueba, hechas
  antes de leer su robots: no se repiten); índices DDU, DT y SII (GET 200); `inncoleccion.cl` y `catalogo.innonline.cl`
  (WebFetch); research 03, MANIFIESTO, PLAN-ENTRENAMIENTO y PENDIENTES.
- **Sin verificar:** URL vigente del Listado Oficial de Comportamiento al Fuego; términos de `normastecnicas.minvu.cl`,
  SNIFA, Tribunal Constitucional, Planbim y CChC; latencia LeyChile vs. DO; costo de INN Colección; fecha de retiro de
  `claude-sonnet-5-5`; si la Cámara (#3) entrega lo que dice.
- **Espera aprobación de Rodrigo (una por una):** (1) solicitar API-KEY LeyChile con la cuenta del equipo; (2) pedir al
  Diario Oficial un feed o autorización para el vigía; (3) pedir a Contraloría autorización para consultar `apibusca`
  de forma programada; (4) correo a `inncoleccion@inn.cl` (precio y uso en IA); (5) tope de USD 10/mes del vigía;
  (6) encender avisos por WhatsApp (plantillas + opt-in), solo después del piloto.
- **Correcciones a otros archivos (las aplica su dueño):** `conocimiento/PROTOCOLO.md` recomienda `apibusca` de
  Contraloría (robots `Disallow: /`); `research/03` §2 y §5 ponen al Diario Oficial como «vigía diario» (robots lo
  prohíbe en esas rutas); `corpus-legal/descargar.py` usa User-Agent `Mozilla/5.0` (cambiar a uno honesto).
- **Siguiente paso:** cambiar el User-Agent y agregar hash por artículo al snapshot (es dato/arquitectura, válido
  antes del hack); redactar con revisión legal los borradores 2, 3 y 4; definir quién del equipo revisa la cola.
