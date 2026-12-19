# 10 · Identidad en la radio de obra (walkie-talkie Alertín): equipo + PIN vs. voz biométrica, y grabación de conversaciones

Fecha: 2026-11-28 · Autor: revisión legal asistida por IA (no es asesoría legal) · Sirve a: equipo Alertín · Jurisdicción: Chile

> **Aviso.** Análisis informativo preparado por un agente de IA. No es asesoría legal ni reemplaza a un abogado
> habilitado. Revisar con abogado antes de firmar, publicar o llevar a producción con clientes.

Vocabulario: **verificado** = leído en el corpus BCN de `conocimiento/corpus-legal/articulos/` (descarga de LeyChile) el
28-nov-2026 o en las fichas de normativa de Alertín que lo leyeron en fuente primaria el 27-nov-2026 · **inferido** =
lectura propia, de qué se infiere · **sin verificar** = no abierto en fuente primaria.

Fuentes base: `conocimiento/fichas/normativa/videovigilancia-laboral-dt-ley21719.md`,
`control-acceso-obra-nomina-trabajadores.md`, `asistencia-dt-res38.md`; corpus `ley-21719.jsonl`, `ley-19628.jsonl`,
`ley-21855.jsonl`, `codigo-del-trabajo.jsonl`.

## Veredicto en una tabla

| # | Opción | Semáforo | Por qué (norma) | Condición |
|---|---|---|---|---|
| 1 | Identidad por **equipo asignado** + **PIN o NFC** al iniciar turno | 🟢 | Dato personal común (nombre, RUT, cargo, radio asignada); base de licitud contractual/laboral (19.628 art. 4; 21.719 arts. 12-13). Sin biometría | Entrega de radio por acta, aviso de privacidad, RIOHS si se usa como medida de control, el operador de Alertín como encargado con contrato |
| 2 | **Voz biométrica** (verificación de hablante) | 🔴 hack · 🟡 producto solo opcional | Hoy: dato sensible por «características físicas» (19.628 art. 2 g, inferido) que exige consentimiento escrito (arts. 4 y 10). Desde 15-oct-2027: biométrico expreso (21.719 art. 16 ter, nombra «la voz»), consentimiento expreso + 4 informaciones, **sin** excepción laboral; consentimiento presumido no libre si no es necesario (art. 12) | Solo como segundo factor voluntario, con alternativa no biométrica, plantilla local, EIPD, abogado |
| 3 | **Grabar audio** de las conversaciones | 🔴 por defecto | DT y jurisprudencia tratan el audio como intensidad adicional de control (Temuco 2005; ORD 798/2024); finalidad de control del trabajador no es lícita (Dictamen 2328/130) | No grabar audio crudo de forma continua; si se graba, solo por finalidad de seguridad, en RIOHS, retención corta |
| 4 | **Transcribir** mensajes dirigidos a Alertín (comandos/consultas) | 🟡 | Dato personal común si no se procesa la voz para identificar; reglas de cámaras aplicadas por analogía (finalidad, RIOHS, reserva 154 ter, no sancionar) | Solo lo dirigido a Alertín (push-to-talk + palabra), no el canal completo; sin evaluación individual de desempeño |

## 1. Identidad por equipo asignado + PIN/NFC al iniciar turno · 🟢

**Qué trata.** Nombre, RUT, cargo, empresa empleadora (principal o subcontrato), número de serie de la radio, hora
de inicio y fin de sesión, permisos. Todo dato personal común.

**Riesgo.**
- 🟡 **Préstamo de radio o PIN compartido**: Alertín respondería con datos y permisos de otro. Es riesgo operacional,
  no ilicitud; se mitiga con PIN personal, cierre de sesión al devolver la radio y permisos mínimos por rol.
- 🟡 **Que la sesión de radio se vuelva registro de asistencia.** La DT separa control de acceso/herramienta de la
  asistencia: la jornada solo sale de un sistema válido (CT art. 33 + Res. Ex. 38/2024; ORD 1592/2019; ORD
  978/2020; verificado en la ficha de control de acceso). Un log de «inicio de turno en la radio» **no** puede
  usarse para pagar horas ni probar jornada, y si se integra con asistencia debe cumplir la Res. Ex. 38
  (certificación, autorización DT, un solo sistema).
- 🟡 **Geolocalización y trazabilidad permanente** de la persona por la radio: es una medida de control que pide
  RIOHS y proporcionalidad (CT art. 154 inc. final, verificado: «toda medida de control» por medios idóneos,
  general e impersonal). La Res. Ex. 38 limita la geolocalización al momento de marcar (ficha de asistencia,
  verificado allí).

**Requisitos.**
1. Acta de entrega de la radio con número de serie (como un EPP o herramienta).
2. PIN de 4-6 dígitos o tarjeta NFC (la credencial de obra si ya existe); el NFC es tarjeta, no biometría.
3. Aviso de privacidad al trabajador: qué datos, para qué, quién es responsable (la constructora o el subcontrato
   empleador) y quién es encargado (el operador de Alertín), retención, derechos. Hoy 19.628 art. 4 (informar propósito); desde el
   15-oct-2027 el deber de información y las bases del art. 13 de la 21.719 (verificado).
4. Si la radio registra ubicación o actividad de la persona: capítulo en el **RIOHS** (CT arts. 153 y 154; copia a
   la autoridad de salud y a la DT en 5 días, art. 153 inc. 3, verificado).
5. Permisos por rol, no por persona: Alertín responde según cargo y obra; mínimos privilegios.
6. **Contrato de encargo** constructora → operador de Alertín (21.719 art. 15 bis, verificado: el encargado que trata fuera del
   encargo pasa a ser responsable). Si el subcontrato es empleador de los trabajadores, la cadena de
   responsable/encargado se fija en el contrato con la principal (inferido; revisar con abogado).
7. Reserva de los datos del trabajador (CT art. 154 ter, verificado).

## 2. Voz biométrica (verificación de hablante) · 🔴 en el hack · 🟡 en producto, solo opcional

**¿Es dato sensible hoy (Ley 19.628)?** La 19.628 no nombra la biometría. Dato sensible es el que se refiere a
«las características físicas o morales de las personas» (art. 2 g, verificado). Una plantilla de voz que
identifica a una persona encaja en «características físicas»: **inferido** (no encontré dictamen ni fallo que lo
declare para la voz). Consecuencia práctica: tratarla como sensible, lo que exige ley que lo autorice,
consentimiento del titular o beneficio de salud (art. 10, verificado), y la autorización debe ser **escrita** e
informada (art. 4, verificado).

**¿Y desde el 15-oct-2027 (Ley 21.719)?** Fecha fijada por la Ley 21.855 (art. único n.º 2, verificado en corpus;
reemplaza el plazo de 24 meses que apuntaba al 1-dic-2026).
- **Art. 16 ter** (verificado): biométricos son los obtenidos por «un tratamiento técnico específico» de
  características físicas, fisiológicas o conductuales que «permitan o confirmen la identificación única», «tales
  como la huella digital, el iris, los rasgos de la mano o faciales **y la voz**». Una verificación de hablante
  es exactamente eso.
- Solo se tratan si se cumple el **art. 16 inc. 1** (consentimiento **expreso**, escrito, verbal o por medio
  tecnológico equivalente) **y** se informa: (a) sistema biométrico usado, (b) finalidad específica, (c) período de
  uso, (d) cómo ejercer derechos (verificado).
- **Sin consentimiento, solo en los casos del art. 16 bis inc. 2** (verificado): vida o integridad, alerta
  sanitaria, investigación, defensa judicial, medicina preventiva o laboral y evaluación de capacidad laboral,
  ley expresa. Identificar a quién habla por la radio no calza en ninguno (inferido).
- **La excepción laboral del art. 16 e)** («ejercicio de derechos y cumplimiento de obligaciones … en el ámbito
  laboral … en el marco de la ley», verificado) existe para sensibles en general, pero el 16 ter remite solo al
  16 bis inc. 2 para biométricos. Lectura: **la excepción laboral no está disponible para la voz biométrica**;
  norma especial gana sobre la general (inferido, misma conclusión que la ficha de control de acceso; confirmar con
  abogado).

**Consentimiento real en relación laboral.** El art. 12 de la 21.719 (verificado) exige consentimiento libre,
informado, específico, previo, revocable en cualquier momento sin expresión de causa y por medios gratuitos y
permanentes, y **presume no libre** el consentimiento recabado en la ejecución de un contrato en que esa
recolección no es necesaria. La identificación por radio se logra sin biometría (opción 1), así que la voz no es
necesaria y un consentimiento metido en el contrato de trabajo o en la inducción se presume no libre. Además CT
art. 5 (verificado): las facultades del empleador tienen como límite la intimidad y la vida privada del
trabajador, y los derechos laborales son irrenunciables.

**Qué dice la DT sobre biometría en el trabajo** (de las fichas; fuente primaria leída el 27-nov-2026):
- **Res. Ex. 38/2024 art. 7 g** (asistencia): al menos 2 métodos de identificación y **al menos uno sin biometría
  ni datos personales** (clave, patrón, tarjeta). **Art. 57**: datos no exigidos por el CT (huella) solo con
  conformidad **escrita** con finalidad, sin transferir a terceros salvo el prestador, eliminables a pedido,
  destruidos entre 90 y 120 días tras el término. Rige para asistencia, no para la radio, pero es la señal más
  clara de la DT: biometría solo opcional y con alternativa (aplicación analógica: inferido).
- **ORD 2000-49883 (7-ago-2026)**: análisis automatizado y permanente del rostro de un trabajador puede afectar
  desproporcionadamente sus derechos; rasgos biométricos exigen resguardos reforzados (finalidad, acceso limitado,
  custodia, reserva, conservación estrictamente necesaria, eliminación segura).
- **Dictamen 388/32 (2-sep-2026)**: tecnología sobre la persona solo con fin preventivo; prohíbe usarla para
  desempeño, productividad individual, disciplina o despido; excluye expresamente la biometría de asistencia.
- **Sin verificar**: no encontré un dictamen DT específico sobre biometría de voz ni sobre biometría fuera de
  asistencia.

**Si algún día se ofrece en producto (requisitos mínimos):**
1. **Opcional y como segundo factor**, nunca único. La alternativa no biométrica (PIN/NFC) es obligatoria en la
   práctica (art. 12 + señal de Res. Ex. 38 art. 7 g) y no puede tener peor servicio.
2. Consentimiento expreso separado del contrato y de la inducción, revocable desde la misma radio o la app, con
   las 4 informaciones del art. 16 ter; registro de prueba del consentimiento (art. 12: la carga es del
   responsable, verificado).
3. **Plantilla (embedding) local** en la radio o en el gateway de obra; nunca audio de enrolamiento guardado; la
   plantilla no sale de Chile ni va a proveedor de IA externo. Si sale a la nube fuera de Chile: régimen de
   transferencia internacional de la 21.719 (número de artículo sin verificar en el corpus) y DPA con el
   proveedor.
4. **Retención**: plantilla borrada al revocar, al terminar la relación laboral o al cerrar la obra, lo que ocurra
   primero (21.719 principio de proporcionalidad/temporalidad, inferido; la Res. Ex. 38 art. 57 da 90-120 días
   para huella de asistencia como referencia).
5. **Evaluación de impacto (EIPD)** antes de operar: probable alto riesgo; además letra b) si es a gran escala
   (varias obras de una constructora) (21.719 art. 15 ter, verificado; encaje inferido).
6. Seguridad reforzada y reporte de vulneraciones (21.719 arts. 14 quinquies y 14 sexies, verificado).
7. No usar la verificación para perfilar, evaluar desempeño ni sancionar (Dictamen 388/32; 21.719 art. 8 bis
   sobre decisiones automatizadas, verificado el título).
8. Abogado externo antes del primer cliente.

## 3. Grabar o transcribir las conversaciones de radio · 🔴 audio continuo · 🟡 transcripción de lo dirigido a Alertín

**Distinción clave (inferido).** Grabar o transcribir la voz **sin** procesarla para identificar al hablante no es
biometría del art. 16 ter (falta el «tratamiento técnico específico» que identifica); es dato personal común
(la voz más el ID de la radio identifican a la persona). Si el contenido revela salud (un accidente, una lesión),
ese fragmento es sensible (21.719 art. 16 bis).

**Aviso.** Nunca clandestino: el trabajador sabe que Alertín escucha cuando se le habla (Dictamen 2328/130 exige
medida conocida; aplicación a la radio por analogía, inferido). Tono o mensaje de voz al iniciar sesión: «Alertín
escucha solo cuando lo llamás».

**Reglamento interno (CT 153-154).** Si la constructora graba o transcribe para algo más que responder la consulta,
es medida de control: va en el RIOHS, general e impersonal, por medios idóneos (CT art. 154 inc. final,
verificado). Copia a la autoridad de salud y a la DT en 5 días (art. 153). Finalidad declarada: seguridad y
coordinación de obra, **nunca** control de personal (Dictamen 2328/130; ORD 408/2025).

**Audio.** La ficha de cámaras recomienda «no grabar audio»: ninguna norma general lo prohíbe, pero el fallo de
Temuco 2005 (Rol 1398-2005) y el ORD 798/2024 lo tratan como agravante. **Sin verificar**: aplicación del art. 161-A
del Código Penal (grabación de comunicaciones de carácter privado) a un canal de radio de trabajo; probablemente no
es «privado» si es un canal laboral conocido, pero no lo revisé en fuente primaria: pregunta para abogado.

**Retención (propuesta, sin plazo legal en días; inferido).**
- Audio crudo de la consulta a Alertín: no se guarda; se transcribe y se borra en el acto (o máximo 24-72 h para
  depurar errores en el piloto, con aviso).
- Transcripción operativa (consultas y respuestas): mientras dure la obra, anonimizable al cierre.
- Incidente o accidente: se conserva y sella mientras dure la investigación (DS 44, Ley 16.744) o una acción
  judicial.
- Desde el 15-oct-2027: solo el tiempo necesario y luego suprimir o anonimizar (21.719 art. 3, según ficha).

**Acceso.** Nominado (administrador de obra, prevencionista), con registro de accesos; el trabajador puede ver lo
suyo (Dictamen 2328/130 por analogía; derechos de acceso de la 21.719); reserva frente a todos los demás (CT art.
154 ter, verificado). **No sancionar con lo grabado** por regla general (Dictamen 2328/130, ORD 798); no medir
productividad individual (388/32).

**Subcontratistas.** El trabajador del subcontrato no es empleado de la constructora: el RIOHS de la principal no
lo obliga por sí solo. Hace falta: cláusula en el contrato de subcontrato y en el Reglamento Especial de la obra
(DS 76 art. 12 para obras con más de 50 trabajadores, según ficha de control de acceso), aviso al trabajador, y que
el subcontrato lo incorpore a su propio RIOHS si lo tiene (CT art. 153, 10 o más trabajadores). Los datos de un
subcontrato no se comparten con otro (inferido). La cadena: constructora responsable, operador de Alertín encargado, subcontrato
co-responsable de sus trabajadores (inferido; definir en contrato con abogado).

**Dónde se procesa.** Transcripción (ASR) y LLM en proveedores externos = el operador de Alertín subcontrata encargados: requieren
autorización expresa del responsable (21.719 art. 15 bis, verificado) y, si están fuera de Chile, el régimen de
transferencia internacional (sin verificar el artículo). Preferible: ASR en el gateway de obra o en región con
DPA, sin entrenamiento del proveedor con los datos.

## 4. Recomendación

**Hack CChC (18-20 dic, demo):**
- 🟢 Identidad por **radio asignada + PIN** (o tarjeta NFC si el hardware la trae). **Cero biometría**, cero
  verificación de hablante, ni siquiera «de prueba».
- Usuarios de la demo = el propio equipo o personas ficticias; no trabajadores reales de una obra sin contrato y aviso.
- Push-to-talk con palabra de activación: Alertín solo procesa lo que se le dirige; audio borrado tras transcribir; sin
  grabación del canal.
- Respuestas por rol (capataz, prevencionista, jornal), no por persona.
- En el pitch decir: «identifica por el equipo asignado y un PIN; no usa biometría». No prometer «reconoce tu voz».

**Producto (después del hack):**
1. Identidad base: radio asignada + PIN/NFC, cierre de sesión al devolver, permisos por rol.
2. Paquete legal por cliente: contrato de encargo (operador de Alertín como encargado), cláusula de subcontratistas, capítulo de RIOHS
   «Radio Alertín» (finalidad, no audio continuo, retención, acceso, no sanción), aviso al trabajador, RAT.
3. Separar radio de asistencia: el log de la radio no es registro de jornada (Res. Ex. 38).
4. Voz biométrica: solo si un cliente la pide, como segundo factor voluntario, local, con EIPD y abogado antes; si
   no hay demanda clara, no construirla.
5. Revisión por abogado externo antes del primer piloto con trabajadores reales (datos de trabajadores, posible
   dato de salud en incidentes, subcontratistas).

## Preguntas para abogado (ya formuladas)
1. ¿Comparte la lectura de que la excepción laboral del art. 16 e) de la 21.719 no habilita biometría, por la
   remisión del art. 16 ter al 16 bis inc. 2?
2. ¿Una plantilla de voz es dato sensible bajo el art. 2 g de la 19.628 vigente hasta el 15-oct-2027?
3. ¿Aplica el art. 161-A del Código Penal a la grabación de un canal de radio de trabajo conocido por los
   trabajadores?
4. ¿Cómo se estructura responsable/encargado cuando los trabajadores son de subcontratistas y el cliente del operador de Alertín es
   la constructora principal?

## Cierre
- **Fuentes consultadas:** corpus BCN local (Ley 21.719 arts. 8 bis, 12, 13, 14 quinquies, 14 sexies, 15 bis, 15 ter,
  16, 16 bis, 16 ter; Ley 19.628 arts. 2, 4, 10; Ley 21.855 art. único; CT arts. 5, 153, 154, 154 ter), leído el
  28-nov-2026; fichas de normativa Alertín del 27-nov-2026 (Dictamen 2328/130, ORD 798/2024, ORD 408/2025, ORD
  2000-49883/2026, Dictamen 388/32/2026, Res. Ex. 38/2024, ORD 1592/2019, ORD 978/2020, fallo Temuco Rol 1398-2005).
- **No verificado:** dictamen DT específico sobre voz biométrica; art. 161-A Código Penal; número de artículo del
  régimen de transferencia internacional de la 21.719; calificación de la voz como sensible bajo la 19.628.
- **Espera aprobación:** nada para el hack si se sigue la recomendación; para producto, decisión de Rodrigo sobre
  abogado externo antes del primer piloto.
- **Siguiente paso:** el equipo diseña la demo con radio + PIN; con revisión legal se redacta el capítulo
  RIOHS «Radio Alertín» y el aviso al trabajador como plantilla cuando haya cliente.
