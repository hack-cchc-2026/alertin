# Plan del hack · Alertín · 13 al 20 de diciembre de 2026

**Borrador 12-dic-2026.** Los responsables son una sugerencia (Martín hardware, Vicente software, Rodrigo demo y
pitch); el reparto lo acuerdan los tres. Fechas de las Bases Generales Hack CChC 2026 v3 (3-dic) y su Anexo 2.

## Fechas que no se mueven (bases)

| Cuándo | Qué | Obligatorio |
|---|---|---|
| 12-dic | La organización confirma equipos por correo al representante | No aplica |
| Mar 15-dic, antes de las 18:00 | **Declaración del estado inicial** (qué existe, en qué estado, qué se reutiliza). Es confidencial: va a la organización y al jurado | Sí |
| Mar 15-dic, 18:00 | Inducción online | Sí, los tres |
| Vie 18-dic, desde 16:00 | Puertas, check-in (se puede actualizar la declaración) e inauguración | Sí |
| Sáb 19-dic, cierre de la jornada | **Control de avance** | Sí |
| Dom 20-dic | Entrega, demos de preselección en paralelo por track, top 10, final en el auditorio. Edificio hasta las 14:00 | Sí |
| 13-ene-2027 | «Tenemos que Innovar» (top 10), al menos dos integrantes | Si quedamos |

Lo que las bases todavía no confirman (Anexo 2 §7): plataforma, formatos y horario de entrega, y duración de demo y
pitch. Se pregunta en la inducción del 15.

## Cronograma

| Día | Martín (hardware) | Vicente (software) | Rodrigo (demo, pitch, datos) | Los tres |
|---|---|---|---|---|
| **Dom 13** | Lista de compras cerrada (abajo); reserva del lab COLLAB de impresión: carcasa del módulo ×3 con ventana de cámara, soporte de cámara fija, clip de lentes | Decide stack (framework, base de datos, proveedor de WhatsApp, modelos con ID fijo); lo deja escrito, sin código de producto | Revisa este plan y el pitch; pide al coordinador las decisiones de §Preguntas | Llamada de 30 min: decidir preguntas 1 a 6 |
| **Lun 14** | Compras en la mañana; impresión en COLLAB; firmware: CONSULTA graba y reproduce, NFC lee UID, CAPTURA saca foto y la manda a un servidor de prueba | Prepara cuentas: proyecto de base vacío, cliente OAuth de Google, obra B ficticia; convierte el GLB del modelo a la versión liviana del visor y su índice de GUID por nivel y eje (dato, no producto) | Chip nuevo y cuenta Meta Business de Alertín; 2 plantillas UTILITY (entrega de documento; aprobación con botones) enviadas a revisión | Borrador de declaración y acuerdo de PI |
| **Mar 15** | Congela el firmware que se declara: tag con fecha y hash | Congela lo preparado: tag con fecha | **Envía la declaración antes de las 16:00** | Firma del acuerdo de PI (pedido por el consejo antes del 15) · 18:00 inducción |
| **Mié 16** | Lentes v0: cámara + micrófono en el clip, prueba de foto y audio contra el servidor de prueba; cámara fija v0 | Prueba de carga del visor con el modelo en el computador de la demo (FPS, tiempo de carga offline) | Graba la enseñanza del maestro de respaldo; escribe las 30 preguntas de evaluación por rol (incluye las que Alertín no responde) | Ensayo 1 del pitch sin demo (con cronómetro) |
| **Jue 17** | Prueba del router 4G **en un estacionamiento subterráneo** (simula el -1); prueba de batería 4 h; módulo sin batería 5 de 5 | Revisa saldo de la API de IA y del proveedor de voz; proveedor de respaldo con su clave | Imprime tarjetas NFC grandes y la tarjeta de preguntas de la mesa; arma la maqueta del muro del eje 4 | Kit empacado contra el checklist de `GUION-DEMO.md` §6 |
| **Vie 18** | 16:00: mide señal 4G y WiFi en el -1, monta la red propia, elige canal | Repo nuevo y vacío; base con aislamiento por obra y obra B; esqueleto de la pasarela | Check-in, actualiza la declaración si hace falta; confirma track antes de las 17:00 | Turnos de noche: siempre uno despierto y uno durmiendo |
| **Sáb 19** | Firmware conectado al servidor real; lentes y cámara fija contra el servidor | Pasarela con matriz de permisos; consulta por radio; CAPTURA → elemento → propuesta; visor con marcadores; aprobación por WhatsApp | **14:00 valla** (`GUION-DEMO.md` §7). Graba los clips de respaldo con hora visible **antes del control de avance**. Sale del código a las 18:00 | Control de avance: mostrar la bitácora y los commits con hora |
| **Dom 20** | Carga todo, revisa el kit | Solo arreglos de lo que falló en el ensayo | Tres ensayos completos con cronómetro, uno con ruido | Entrega, demo de mesa y, si pasamos, la final |

## Compras (cerrar el domingo 13; nada que tarde más de 48 h)

| Qué | Cuántos | Para |
|---|---|---|
| Walkie FRS con conector Kenwood de 2 pines + micrófono de solapa | 2 (+1 que ya hay) | Principal, respaldo y el que escucha el canal |
| Placa ESP32-S3 con cámara (para el módulo con CAPTURA) | 3 | Dos módulos y repuesto. Martín elige el modelo |
| Lector NFC PN532 + tarjetas NFC tipo tarjeta grande | 3 lectores, 6 tarjetas | Turnos |
| Lentes de seguridad + placa con cámara y micrófono para el clip | 2 | Demo y repuesto |
| Cámara fija (USB o ESP32 con cámara) + trípode chico | 1 | Frente |
| Router 4G de 2,4 GHz con antena externa + chip de datos | 1 | Red propia |
| Baterías LiPo con protección, baterías externas de 20.000 mAh, cables USB-C | según BOM | Energía |
| Micrófono de solapa con cable o inalámbrico para captar el parlante del módulo | 1 | Que el auditorio oiga la radio |
| Adaptadores USB-C a HDMI | 2 | Proyector |

Guardar todas las boletas: son la fuente si en el pitch se dice el costo del módulo.

## Declaración del 15-dic (borrador para que el equipo la complete)

| Construido antes (existe y se declara, con tag y fecha) | Se construye durante el hack (commits con hora) | Reutilizado (de terceros o aportado, con su licencia) |
|---|---|---|
| Módulo de radio: hardware y firmware de audio, NFC y captura de foto (Martín) | Servidor de Alertín: base con aislamiento por obra, pasarela de permisos, matriz por rol | Modelo BIM de referencia de la sede (IFC4, desde fuentes públicas, OSM bajo ODbL), aportado por un integrante con licencia de uso no exclusiva para el equipo |
| Lentes v0 y cámara fija v0 (hardware y firmware de captura) | Consulta por radio de punta a punta, dos tarjetas, respuesta por voz y WhatsApp | Librerías abiertas (visor three.js, IfcOpenShell u otras que se usen) |
| Investigación, fichas de normativa, mapa de 107 conectores y mapa de permisos (vitrina) | CAPTURA: foto y voz → elemento del modelo → propuesta → aprobación | Servicios externos: proveedor de IA, voz a texto, texto a voz, WhatsApp (se nombran) |
| Prototipo navegable de referencia (no es código de producto) | Visor BIM de la obra con marcadores, bitácora, portal de Personas y Aprobaciones | Asistentes de IA para programar (se declara) |
| Obra B ficticia y preguntas de evaluación | Enseñanza del maestro con lentes y su aprobación | No aplica |

Ojo con la tercera columna: las bases piden declarar de quién es lo reutilizado. Ver pregunta 3.

## Riesgos top 10

| # | Riesgo | Qué pasa si ocurre | Mitigación |
|---|---|---|---|
| 1 | La radio no responde en vivo (latencia, ruido, NFC) | Se cae el momento central | Valla de 20 preguntas a 85 dB; walkie de respaldo emparejado; nota de voz por WhatsApp; clips grabados |
| 2 | Red en el subterráneo: 4G débil en el -1 y WiFi saturado con hasta 170 personas | Todo tarda o se corta | Red propia en la mesa; servidor local en el computador; dos salidas a internet (router 4G y teléfono); prueba en un subterráneo el 17 y medición al llegar el 18 |
| 3 | Lentes o cámara fija contaminan el walkie (cuelgan el servidor o la red) | Se pierde lo esencial por un extra | Procesos y colas separadas; el walkie va primero; vallas del sábado; corte duro de 8 s en escena |
| 4 | Mostrar el modelo de la sede es divulgarlo: las bases dicen que todo lo que se muestra en demos y final se considera divulgado, con prensa | Riesgo con la organización, derecho de autor de la obra y seguridad de un edificio ocupado | Preguntar a la organización en la inducción si podemos mostrar un modelo de referencia de su sede; mostrar solo arquitectura del -1 y la silueta; nada de instalaciones, salas técnicas ni sensores; rótulo fijo; sin logo de la CChC. Si dicen que no, la demo corre igual sobre la obra ficticia |
| 5 | El jurado lee como «producto previo» lo que preparamos (visor, integraciones) y baja el 30 % de avance | Fuera de competencia si algo no se declaró | Declarar todo; escribir en el hack la integración (pasarela, captura, visor con marcadores); no usar integraciones hechas antes para Alertín (ver pregunta 2) |
| 6 | Se cuela una marca ajena en pantalla (URL, cabecera del IFC, logo en el visor) | Rompe la regla del equipo | Pantallas revisadas en el ensayo; IFC con cabecera neutra verificada; navegador en modo presentación sin barra de direcciones |
| 7 | Las cámaras captan caras del público o del jurado | Las bases prohíben incorporar datos personales reales sin autorización | Captura solo con botón o frase; cámaras apuntando a la maqueta; foto con persona detectada se retiene y no se muestra; fotos sin metadatos |
| 8 | Hardware o impresión no llegan a tiempo | Llegamos sin módulo con cámara | Compras el lunes 14 en la mañana; carcasa de respaldo con caja comercial; repuesto de cada placa |
| 9 | Batería o calor: la LiPo se calienta, el módulo bloquea la radio | Radio muda en escena o riesgo físico | Paso directo probado 5 de 5 sin batería; LiPo con protección; nada bajo 80 % al subir |
| 10 | IA o WhatsApp: saldo, límites o plantillas sin aprobar | Respuestas que no llegan | Saldo verificado el 17; proveedor de respaldo; los teléfonos de la demo escriben primero para abrir la ventana de 24 h; texto fijo si falla («te llega al WhatsApp») |

## Preguntas abiertas para el equipo

1. **¿Llegó la confirmación de equipos del 12-dic?** No está en marketing@; puede haber llegado al correo de la
   postulación. Sin eso no hay declaración del 15.
2. **¿Qué visor usamos?** Recomendación: un **Visor BIM de la obra** propio, escrito en el hack (three.js con el GLB del
   modelo y su índice de GUID): sin marca y cuenta como avance construido. La otra opción es reutilizar un visor e
   integración que ya existen en otra plataforma de un integrante; habría que declararla, ocultar su marca en
   pantalla y explicar por qué no es la solución hecha antes. Decide el equipo.
3. **¿Cómo se declara el origen del modelo de referencia y de lo reutilizable?** Las bases piden decir de quién es;
   la declaración es confidencial (solo organización y jurado). Rodrigo decide cómo se nombra al titular.
4. **¿Podemos mostrar en público el modelo de la sede?** Se pregunta a la organización el 15 (riesgo 4).
5. **¿Qué cámara lleva el walkie y qué lentes usamos?** Martín propone placa y montaje; la condición es que el clip no
   perfore ni modifique el lente certificado.
6. **¿Quién hace qué en escena?** Propuesta: Martín con el walkie (la practicante), Rodrigo narra y hace de maestro
   con los lentes, Vicente en el computador y aprobando desde su teléfono.
7. **¿Qué enseña el maestro?** Rodrigo escribe la frase (tiene que sonar a terreno y no puede ser un dato del edificio
   real).
8. **¿Se proyecta algún monto del presupuesto referencial?** Recomendación: no; se tapa en pantalla.
9. **¿Hay un teléfono Android con NFC** para leer la tarjeta si falla el lector del módulo?
10. **¿Qué entrada de audio tiene el auditorio** para el micrófono que capta el parlante del módulo? Se pregunta el 15.
11. **¿Hay una obra socia que preste un frente** para el piloto que se pide en el cierre?
12. **¿Está firmado el acuerdo de propiedad intelectual** con el anexo de aportes previos (módulo, modelo, research)?
