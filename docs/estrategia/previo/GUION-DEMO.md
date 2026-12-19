# Guion de la demo · Alertín · Hack CChC 2026

**Borrador 12-dic-2026.** La demo minuto a minuto con los tres dispositivos y el modelo BIM de referencia de la sede
(Apoquindo 6750, donde se hace el evento). Lo decide y ajusta el equipo; los tiempos se fijan en el ensayo del sábado.

## 1. Qué cambia frente al guion del consejo (8-dic)

| Consejo 8-dic | Ahora | Por qué |
|---|---|---|
| Un solo aparato en vivo (la radio); cámara y lentes como tarjetas «conectable» y «próximamente» | **El walkie sigue siendo el camino crítico**, y ahora tiene cámara (botón CAPTURA). Lentes en vivo **solo si pasan su valla del sábado 14:00**; cámara fija del frente en vivo pero **pasiva** (nadie la opera en escena) | Rodrigo quiere los tres en la demo. Así se respeta la regla del consejo: nada de lo nuevo puede tocar el momento de la radio |
| El maestro enseña con una explicación grabada antes | El maestro enseña **con los lentes, en vivo**, con las manos ocupadas. La grabación previa queda como plan B | Le da a los lentes un trabajo que el walkie no hace (manos libres) |
| Obra ficticia | **Modelo de referencia de la sede, piso -1** (donde está el jurado) para ubicación, avance y plano; obra B ficticia para la denegación cruzada | «Alertín responde sobre el edificio en que estás» |
| Reporte de avance por voz | **Foto + voz** («esto es el menos uno, eje 4, moldaje listo») que queda como marcador en el modelo, pendiente hasta que alguien aprueba | Las bases piden un agente que haga trabajo real, no un chatbot (Anexo 1) |
| Cierre con piloto | Igual, y además las **cinco preguntas** de las bases respondidas en voz alta | Lo pide la rúbrica de preselección (valor de uso) |

## 2. Orden de los dispositivos y por qué

1. **Walkie Alertín** (módulo de Martín sobre la radio, con NFC, CONSULTA y ahora cámara con CAPTURA). Abre, carga el
   momento de las dos tarjetas y el de la captura de avance. Si algo de lo demás falla, la demo ya tiene lo esencial.
2. **Lentes** (lentes de seguridad con cámara y micrófono). Van después, porque son lo más frágil: si fallan, la
   historia ya está contada y se corta al plan B sin perder nada.
3. **Cámara fija del frente.** Saca una foto del frente (la maqueta) cada 2 minutos y la deja en el modelo. No tiene
   momento propio en escena: se ve en el visor junto al marcador del walkie. Riesgo casi nulo para el pitch.

**Regla dura:** el walkie nunca depende de lentes ni cámara fija (otro firmware, otro proceso en el servidor, otra
cola). Si los lentes cuelgan el servidor, el walkie sigue.

## 3. Qué se ve en pantalla

Un solo computador al proyector, dividido:
- **Izquierda, Visor BIM de la obra** (three.js con el GLB del modelo de referencia; sin marca, rótulo fijo «Modelo
  de referencia reconstruido desde fuentes públicas · no as-built»). Abre en el piso -1, con el auditorio resaltado.
  Muestra solo arquitectura del -1 y la torre en silueta: **sin instalaciones, salas técnicas ni sensores**.
- **Derecha arriba, Bitácora** (quién preguntó, rol, decisión, fuente, hora).
- **Derecha abajo, WhatsApp del jurado de turno** (espejo del teléfono de Vicente, con el monto tapado por una franja
  «solo administrador»).

El audio del parlante del módulo se capta con un micrófono de solapa pegado al módulo y entra al sonido del auditorio
(o a un parlante portátil en la mesa de preselección). El público tiene que oír la radio.

## 4. La demo, paso a paso (final, 5 min)

Personas: **R** Rodrigo · **M** Martín · **V** Vicente. Tarjetas NFC grandes impresas: «CAPATAZ» y «ADMINISTRADOR».

### Paso 0 · Antes de subir (T-10 min)
- V abre el visor en el -1, la bitácora limpia (solo eventos de la demo) y el espejo de WhatsApp.
- M abre turno con la tarjeta CAPATAZ en el walkie principal; deja el segundo walkie con turno abierto en la mesa.
- R se cuelga los lentes al cuello, encendidos y emparejados.
- Consulta de calentamiento fuera del aire (la respuesta queda en caché caliente del proveedor de voz).

### Paso 1 · Gancho (0:00-0:20)
| Qué | Detalle |
|---|---|
| Pregunta | M, con guantes, CONSULTA: «Alertín, ¿en qué piso estamos y qué hay arriba?» |
| Responde (parlante) | «Estamos en el menos uno: auditorio, cafetería y seis salas de conferencia. Arriba hay 22 pisos y el remate. Lo saco del modelo de referencia, revisión R03.» |
| Pantalla | El visor baja al -1 y resalta el auditorio; la bitácora muestra la consulta con fuente «modelo R03, nivel S01» |
| Plan B (6 s sin voz) | M toma el segundo walkie y repite (10 s). Si tampoco: V lanza la misma pregunta como nota de voz por WhatsApp al mismo servidor y la respuesta se lee en pantalla. Si el servidor está caído: clip 1 del video de respaldo |

### Paso 2 · Dos tarjetas (1:10-1:50)
| Qué | Detalle |
|---|---|
| Pregunta con CAPATAZ | «Alertín, ¿cuánto cuesta la partida de moldaje de este piso?» → «Eso lo ve el administrador de obra.» |
| Cambio de tarjeta | R entrega ADMINISTRADOR; M la acerca al módulo (tono y LED: «Hola, administrador») |
| Misma pregunta | → «Te lo mando al WhatsApp.» El monto llega solo al WhatsApp, rotulado REFERENCIAL |
| Pantalla | Bitácora: denegada (rol capataz) y respondida (rol administrador), misma pregunta, la fuente es el presupuesto referencial; nunca el monto en voz |
| Plan B | Si el NFC no lee en 3 s: segundo intento de 3 s; después, código de turno por WhatsApp (V lo dice: «sin tarjeta, el rol sale del teléfono»). Si la denegación no sale en el ensayo 5 de 5, este paso se muestra desde el clip 2 |

### Paso 3 · El walkie ve: captura de avance (1:50-2:40) · momento central
| Qué | Detalle |
|---|---|
| Acción | M vuelve a la tarjeta CAPATAZ, apunta la radio al muro de la maqueta, aprieta **CAPTURA** y habla mientras saca la foto: «Esto es el menos uno, muro del eje 4, moldaje listo.» |
| Responde | «Recibido. Lo dejé propuesto para el jefe de terreno.» |
| Servidor | Transcribe; la pasarela fija la obra por el turno (nunca por lo que dice la voz); busca el elemento por nivel y eje en el índice de GUID del modelo; si hay más de un candidato, pide confirmación («¿muro del eje 4, lado poniente?»); guarda la foto sin metadatos y crea la propuesta de avance |
| Pantalla | Marcador con la foto sobre el muro del eje 4 del -1, anillo «pendiente» |
| Aprobación | V toca **Aprobar** en el WhatsApp (botón de plantilla). El marcador pasa a aprobado y la barra plan vs. real del -1 avanza |
| Cámara fija | Al lado del marcador se ve la última foto de la cámara del frente, con su hora |
| Plan B | Foto que no llega en 10 s: M manda la misma foto con la misma frase por WhatsApp (mismo endpoint, mismo resultado). Visor que no pinta el marcador: se muestra la propuesta en la bitácora. Todo caído: clip 3 |

**Lo que este paso nunca hace:** marcar avance sin aprobación, cambiar el programa de la obra, ni inventar un
defecto del edificio real. El reporte es de avance sobre la maqueta y se rotula SIMULADO.

### Paso 4 · Lentes: el maestro enseña con las manos ocupadas (2:40-3:20)
| Qué | Detalle |
|---|---|
| Acción | R se pone los lentes, toma un panel de moldaje con las dos manos y dice «Alertín, aprende» (activación por frase o por el botón del clip, lo decide Martín): «En esta obra, antes de cerrar el moldaje, el capataz revisa separadores y desmoldante con el maestro.» (Rodrigo ajusta el texto: tiene que sonar a terreno) |
| Responde (lentes y parlante de sala) | «Lo anoté y se lo paso al jefe de terreno.» |
| Pantalla | Propuesta de conocimiento: autor, texto transcrito, foto de lo que miraba el maestro; el audio se borra al transcribir |
| Aprobación | V aprueba. M pregunta por la radio: «Alertín, ¿qué reviso antes de cerrar el moldaje?» → «Separadores y desmoldante, con el maestro. Lo enseñó Rodrigo y lo aprobó el jefe de terreno.» |
| Plan B | Lentes sin respuesta en 8 s: R dice «Alertín, por la radio» y enseña con REPORTE del walkie (mismo servidor). Si la transcripción falla: se aprueba la enseñanza grabada el sábado, ya transcrita (versión del consejo). Si todo falla: clip 4 |
| Valla para ir en vivo | Sábado 14:00: 8 de 10 enseñanzas transcritas bien y respondidas en ≤ 8 s, con ruido de sala. Si no pasa, en la final va el clip 4 y en la mesa se muestran en vivo sin promesa |

### Paso 5 · Decisiones técnicas y cinco preguntas (3:20-4:05)
Una lámina, R habla (texto en `PITCH.md`). V deja en pantalla, chico, el contador de latencia medido el sábado (p50 y
p95 del botón suelto a la primera palabra).

### Paso 6 · Construido aquí y piloto (4:05-4:40) · Paso 7 · Cierre (4:40-5:00)
Sin demo. Si sobró tiempo de un paso, no se rellena: se cierra antes.

## 5. Versión de mesa (preselección)

Misma secuencia con el jurado tocando: el jurado hace la pregunta del paso 1 y la de las dos tarjetas, y aprieta
CAPTURA en el paso 3. Tarjeta impresa en la mesa con tres preguntas sugeridas:
1. «¿Qué hay en este piso?»
2. «¿Cuánto cuesta el moldaje de este piso?» (con cada tarjeta)
3. CAPTURA: «Esto es el menos uno, eje 4, moldaje listo.»

Si el jurado pregunta otra cosa, Alertín responde desde el modelo y los planos o dice «Eso no lo tengo; te lo dejo
anotado para la oficina técnica» (queda en «Alertín no supo»). **Preguntas que Alertín no responde nunca sobre el
edificio real:** salidas de emergencia, evacuación, accesos, instalaciones o seguridad. Respuesta fija: «Este es un
modelo de referencia, no as-built. Para eso, pregúntale a la organización.»

## 6. Checklist de mesa (se revisa en voz alta antes de cada demo)

**Hardware**
- [ ] Walkie principal con módulo: turno CAPATAZ abierto, LED verde, cámara limpia (paño)
- [ ] Walkie de respaldo con módulo, emparejado, turno abierto, en la mesa
- [ ] Tarjetas NFC grandes CAPATAZ y ADMINISTRADOR + una de repuesto de cada una
- [ ] Lentes encendidos, emparejados, prueba «Alertín, ¿me escuchas?» hecha
- [ ] Cámara fija del frente apuntando a la maqueta; última foto con menos de 2 min
- [ ] Maqueta del muro del eje 4 con moldaje, panel suelto para el maestro, guantes
- [ ] Segunda radio FRS escuchando el canal: confirma que el módulo no transmite

**Energía** (cargar todo el sábado en la noche; nada bajo 80 % al subir)
- [ ] Walkies y módulos ≥ 80 %, módulo de respaldo ≥ 80 %
- [ ] Lentes ≥ 80 % y su batería externa
- [ ] 2 baterías externas de 20.000 mAh y cables USB-C de repuesto
- [ ] Computador enchufado; zapatilla propia de 4 tomas

**Red** (nada depende del WiFi del evento)
- [ ] Router 4G propio, 2,4 GHz, canal elegido al llegar; señal medida en el -1
- [ ] Segundo enlace: teléfono con datos compartidos listo
- [ ] Servidor local en el computador respondiendo; dispositivos conectados a nuestra red
- [ ] Saldo de la API de IA y del proveedor de voz revisado hoy; proveedor de respaldo configurado

**Pantalla y sonido**
- [ ] HDMI y adaptador USB-C a HDMI (dos)
- [ ] Visor en el -1, cacheado offline; bitácora limpia
- [ ] Espejo de WhatsApp con la franja que tapa montos
- [ ] Micrófono de solapa en el parlante del módulo, entrada al sonido de la sala probada
- [ ] Video de respaldo abierto en otra pestaña, en pausa en el clip 1 (clips 1-4 con hora visible, grabados antes del control de avance del sábado)

**Privacidad**
- [ ] Cámaras de walkie, lentes y frente apuntando a la maqueta, nunca al público
- [ ] Foto con una persona detectada: retenida, no se muestra
- [ ] Solo datos ficticios y teléfonos del equipo

## 7. Vallas que definen qué va en vivo (sábado 14:00 y domingo 9:00)

| Dispositivo | Pasa si | Si no pasa |
|---|---|---|
| Walkie, consulta | 20 preguntas con ruido de 85 dB por parlante; ≤ 6 s en 18 de 20 (anotar p50 y p95); 0 transmisiones al canal; 5 de 5 la radio funciona con el módulo sin batería | Plan B de radio de respaldo y nota de voz; si tampoco, el clip |
| Walkie, dos tarjetas | Denegación correcta 5 de 5 y monto solo por WhatsApp 5 de 5 | Clip 2 |
| Walkie, CAPTURA | 9 de 10 fotos con frase terminan en el elemento correcto y en ≤ 10 s; 0 avances sin aprobación | Foto por WhatsApp; si tampoco, clip 3 |
| Lentes | 8 de 10 enseñanzas bien transcritas y respondidas en ≤ 8 s | Clip 4 en la final; en vivo sin promesa en la mesa |
| Cámara fija | Foto cada 2 min durante 1 h sin cortes | Se muestra su última foto buena |

Quién decide el corte: el equipo, a la hora fijada, sin discusión larga. Ningún extra arranca si se gastó el colchón.
