# Plan · Cerebro de Alertín v2 (voz chilena, jerga de obra, conocimiento ordenado y módulo «Alertín»)

Propuesta del 19-dic-2026, 18:30. Repo se entrega el domingo 20 a las 9:00. Este plan separa lo que entra **esta noche**
(sin riesgo para la demo) de lo que queda **para después del Hack**.

## 0 · Lo que hay hoy (medido, no supuesto)

| Pieza | Estado | Problema |
|---|---|---|
| Voz del teléfono | Agente de ElevenLabs «Alertín · Obra Sede CChC», modelo Haiku 5.5, voz **David** (neutra, no chilena), prompt de 5.762 caracteres, 5 pruebas | No suena chileno. **Su prompt vive solo en ElevenLabs**: lo que sabe por teléfono no es lo mismo que sabe por WhatsApp |
| Privacidad de la voz | `zero_retention_mode: false` | ElevenLabs **guarda el audio** de las llamadas. Choca con «se guarda texto, no audio» |
| Jerga chilena | Solo 3 palabras de droga en `clasificar.mjs` (pito, porro, cuete) | «Vamos a quemar una cosita», «andar volado», «jalar», «el viejo», «al tiro», «trompo», «pañol»… no se entienden. El glosario no tiene ni un chilenismo |
| Conocimiento (RAG del bot) | `software/agente/conocimiento/indice.json`: 546 trozos de 44 `.md` del repo, BM25 | Mezcla documentos de diseño del equipo con datos de la obra. Sin marca de vigencia ni de «quién lo dijo» |
| RAG de programación | `docs/contexto/rag/ctx.py` | Es para los agentes que **programan**, no para el bot. Se confunde con el anterior |
| Evals | 290 casos en `conocimiento/evals/` (investigación, por rol, inyección) | Ninguno de jerga chilena ni de las 5 escenas de la demo con respuesta esperada |
| Plataforma | Páginas organigrama, asistencia, comunicaciones, propuestas, bitácora, **conectores-obra**, + consola aparte de 107 conectores | No hay un lugar que diga qué **sabe**, qué **recuerda** y qué **puede hacer** Alertín |

## 1 · Voz chilena

**Casting hecho** (misma frase, modelo Flash v2.5 que usa el teléfono): `~/Downloads/alertin-casting-voz/index.html`.

| # | Voz | Perfil |
|---|---|---|
| 0 | David (actual) | Neutra, no chilena |
| 1 | Carlos · español chileno conversacional | Joven, cercano |
| 2 | Ignacio · cálido y versátil | Joven, cálido |
| 3 | Carlos de Chile | Adulto, amable |
| 4 | Alejandro · conversaciones | Joven, casual |

**Decidido (Rodrigo, 19-dic): 3 · Carlos de Chile** (`zwsW3KvGYEC2nBc7rlnA`). Ya está en el agente del teléfono (rama probada 5/5 y fusionada a main) con retención cero y sin grabar audio. Falta la misma voz en `ELEVENLABS_VOICE_ID` (módulo) en Vercel.

Qué se hace con la elegida:
1. En una **rama** del agente de ElevenLabs (no en main): cambiar la voz, correr las 5 pruebas, llamar una vez de prueba, publicar.
2. Misma voz en `ELEVENLABS_VOICE_ID` (lo que habla el módulo) para que la voz sea una sola.
3. **Diccionario de pronunciación**: Alertín, S-1 («ese menos uno»), C12, ITO, rev. C, DS 44.
4. Activar `zero_retention_mode` (solo texto, nada de audio guardado en ElevenLabs).
5. Primer mensaje en chileno sobrio: «Hola, habla Alertín, de la obra. ¿Qué necesitas?».

Cambiar la voz o la retención **toca el agente en producción**: se hace con OK explícito.

## 2 · Que entienda a la obra chilena

### Un solo archivo de jerga: `software/agente/conocimiento/jerga/jerga-obra.json`

Cada entrada:

```json
{ "frase": "quemar una cosita", "variantes": ["quemar uno", "quemarse una", "fumarse uno"],
  "significa": "fumar marihuana", "tipo": "seguridad", "senal": "consumo",
  "gravedad": "alta", "no_confundir": ["quemar la soldadura", "se quemó el motor", "quemar etapas"],
  "fuente": "equipo, 19-dic", "revisado_por": "prevencionista (pendiente)" }
```

Tres tipos, con ejemplos para arrancar (~80 entradas esta noche, revisadas por alguien que haya estado en obra):

| Tipo | Ejemplos | Qué hace Alertín |
|---|---|---|
| **Seguridad** (C0) | quemar una cosita, un pito / caño / huiro, andar volado, jalar, la falopa, andar curado / con la caña, se cortó la eslinga, sin la piola, le pegó la corriente, quedó apretado | Alerta inmediata por reglas, sin esperar al modelo |
| **Obra** | el trompo (camión mixer), la betonera, el pañol, la huincha, el chuzo, el buggy, enfierradura, moldaje, radier, volcanita, la pluma, el rigger, el señalero, el tecle, la colación, el jornal | Traduce al término técnico antes de buscar planos o documentos |
| **Coloquial** | al tiro, cachai, la pega, el viejo (el jefe), sacar la vuelta, echar la talla, pucha, fome, harto | Entiende el tono; no responde en jerga, responde claro |

Dónde se usa (un archivo, tres usos):
1. **Clasificador** (`clasificar.mjs`) carga las entradas de seguridad → alerta en milisegundos, con la lista `no_confundir` para no disparar en «quemar la soldadura».
2. **Transcripción**: las palabras clave van como términos prioritarios a Scribe, para que «pito» no salga como «pido».
3. **Contexto del modelo**: solo las entradas que aparecen en el mensaje entran en una cajita `<jerga>`; nunca el diccionario entero.

### Cuidado con la droga (Ley 21.719 y sentido común)

- Alertín dice **«posible consumo»**, nunca «X está drogado». Sin nombres, sin audio, solo el tramo de texto.
- Avisa a **prevención** (no al grupo, no al mandante) y una persona verifica en terreno.
- Se registra la frase gatillo para revisar falsos positivos cada semana.

## 3 · Dónde vive todo el conocimiento (orden para la demo)

Una carpeta, cinco cajones. Lo que no está aquí, el bot no lo sabe.

```
software/agente/conocimiento/
├── obra/          ← la obra demo: fichas (lámina, revisión, eje, especificación, incidente), una por archivo, con fecha y fuente
├── jerga/         ← jerga-obra.json (chilenismos, obra, seguridad)
├── reglas/        ← cómo responde: prompts de WhatsApp, radio y TELÉFONO (el de ElevenLabs se genera desde aquí)
├── sobre-alertin/ ← qué es, cómo funciona, privacidad (para «¿cómo funcionas?»)
├── evals/         ← preguntas con respuesta esperada y fuente
└── indice.json    ← lo compila `npm run conocimiento`; se revisa en cada PR
```

- **Lo que NO entra al conocimiento**: costos, asistencia, teléfonos, nombres reales. Eso lo trae un **conector** en el momento y pasa por la pasarela.
- **Lo vivo** (memoria de conversación y pizarra de lo aprendido) sigue en el almacén privado, no en el repo.
- `docs/contexto/rag/` se renombra en el README como «buscador para programar» para que nadie lo confunda con el del bot.
- El prompt del teléfono se **sincroniza** desde `reglas/telefono.md` con un script (`npm run voz:sync`): una sola fuente para WhatsApp, radio y teléfono.

## 4 · Cómo un dato de obra se vuelve contexto

```
fuente (plataforma de planos, Drive, BIM, asistencia, pizarra)
  → conector de solo lectura
  → PASARELA: ¿este cargo puede ver este tipo de dato?  (si no: no entra, ni para «no decirlo»)
  → ficha normalizada { dato, fuente, revisión, fecha, confianza }
  → cajita etiquetada en el contexto (<dato fuente="E-08 rev. C">…)
  → el modelo responde citando la fuente
  → limpieza de salida (sin montos si no corresponde, sin enlaces ajenos, ≤ 15 palabras por voz)
```

### Cómo sabe qué es correcto y qué no: la escalera de confianza

| Nivel | Fuente | Cómo lo dice |
|---|---|---|
| 1 | Sistema de la obra (plataforma de planos, lámina **vigente**) | «Según la E-08 rev. C…» |
| 2 | Documento con fecha (acta, especificación) | «El acta del 12-dic dice…» |
| 3 | Pizarra **confirmada** por un cargo | «Confirmado por el jefe de terreno…» |
| 4 | Pizarra **sin confirmar** | «Lo reportó el capataz, sin confirmar» |
| 5 | Conocimiento general del modelo | **Nunca para datos de la obra** → «No lo sé, te lo averiguo» |

Reglas de desempate: gana el nivel más alto; en el mismo nivel gana lo más nuevo (revisión C sobre B); si dos fuentes del
mismo nivel chocan, **dice las dos y avisa** («la E-08 y el acta no coinciden; le aviso a oficina técnica»).

### Cómo lo medimos

- **Evals de demo**: 5 escenas × 6 variantes (incluidas en chileno) con respuesta esperada y fuente. Corren en `npm test`.
- **Evals de jerga**: 60 frases (30 que deben alertar, 30 que **no**: «quemar la soldadura», «el viejo pascuero»).
- Meta para la demo: 100 % en las escenas, 0 falsos negativos de seguridad, ≤ 1 falso positivo de cada 30.

## 5 · ¿Módulo «Alertín» en la plataforma? Sí, reemplazando la página de conectores

No una página más: **la página del agente**, con cinco pestañas que responden cinco preguntas de un administrador de obra.

| Pestaña | Pregunta que responde | Qué muestra |
|---|---|---|
| **Qué sabe** | ¿De dónde saca lo que dice? | Los cajones del conocimiento, cuántas fichas, fecha de la última compilación, buscador de prueba («pregúntale algo y mira qué fuentes usa») |
| **Qué recuerda** | ¿Qué aprendió y quién lo confirmó? | La pizarra: confirmadas / sin confirmar, con cargo y fecha; botón confirmar y olvidar (según cargo) |
| **A qué se conecta** | ¿Qué sistemas lee y con qué permiso? | Los conectores de la obra en una tabla: sistema · qué lee · qué cargos · estado (semáforo) · último uso. La consola de 107 queda como «agregar conector» |
| **Qué puede hacer** | ¿Qué acciones toma solo y cuáles propone? | Herramientas: solo lectura / propone (correo, anotación) / alerta (llamada). Nada escribe en la obra |
| **Cómo habla** | ¿Cómo suena y qué entiende? | Voz elegida con muestra, jerga activa (con buscador), canales (WhatsApp, teléfono, módulo) |

Arriba, siempre: el semáforo de `/monitor` (¿está funcionando ahora?).

## 6 · Orden de trabajo

### Esta noche (antes de las 9:00 del domingo)

| # | Tarea | Riesgo para la demo | Necesita |
|---|---|---|---|
| 1 | Elegir voz y cambiarla en una rama del agente de ElevenLabs → probar → publicar | Bajo (se revierte en 1 clic) | **OK de Rodrigo + voz elegida** |
| 2 | Activar retención cero en ElevenLabs | Ninguno | **OK de Rodrigo** |
| 3 | `jerga-obra.json` (~80 entradas) + clasificador + 60 evals | Bajo (con pruebas) | Revisión de alguien con obra |
| 4 | Evals de las 5 escenas en `npm test` | Ninguno | — |
| 5 | Mover el conocimiento a los cajones y recompilar el índice | Medio (cambia lo que responde) | Ir después de 3 y 4, con las pruebas en verde |

### Después del Hack

6. Módulo «Alertín» en la plataforma (5 pestañas).
7. `npm run voz:sync`: prompt del teléfono generado desde el repo.
8. Escalera de confianza en código (fichas con nivel, desempate y aviso de choque).
9. Revisión semanal de falsos positivos de seguridad con prevención.

## 7 · Decisiones de Rodrigo

1. ¿Qué voz? (escuchar el casting).
2. ¿OK para cambiar la voz y activar retención cero en el agente de ElevenLabs en producción esta noche?
3. ¿Quién revisa la jerga? (idealmente el prevencionista o alguien con años en obra).
4. ¿El módulo «Alertín» reemplaza la página de conectores de la plataforma? (propuesta: sí).
