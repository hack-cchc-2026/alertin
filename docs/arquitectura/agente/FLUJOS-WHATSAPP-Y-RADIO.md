# Alertín · Flujos de WhatsApp y radio (guiones exactos)

28-nov-2026 · Diseño asistido por IA · borrador para el hack, **sin revisión del equipo**. Datos ficticios
(obra «Edificio Las Acacias», jefe de terreno «Andrés Soto», lámina «E-08»). Fuente: `conocimiento/PLAN.md` §1-§3 y §7.

Cómo leer esto: `Alertín:` es el texto exacto que dice o escribe Alertín. `[botones]` son respuestas rápidas de WhatsApp
(máximo 3, texto ≤ 20 caracteres). `→` es lo que pasa en el sistema. Las variables van entre llaves: `{eje}`.

## 0. Reglas de voz para todos los flujos

| Regla | Por qué |
|---|---|
| Frases de ≤ 15 palabras en la radio; una idea por mensaje en WhatsApp | La transcripción de radio se equivoca mucho; el terreno lee en movimiento |
| **Confirmar antes de registrar**: Alertín repite lo que entendió y espera «correcto» / «sí» | Nada queda registrado como avance sin confirmación de una persona o dos fuentes que coincidan |
| Si no entiende o la confianza de transcripción es < 0,6: pide repetir, **nunca adivina** | Un dato inventado en una obra es peor que una pregunta |
| Radio = canal abierto: **sin montos, sin datos de personas**, sin nombres | Cualquiera con una radio FRS lo oye |
| Alertín **no identifica personas** en la radio («voz sin identificar») | Ley 21.719 y doctrina DT sobre vigilancia laboral |
| Tuteo, español de Chile neutro, sin jerga de IA, sin «certificado» ni «gemelo digital» | `PLAN.md` §1 «no se dice afuera» |
| Nunca transmite en el canal de la grúa (operador-señalero) | Seguridad; canal bloqueado en la estación |

## 1. Radio · consulta de detalle (momento radio de la demo)

```
Voz (canal 7):   «Alertín, detalle viga eje B piso 8.»
                 → transcripción, confianza 0,82 (≥ 0,6: sigue)
Alertín (radio):    «Entendí: detalle de la viga del eje B, piso 8. ¿Correcto?»
Voz:             «Correcto.»
Alertín (radio):    «Viga V-B8. Mando la lámina E-08 al grupo de WhatsApp de terreno.»
                 → Alertín deriva al subagente de fierro, que consulta en tiempo real (MCP, solo lectura)
                   la plataforma de planos/IFC de la obra: viga del eje B, piso 8 → lámina E-08
                 → envía PDF al grupo «Las Acacias · terreno»
Alertín (WhatsApp): [PDF E-08 · Vigas piso 8]
                 «Lámina pedida por radio: viga del eje B, piso 8.»
                 → bitácora: «Envió E-08 al grupo de terreno (pedida por radio, canal 7)» + audio + transcripción
```

Variantes:

| Caso | Alertín dice |
|---|---|
| Responde «no» o «incorrecto» | «Repite corto: qué elemento, qué eje y qué piso.» |
| No hay elemento con ese eje/piso en el modelo | «No encuentro viga en el eje {eje}, piso {piso}. ¿Otro eje?» |
| Confianza < 0,6 | «No te entendí. Repite corto: qué necesitas y en qué eje.» |
| Dos intentos fallidos | «No te entiendo por radio. Pídelo por WhatsApp, por favor.» → fila en bitácora «consulta no entendida» |
| Piden un dato sensible («¿cuánto se paga el EP?») | «Eso no lo digo por radio. Te lo mando por WhatsApp si estás en el grupo.» |
| Alertín en pausa | «Alertín en pausa. Solo observo.» |
| Sin internet en la estación | (silencio; la estación no transmite) → la web muestra «Sin conexión» |

## 2. Radio · reporte de avance

```
Voz:   «Alertín, avance eje D, moldaje listo.»
Alertín:  «Entendí: eje D, piso 8, moldaje listo. ¿Correcto?»       ← si no dijo piso: «¿En qué piso?»
Voz:   «Correcto.»
Alertín:  «Anotado. Lo confirmo con la cámara de la grúa a las {hora_proxima_foto}.»
       → queda como «reporte por radio» (1 fuente); se registra como avance solo si la grúa
         u otra fuente coincide, o si el jefe de terreno lo confirma en la web.
```

## 3. WhatsApp · foto de avance (tercer ojo)

```
Persona: [foto] «listo»
Alertín:    «Gracias. ¿Piso y eje?»                          [Piso 8] [Otro]
Persona: «8, C»
         → compara con la última foto de la grúa para el eje C
```

| Resultado de la comparación | Alertín escribe |
|---|---|
| Coincide (p. ej. fierro y fierro) | «Gracias. Eje C, piso 8: fierro. Coincide con la grúa. Lo registro.» → registro por elemento |
| No coincide | «La cámara de la grúa ve {estado_grua} en el eje C y tu foto muestra {estado_foto}. Lo dejo en duda hasta la foto de la grúa de las {hora}.» → elemento en «En duda», alerta de avance |
| La foto no muestra losa | «No veo la losa en la foto. ¿Me mandas otra más abierta?» |
| Foto con personas identificables | Se guarda con bordes difuminados; Alertín no comenta a las personas |
| Foto llegó como imagen comprimida (sin EXIF) | La registra igual, marcada «sin metadatos». Una vez por persona: «Para que la foto quede con su hora, mándamela como **documento** (clip → Documento).» |

## 4. WhatsApp · aprobación (estado de pago o compra)

Solo a quien tiene rol que aprueba (jefe de terreno o administrador/a de obra), en chat individual.

```
Alertín: [foto anotada]
      «Faltan sacos de cemento en B1: hay 4, deberían ser 5. Alcanza para 1 día.
       Dejé la compra en borrador. ¿La apruebas?»               [Sí] [Corregir] [Ver]
```

| Respuesta | Alertín |
|---|---|
| «sí» / [Sí] | «Aprobada a las {hora}. Quedó en la bitácora con la foto.» → estado «Aprobada»; Alertín **no** emite la orden |
| [Corregir] | «¿Qué corrijo? Escríbelo con tus palabras.» → la respuesta se aplica, Alertín recalcula y vuelve a preguntar |
| [Ver] | Link a la pantalla de aprobaciones |
| «no» | «Listo, no se compra. ¿Quieres decirme por qué?» → estado «Rechazada» |
| Sin respuesta en 2 h | Un solo recordatorio: «Sigue pendiente la compra de cemento. Si no contestas, no se compra nada.» Nunca más de uno. |
| Responde alguien sin rol que aprueba | «Gracias. Esto lo aprueba el jefe de terreno; ya le avisé.» |

Borrador de EP (mismo patrón):

```
Alertín: «El borrador del estado de pago N° 3 (16 al 30 nov) está listo con 14 fotos.
       Revísalo en la web antes de aprobar.»                     [Ver] [Corregir]
```

El EP **no** se aprueba solo con «sí» por WhatsApp en el hack: se manda a revisar a la web (montos + evidencia).

## 5. Alerta de zona (momento de riesgo, condicionado)

```
→ cámara grúa: zona bajo carga suspendida con algo dentro, 2 s estable
Alertín (WhatsApp a prevención): [imagen con bordes difuminados]
      «Zona bajo carga suspendida ocupada, eje D-E, piso 8. ¿Confirmas?»   [Confirmo] [Descartar]
Prevención: [Confirmo]
Alertín (radio, canal 7): «Atención: zona bajo carga ocupada, eje D.»
Alertín (llamada de voz al jefe de terreno): «Prevención confirmó zona bajo carga ocupada en el eje D, piso 8.»
```

Nunca: nombres, «el trabajador X», conteo de personas, sanciones. El texto describe **la zona**.

**Prioridades y topes (ficha `fatiga-alertas-diseno-alarmas`, diseño propio por validar):**

| Prioridad | Canal | Escalamiento |
|---|---|---|
| Crítica | Radio + WhatsApp | Sin respuesta en 2 min → llamada; en 5 min → siguiente de la cadena |
| Urgente | WhatsApp con botones | Si no hay respuesta, pasa al resumen y queda abierta |
| Informativa | Resumen de las 07:30 | — |

Tope por turno: prevencionista 6 · jefe de terreno 5 · bodeguero 4 · capataz 3 · administrador 2 · gerente 0. Lo que exceda va al resumen. Solo reglas geométricas medibles.

## 6. Pausa

| Canal | Texto |
|---|---|
| Radio | «Alertín en pausa. Solo observo.» (solo si alguien le habla) |
| WhatsApp grupo | «Estoy en pausa: solo observo. Me reanuda el jefe de terreno.» |
| Al reanudar | «Volví. Retomo desde las {hora}.» |

## 7. No entendió (WhatsApp)

```
Persona: «alertin el d 8 q onda»
Alertín:    «No te entendí. Escríbeme corto: qué necesitas y en qué piso y eje.»   [Avance] [Plano] [Bodega]
```

Dos «no entendí» seguidos → «¿Te llamo o le aviso al jefe de terreno?» [Llámame] [No, gracias]
