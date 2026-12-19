# Pitch Alertín · Hack CChC 2026

**Borrador 12-dic-2026 para el equipo (Rodrigo, Vicente, Martín).** Lo ajustan los tres y se ensaya con cronómetro.
Va junto a `GUION-DEMO.md` (qué pasa en escena segundo a segundo) y `PLAN-HACK.md` (cómo llegamos).

## Lo que manda en este pitch

- **Dos rúbricas, dos públicos.** La preselección se hace en mesa, en paralelo por track, ante al menos 3 jurados
  (pesa 30 % el avance construido en el evento). La final es en el auditorio, ante el jurado de la final (pesa 30 % la
  demostración funcional). Fuente: Bases Generales Hack CChC 2026, v3 del 3-dic, §4, §5 y «Evaluación».
- **La duración no está confirmada.** El Anexo 2 dice que la duración de la demo y del pitch «están por confirmar».
  Por eso hay tres versiones: 5 min (final), 2 min (mesa o jurado que pasa) y 60 s (pasillo).
- **Las bases piden responder cinco preguntas:** quién es su dueño, cuándo actúa, hasta dónde llega sola, cómo se
  corrige y qué necesita para funcionar en una empresa real (Anexo 1, «Qué se espera de una solución»). Y piden «un
  agente que hace parte de un trabajo real de la industria, no un chatbot que responde preguntas». El pitch responde
  las cinco en voz alta y muestra a Alertín **haciendo trabajo**: reporta avance, deja evidencia en el modelo, propone
  y espera que una persona apruebe.
- **Cambio del 12-dic (Rodrigo): el walkie tiene cámara.** Botón CAPTURA: foto + frase de voz («esto es el piso 8, eje
  B») y Alertín registra el avance en el modelo BIM. Es el momento central: **un solo aparato que la obra ya usa
  pregunta, ve y reporta**. Orden de los dispositivos: walkie (pregunta, tarjetas, captura) → lentes (el maestro enseña
  con las manos ocupadas) → cámara fija del frente (pasiva: sus fotos llegan solas al modelo, nadie la opera en escena).
- **Estamos sentados dentro del modelo.** El evento es en Apoquindo 6750, piso -1. En ese piso están el auditorio de
  430 personas, la cafetería y seis salas de conferencia (ficha técnica del modelo, `cchc-bim-2026-12/research/01`,
  fuente F8, verificada). Alertín responde sobre ese mismo piso.

## Reglas de texto (valen para las tres versiones)

- Ninguna marca de las empresas de los integrantes, ni en pantalla ni en lo hablado. El visor se llama **«Visor BIM de la obra»** o «el modelo BIM».
- Nunca «primeros», «únicos», «gemelo digital», «certificado», «cualquier walkie», «previene accidentes». Procore AI Go
  ya responde por voz y prueba lentes Meta en beta cerrada; weavix y Valoon también hablan por radio o voz
  (`docs/investigacion/research/01`). Lo nuestro: **el permiso se toca con una tarjeta** y **lo que sabe el maestro queda
  aprobado y citado**.
- El modelo de la sede se nombra siempre como **«modelo de referencia, reconstruido desde fuentes públicas, no
  as-built»**. Ningún defecto, falla ni incidencia se inventa sobre el edificio real: los reportes de la demo son de
  avance o de bodega, y se rotulan SIMULADO.
- Ninguna cifra sin fuente. Las que usa este pitch están en la tabla del final.
- Sin logo de la CChC en ninguna lámina (las bases piden autorización escrita para usar su marca).

---

## Gancho (los primeros 20 segundos)

> Martín, con guantes, aprieta CONSULTA en la radio: «Alertín, ¿en qué piso estamos y qué hay arriba?»
> La radio contesta por su parlante: «Estamos en el menos uno: auditorio, cafetería y seis salas de conferencia.
> Arriba hay 22 pisos y el remate. Lo saco del modelo de referencia, revisión R03.»
> En la pantalla, el Visor BIM de la obra se para en el piso -1, con el auditorio marcado.

Rodrigo, sin pausa: **«Este edificio lo construyó gente que hablaba por radio. Hoy la obra sigue hablando por radio.
Le pusimos cerebro.»**

---

## Versión de 5 minutos (final en el auditorio)

Quién habla: **R** = Rodrigo (narra y hace de maestro con los lentes) · **M** = Martín (en escena con la radio, que
ahora pregunta y también captura con su cámara; hace de practicante) · **V** = Vicente (en el computador; aprueba como jefe de terreno y administrador desde su
teléfono, que se proyecta). Los tiempos son de pared, con la demo incluida. Detalle técnico y planes B en
`GUION-DEMO.md`.

| Tiempo | Quién | Qué se dice (texto hablado) | Qué pasa en escena |
|---|---|---|---|
| 0:00-0:20 | M, radio | (Gancho, arriba) | Radio responde; visor en el piso -1 |
| 0:20-0:35 | R | «Este edificio lo construyó gente que hablaba por radio. Hoy la obra sigue hablando por radio. Le pusimos cerebro. Somos Alertín: Martín hace el hardware, Vicente el software y yo vengo de terreno.» | Lámina 1 de fondo |
| 0:35-1:00 | R | «Piensen en la practicante en su primer día. La mandan sola al menos uno a revisar un muro. No conoce la obra, no trae el plano y con guantes no va a sacar el teléfono. Lo que hace hoy es subir a la oficina técnica o preguntarle a alguien que también está ocupado. La Comisión Nacional de Productividad midió que en edificación en altura producimos 0,24 m² por persona al día, y los países de referencia 0,37. Una parte de esa brecha se va en esto: buscar la información que ya existe.» | Lámina 2: la cifra con su fuente, grande |
| 1:00-1:10 | R | «Le pasamos la radio. Martín es la practicante.» | M toma la radio |
| 1:10-1:50 | M, R, V | M: «Alertín, ¿cuánto cuesta la partida de moldaje de este piso?» (con la tarjeta CAPATAZ ya pasada) · Radio: «Eso lo ve el administrador de obra.» · R le entrega la tarjeta ADMINISTRADOR; M la acerca al módulo y repite la pregunta · Radio: «Te lo mando al WhatsApp.» · R: «Misma pregunta, dos tarjetas. El monto nunca se dice en voz alta. Y quien decide qué ve cada rol no es la IA: es una regla en nuestro servidor, antes de que la pregunta llegue al modelo.» | Pantalla: bitácora con las dos consultas, una denegada y otra respondida; el WhatsApp del administrador recibe el monto rotulado REFERENCIAL, tapado en la proyección |
| 1:50-2:40 | M, V, R | R: «La misma radio también ve.» M apunta la radio al muro de la maqueta, aprieta **CAPTURA** y habla mientras saca la foto: «Esto es el menos uno, muro del eje 4, moldaje listo.» · Radio: «Recibido. Lo dejé propuesto para el jefe de terreno.» · V, en su teléfono, toca **Aprobar** · R: «Una sola radio, la que la obra ya usa: pregunta, ve y reporta. Alertín no marca el avance solo: lo propone con su foto, y una persona lo aprueba.» | En el Visor BIM aparece un marcador con la foto sobre el muro del eje 4 del -1, primero pendiente y luego aprobado; la barra plan vs. real del piso se mueve. Al lado, la última foto de la **cámara fija del frente** (llega sola cada 2 min, nadie la opera en escena) |
| 2:40-3:20 | R (lentes), V, M | R se pone los lentes de seguridad, toma un panel de moldaje con las dos manos: «Alertín, aprende: en esta obra, antes de cerrar el moldaje, el capataz revisa separadores y desmoldante con el maestro.» · Lentes: «Lo anoté y se lo paso al jefe de terreno.» · V aprueba · M, por radio: «Alertín, ¿qué reviso antes de cerrar el moldaje?» · Radio: «Separadores y desmoldante, con el maestro. Lo enseñó Rodrigo y lo aprobó el jefe de terreno.» | Pantalla: la propuesta de conocimiento con su autor, aprobada; la respuesta siguiente lo cita |
| 3:20-4:05 | R | «Cinco preguntas que nos pidieron las bases. ¿Quién es el dueño? El administrador de obra: invita, da los roles y entrega las tarjetas. ¿Cuándo actúa? Solo cuando aprietas un botón; no escucha el canal. ¿Hasta dónde llega solo? Responde y propone; nunca escribe en el software de la obra ni aprueba nada. ¿Cómo se corrige? El jefe de terreno rechaza, el maestro vuelve a enseñar y todo queda en la bitácora con su fuente. ¿Qué necesita? Radios con conector Kenwood de dos pines, un módulo por radio, el modelo y los planos de la obra en solo lectura, y un administrador que invite.» | Lámina 4: las cinco preguntas con su respuesta en una línea |
| 4:05-4:40 | R | «Lo que construimos aquí, desde el viernes: [completar el domingo con lo real del control de avance]. Lo que traíamos, declarado el 15: el módulo de radio, el modelo de referencia y la investigación. Para un piloto pedimos una obra socia que preste un frente por cuatro semanas. Semana cero medimos cuántas consultas suben hoy a la oficina técnica y cuánto tardan. Semanas uno a cuatro, lo mismo con Alertín. El jefe de terreno decide si pasó.» | Lámina 5: construido aquí / traído / piloto |
| 4:40-5:00 | R | «La obra ya habla por radio. Ahora la radio sabe la obra, y cada uno escucha lo que le toca. Somos Alertín.» | Lámina final: nombre y contacto del equipo |

**Si algo falla en vivo** (texto fijo, no se improvisa): «Esto pasa en obra todos los días: por eso Alertín nunca te
deja en silencio.» y se pasa al plan B del paso (ver `GUION-DEMO.md`). Nunca se explica la falla en escena.

**Notas de entrega**
- R no lee. M y V tienen una sola línea cada uno fuera de la demo, para que la voz del pitch sea una.
- La cifra de 0,24 y 0,37 se dice una vez y queda en pantalla. No se agrega la del IPLC 2025 (0,26; con BIM 0,29 y
  sin BIM 0,24): la ficha del equipo la marca como fuente secundaria y advierte que no es comparable con 2020.
- «Le pusimos cerebro» y «pregunta, ve y reporta» son las frases que el jurado tiene que poder repetir.

---

## Versión de 2 minutos (demo de mesa en la preselección o jurado que pregunta)

En la mesa el jurado **toca**: se le pasa la radio y las tarjetas. Si el jurado tiene poco tiempo, se usa esta.

| Tiempo | Quién | Qué se dice | Qué pasa |
|---|---|---|---|
| 0:00-0:15 | R | «Alertín le da cerebro a la radio que la obra ya usa. ¿Le hace una pregunta? Apriete CONSULTA.» | Se le pasa la radio al jurado con la tarjeta CAPATAZ ya leída |
| 0:15-0:45 | Jurado, R | Pregunta sugerida en una tarjeta impresa: «¿Qué hay en este piso?» o «¿Cuánto cuesta el moldaje de este piso?» · R: «Ahora acerque esta otra tarjeta y pregunte lo mismo.» | Voz por el parlante; la diferencia por tarjeta se ve en la bitácora |
| 0:45-1:15 | Jurado, M | «Y la misma radio ve.» El jurado apunta la radio a la maqueta, aprieta CAPTURA y dice «esto es el menos uno, eje 4, moldaje listo» | Marcador con la foto en el Visor BIM, pendiente; V lo aprueba |
| 1:15-1:35 | R | «Con los lentes el maestro enseña con las manos ocupadas, y lo que enseña se usa recién cuando el jefe de terreno lo aprueba.» | Si los lentes pasaron el ensayo, en vivo; si no, el clip de 15 s grabado el sábado |
| 1:35-2:00 | R | «Construido aquí: [lista corta]. Traíamos el módulo y el modelo, declarados. Dueño: el administrador de obra. Para un piloto nos falta una obra socia.» | Lámina impresa con las cinco preguntas en la mesa |

---

## Versión de 60 segundos (pasillo, mentor, jurado de pasada)

> «Somos Alertín. Le ponemos cerebro a la radio que la obra ya usa. Aprietas CONSULTA, preguntas por voz y te
> responde por el parlante de tu radio, sin transmitir a la cuadrilla. Lo largo, el plano o la foto, te llega al
> WhatsApp. Lo distinto: el permiso se toca. Con la tarjeta del capataz, la pregunta por costos dice "eso lo ve el
> administrador"; con la del administrador, el monto llega a su WhatsApp y nunca se dice en voz alta. Y la misma
> radio tiene cámara: aprietas CAPTURA, dices "esto es el piso 8, eje B, moldaje listo" y el avance queda en el
> modelo BIM con su foto, esperando que el jefe de terreno lo apruebe. Alertín propone; una persona decide. Hoy lo estamos probando con un modelo de referencia de este mismo
> edificio: pregúntele qué hay en el menos uno.»

Si preguntan «¿y por qué no el teléfono?»: «Con guantes, con ruido y en un subterráneo, la radio ya está en la mano.
El teléfono queda para lo largo.»

Si preguntan «¿qué es lo que no existe?»: «Que el permiso dependa de una tarjeta que se toca, y que lo que sabe el
maestro quede aprobado y citado con su nombre. Respuestas por voz ya hay; no decimos que seamos los primeros.»

---

## Preguntas difíciles del jurado (respuestas de 20 segundos)

| Pregunta | Respuesta |
|---|---|
| ¿Esto es un chatbot? | No responde solo preguntas: reporta avance con foto, deja la evidencia en el modelo y propone. Nada cambia hasta que una persona aprueba |
| ¿Y si alguien se roba la radio? | Sin turno abierto con tarjeta no dice nada privado, y el administrador la revoca desde el portal. La tarjeta prueba que la tienes, no quién eres: por eso los roles con costos piden además un código de turno |
| ¿Por qué no reconocimiento de voz o huella? | Son datos biométricos (Ley 21.719, art. 16 ter) y en una relación laboral el consentimiento se presume no libre si hay otra forma de identificar. Además, con 85 dB la voz falla |
| ¿Graban el canal? | No. El módulo solo capta mientras aprietas CONSULTA o REPORTE y nunca transmite al canal |
| ¿Funciona con cualquier radio? | Con las que usan conector Kenwood de dos pines; las demás, con cable adaptador. No decimos «cualquier walkie» |
| ¿Y sin señal en el subterráneo? | Tono de «en cola»: la pregunta se envía cuando vuelve la red, y la respuesta llega al WhatsApp |
| ¿Este es el modelo real del edificio? | Es un modelo de referencia que reconstruimos desde fuentes públicas: no es as-built ni lo revisó la Cámara. Sirve para mostrar que Alertín responde sobre el lugar donde estás |
| ¿Qué construyeron aquí? | [Lista del control de avance del sábado, con hora de commit] |
| ¿Cuánto cuesta? | No damos precio todavía. Lo que medimos en el piloto es tiempo de respuesta y consultas que ya no suben a la oficina técnica |
| ¿Qué pasa con los lentes en obra? | El clip no perfora ni modifica el lente certificado; antes de una obra real lo valida prevención. Solo capta cuando el maestro lo pide |

---

## Cifras y hechos que usa este pitch

| Dato | Dónde se dice | Fuente | Estado |
|---|---|---|---|
| Edificación en altura en Chile: 0,24 m² por persona-día; países de referencia: 0,37 | 0:35 | Comisión Nacional de Productividad, «Productividad en el sector de la construcción» (nov-2020), p. 62, fig. 1.4. En `conocimiento/conocimiento/fichas/industria-chile/productividad-construccion-chile.md` | Verificado en la fuente [V] |
| Piso -1: auditorio de 430 personas, cafetería y 6 salas de conferencia; 22 pisos, remate y 9 subterráneos | Gancho | Ficha técnica del modelo, fuente F8 (y F1, F5), en `cchc-bim-2026-12/research/01-ficha-tecnica.md` | Verificado [V]. Las láminas de arquitectura (F8) son de uso interno: se usa el dato, no la lámina |
| Procore AI Go con voz y lentes Meta en beta cerrada | Preguntas difíciles | `docs/investigacion/research/01`, fuente 12 | Verificado [V] |
| Ley 21.719 art. 16 ter (voz como dato biométrico), vigente desde el 15-oct-2027 por Ley 21.855 | Preguntas difíciles | `docs/investigacion/research/03` y `10` | Verificado [V]. No somos abogados |

**Fuera del pitch a propósito:** el «+8 % desde 2020» del IPLC (no es comparable), el costo del módulo (US$59 es
estimado de la presentación del 5-dic: se dice solo si las boletas de compra de esta semana lo confirman), cualquier
superficie o cifra del edificio que no esté arriba, y cualquier monto del presupuesto referencial en voz alta.
