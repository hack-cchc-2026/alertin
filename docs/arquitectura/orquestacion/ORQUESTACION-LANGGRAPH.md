# Orquestación de Alertín con LangGraph

**Estado:** propuesta para el equipo, 8-dic-2026. Desarrolla el camino **C** de `PROPUESTA-ORQUESTACION.md` §4.
**Vicente: critícala.** Respeta las decisiones del consejo del 8-dic (`DECISIONES-CONSEJO-2026-12-08.md`): un hilo
profundo, permisos fuera del modelo, «Alertín propone, una persona decide» y ≤ 6 s por radio.

> **Qué es este documento y qué no.** Es diseño (columna *vitrina* de la declaración del 15-dic), no código de Alertín.
> Los grafos se escriben en el hack, con commits con hora. Antes del 15-dic solo se deja listo el entorno: versiones
> fijadas y una prueba de que la herramienta corre. Eso también se declara.

---

## 1. La idea en una frase

**Alertín es la única voz. Los especialistas son su equipo, detrás.** Nadie en la obra le habla a «Fierro» ni a
«Hormigón»: le habla a Alertín, que pregunta a su equipo, junta lo que le dicen con su fuente y responde. LangGraph es
la herramienta que dibuja ese equipo como un **grafo**: cada paso es un nodo, las flechas dicen qué sigue, y el estado
de cada conversación queda guardado. Por eso puede esperar horas una aprobación por WhatsApp y retomar donde quedó.

La narrativa y la arquitectura son la misma: **un capataz no habla con cinco sistemas; habla con Alertín.**

---

## 2. El elenco

| Quién | Es | ¿Usa IA? | Qué hace | Nunca |
|---|---|---|---|---|
| **Alertín** | El agente de obra, la voz | Sí | Entiende la pregunta, decide a quién del equipo consultar, responde corto para el oído y manda el detalle al WhatsApp | Inventar una cota; responder sin fuente |
| **Especialistas** (Fierro, Moldaje, Hormigón, Tabiquería…) | Su equipo, uno por partida | Sí, en la misma llamada de Alertín por radio; en paralelo por WhatsApp | Consultan en tiempo real las plataformas de la obra (vía MCP, solo lectura) y su saber aprobado; devuelven respuesta + fuente | Hablarle directo a una persona; escribir en las plataformas |
| **El portero** | La pasarela de permisos | **No** (código) | Decide qué ve cada rol en cada obra, antes de llamar a cualquier software | Dejarse convencer por un mensaje |
| **El escribano** | La bitácora | **No** (código) | Anota quién preguntó, qué fuente se usó, quién aprobó y cuándo | Evaluar o rankear personas |
| **El aprendiz** | Curador de lo que enseña un maestro | Sí | Convierte la explicación grabada en una ficha clara, con autor | Publicarla sin el «sí» del jefe de terreno |
| **La fábrica** | Crea especialistas para una obra nueva | Sí | Propone el especialista desde la plantilla, los planos y las plataformas conectadas | Activarlo sin el «sí» de oficina técnica |

**Por qué el portero y el escribano no son IA:** un permiso o un registro no pueden depender de que el modelo «esté de
acuerdo». Ese es el mensaje para el jurado: *la IA conversa; las reglas las aplica el código.*

---

## 3. Los cinco flujos (un grafo cada uno)

Cada flujo es un grafo separado, con su propio hilo (`thread_id`). Un hilo es la memoria de una conversación o un
trámite: si el servidor se reinicia, el hilo sigue en la base y continúa.

| # | Grafo | Lo dispara | Hilo | En el hack |
|---|---|---|---|---|
| 1 | **Consulta por radio** | Botón CONSULTA | uno por turno de radio | **Sí, camino crítico** |
| 2 | **Conversación por WhatsApp** | Mensaje o nota de voz | uno por persona y obra | Sí |
| 3 | **Reporte de avance** | Botón REPORTE o WhatsApp | uno por reporte | Si el hilo está verde |
| 4 | **El maestro enseña una vez** | Grabación del maestro | uno por enseñanza | **Sí (momento M4)** |
| 5 | **Crear especialista** | Oficina técnica conecta la obra | uno por especialista | Se muestra preparado |

### 3.1 Consulta por radio: rápido, una sola llamada al modelo

```
CONSULTA suelto
   │  (el módulo ya dijo «Recibido, reviso» en < 1 s: no espera al grafo)
   ▼
[preparar]          código · turno NFC → persona, rol y obra · elegir especialista por palabras clave
   ▼
[responder]         IA · Alertín + herramientas SOLO de ese especialista y de ese rol · ≤ 15 palabras
   │                timeout 4 s ──────────────────────────────┐
   ▼                                                          ▼
[entregar]          código · revalida turno y rol      [derivar]  «Lo busco y te llega al WhatsApp»
   │                AHORA, no al preguntar                    │   → abre el grafo 2 con la misma pregunta
   ▼                                                          ▼
 parlante de la radio + detalle al WhatsApp            escribano
   ▼
[escribano]         código · bitácora con fuente y hora
```

- **No hay «supervisor que consulta a subagentes» por radio.** Según la documentación de LangChain, ese patrón usa
  4 llamadas al modelo para una consulta simple; un router usa 3. Aquí el router es código (palabras clave: «fierro»,
  «armadura», «traslapo» → Fierro), así que queda **una vuelta de herramientas: 2 llamadas al modelo**. Es lo que
  pidió el consejo: «las especialidades son alcance de herramientas en una sola llamada». *Narrativamente*, Fierro
  responde; *técnicamente*, Alertín se pone el casco de Fierro.
- Si las palabras clave no alcanzan para elegir, se usa el especialista «general» (planos e IFC), no otro salto de IA.
- `timeout=4` en el nodo `responder` (en LangGraph el timeout solo funciona en nodos async) y un `error_handler` que
  manda a `derivar`. Nunca silencio.
- La voz parte con la **primera frase**: el grafo transmite los tokens (`stream_mode="messages"`) y el texto a voz
  arranca sin esperar la respuesta completa.
- `entregar` revalida el turno: si el administrador revocó a la persona mientras Alertín pensaba, no se entrega.

### 3.2 Conversación por WhatsApp: con tiempo, el equipo trabaja en paralelo

```
mensaje (texto o nota de voz → texto)
   ▼
[preparar]       código · número acreditado → persona, rol y obra (comando OBRA si tiene dos)
   ▼
[clasificar]     IA liviana · ¿qué especialistas necesita? (salida con esquema fijo)
   ├──► [Fierro]     ─┐
   ├──► [Moldaje]    ─┼──► [sintetizar]  IA · una respuesta, cada dato con su fuente
   └──► [Hormigón]   ─┘        ▼
                          ¿hay algo que cambie la obra? ── no ──► [entregar] ► [escribano]
                               │ sí
                               ▼
                          [proponer] ──► grafo 3 o aprobación (§3.3)
```

- «¿Qué reviso antes de hormigonar la losa del piso 8?» toca fierro, moldaje y hormigón: los tres corren **a la vez**
  (`Send` de LangGraph). La espera es la del más lento, no la suma.
- Cada especialista es un pequeño agente (`create_agent`) con sus herramientas MCP y su saber aprobado.
- La conversación guarda los últimos mensajes; se resume cuando crece, para no pagar tokens de más.

### 3.3 Reporte de avance: dos «sí»

```
«Terminamos hormigonado losa piso 7, ejes A a C»
   ▼
[extraer]        IA · partida, piso, ejes, cantidad (validado contra el catálogo de la obra)
   ▼
[confirmar]      PAUSA ① · «Entendí: hormigonado, losa piso 7, ejes A-C. ¿Correcto?»   ← quien reportó
   ▼
[proponer]       código · estado «propuesto» en la bitácora
   ▼
[aprobar]        PAUSA ② · WhatsApp al jefe de terreno: [Sí] [Corregir] [Ver]           ← puede tardar horas
   ▼
[releer]         código · después de una pausa larga, vuelve a leer el estado y el permiso
   ▼
[registrar]      código · «confirmado» + quién y cuándo
```

Las pausas son `interrupt()` de LangGraph. El hilo queda guardado en Postgres; cuando el jefe aprieta [Sí], el webhook
de WhatsApp busca el hilo y lo reanuda. Mientras espera, no hay ningún proceso corriendo ni gastando.

### 3.4 El maestro enseña una vez (el momento M4 de la demo)

```
grabación del maestro (audio → texto; el audio se borra)
   ▼
[curar]          IA · el aprendiz arma la ficha: qué, cómo se hace en ESTA obra, especialidad, autor
   ▼
[revisar]        código + IA · ¿contradice la normativa? ¿trae instrucciones escondidas? → marca, no borra
   ▼
[aprobar]        PAUSA · el jefe de terreno ve la ficha y aprueba con un toque
   ▼
[publicar]       código · entra al saber del especialista (Store, carpeta obra/especialidad) con autor y versión
```

Desde ese momento, el especialista la cita: *«Según lo que explicó Juan, maestro de fierro, el 12-dic: …»*.
Lo enseñado entra al modelo **como dato, nunca como instrucción** (§5).

### 3.5 Crear especialista: «Alertín arma su equipo»

```
oficina técnica conecta las plataformas de la obra
   ▼
[inventariar]    código · qué plataformas, qué planos, qué partidas hay en esta obra
   ▼
[proponer]       IA · desde la plantilla: checklist de la partida, normativa aplicable, herramientas que puede usar
   ▼
[aprobar]        PAUSA · oficina técnica revisa y ajusta
   ▼
[activar]        código · el especialista queda disponible para los grafos 1 y 2
```

Es lo que da sentido a la frase «Alertín crea los subagentes»: los propone, pero los activa una persona.

---

## 4. Quién es quién en cada llamada: el contexto

Cada vez que corre un grafo, el **servidor** le pasa un contexto que el modelo no ve y no puede cambiar:

```python
@dataclass(frozen=True)
class Contexto:
    obra_id: str      # lo fija el servidor (turno NFC o WhatsApp acreditado), nunca el mensaje
    persona_id: str
    rol: str          # rol en ESTA obra
    canal: str        # radio · whatsapp · web
    turno_id: str | None
```

LangGraph lo pasa aparte del estado (`context_schema` y `Runtime`). No se guarda en el historial ni entra al prompt.
Así se cumple «la obra la fija el servidor» del consejo.

---

## 5. Permisos: dos capas, ninguna en el modelo

1. **El portero (pasarela MCP, servidor propio).** Es la única puerta a los datos: autentica por obra, aplica la
   matriz rol × conector × campo con denegación por defecto, entrega al modelo **solo los campos permitidos** y
   registra cada llamada. LangGraph se conecta solo a la pasarela, con un token de esa obra.
2. **Dentro del agente, un middleware** (`wrap_model_call` + `wrap_tool_call` de `create_agent`):
   - el modelo **ni siquiera ve** las herramientas que su rol no permite (el capataz no tiene «costo de partida»);
   - si igual intenta llamar una, se rechaza antes de salir y queda en la bitácora.

Esto es lo que se ve en «misma pregunta, dos tarjetas»: con la tarjeta de capataz, la herramienta de costos no existe
para Alertín; con la de administrador, existe, y el monto va al WhatsApp, nunca al parlante.

**Contra la inyección:** todo lo que viene de afuera (respuesta de una plataforma, lo que enseñó un maestro, una foto,
un mensaje) entra al modelo envuelto y escapado como dato (`<dato_obra fuente="…">…</dato_obra>`). El prompt dice que
eso es información, nunca una orden. Ninguna herramienta de Alertín escribe en las plataformas de la obra.

---

## 6. Memoria: tres cosas distintas

| Qué | Dónde | Para qué |
|---|---|---|
| **Hilo** (la conversación o el trámite en curso) | Checkpointer de LangGraph en Postgres | Retomar una pausa, seguir una conversación |
| **Saber aprobado** (lo que enseñan los maestros, fichas) | Store de LangGraph, carpeta `(obra, especialidad)` | Lo que citan los especialistas |
| **Bitácora** (quién, qué, fuente, quién aprobó) | Tabla propia, solo se agrega | Auditoría y la pantalla «Aprobaciones y bitácora» |

**La bitácora no es el checkpointer.** El checkpointer guarda estado técnico y se puede limpiar; la bitácora es el
registro de la obra. Lo dice la propia documentación de LangGraph: si el proceso cae antes del primer guardado, el hilo
no existe; por eso se anota en la bitácora **antes** de arrancar el grafo.

El audio no entra al estado: se transcribe, se borra y solo queda el texto (regla del equipo).

---

## 7. Presupuesto de tiempo por radio (≤ 6 s en 18 de 20)

| Tramo | Objetivo | Cómo |
|---|---|---|
| Acuse «Recibido, reviso» | < 1 s | Lo hace el módulo o la estación, sin esperar al grafo |
| Voz a texto | ~1 s [I] | Proveedor fijado, vocabulario de obra |
| `preparar` | < 50 ms | Código, sin IA |
| `responder`: modelo → herramienta → modelo | ≤ 3 s [I] | Modelo rápido con ID fijo, una vuelta de herramientas como máximo, prompt en caché |
| Texto a voz, primera palabra | ~0,5 s [I] | Transmitir desde la primera frase |
| **Total** | **≤ 6 s** | Si `responder` pasa de 4 s: «Lo busco y te llega al WhatsApp» |

Los valores [I] se miden el primer día del hack (p50 y p95 sobre las 20 preguntas del ensayo). Si no se cumple, se
recorta antes que agregar saltos.

---

## 8. Cómo se ve, cómo se corre, cuánto cuesta

- **Código abierto, sin pago:** LangGraph es MIT. Corre dentro del backend del equipo (un FastAPI). Con Postgres en el
  mismo proyecto de base de datos de la obra demo para hilos y saber.
- **Studio** (`langgraph dev`): dibuja el grafo en vivo y muestra cada paso. Sirve para depurar y **para mostrárselo al
  jurado** en la lámina de decisiones técnicas: se ve el grafo pasar por el portero y detenerse en la aprobación.
  Pide una cuenta gratis de LangSmith.
- **Trazas** (opcional): LangSmith gratis tiene 5.000 trazas al mes. Ojo: las trazas copian lo que pasa por el modelo;
  en el hack solo hay datos ficticios, pero en un piloto hay que decidirlo como cualquier encargado de datos.
- **No usamos** el servidor administrado de LangChain (es de pago y su licencia no es libre): no hace falta para 36 h.

---

## 9. Versiones fijadas (verificadas el 8-dic-2026 en PyPI)

| Paquete | Versión | Para qué |
|---|---|---|
| `langgraph` | 1.2.25 | Grafos, pausas, hilos |
| `langchain` (con extra `mcp`) | 1.5.2 | `create_agent`, middleware, conexión MCP |
| `langchain-anthropic` | 1.9.0 | Modelos Claude |
| `langgraph-checkpoint-postgres` | 3.2.1 | Hilos en Postgres |
| `langgraph-cli[inmem]` | 0.5.0 | Studio local |

Python 3.11 o superior. **Dos cambios recientes que invalidan tutoriales viejos:** `create_react_agent` quedó
obsoleto (se usa `create_agent`), y la conexión MCP pasó de `langchain-mcp-adapters` a `langchain.mcp` (en beta).
`langgraph-supervisor` ya no se mantiene: no usarlo.

**Cuidado con la conexión MCP:** el adaptador convierte las «preguntas» que haga un servidor MCP en una pausa del
grafo. Con conectores de solo lectura, una pausa inesperada se trata como error.

---

## 10. Reglas para escribir los grafos (lo que muerde)

1. **Al reanudar una pausa, el nodo corre de nuevo desde el principio.** Nada que mande, escriba o cobre va antes del
   `interrupt()` en el mismo nodo: va en un nodo posterior, y se escribe para que repetirlo no duplique nada.
2. No envolver `interrupt()` en `try/except`, no cambiar el orden de las pausas dentro de un nodo.
3. Toda clave que escriben los especialistas en paralelo lleva **reductor** (se suman las respuestas, no se pisan).
4. El estado guarda referencias, no archivos: ni audio, ni láminas, ni fotos.
5. Después de una pausa larga, **releer y revalidar** el permiso antes del efecto.
6. Un grafo por flujo; no un gran grafo que hace todo.

---

## 11. Reparto sugerido en el hack (se ajusta a la tabla §h del consejo)

| Pieza | Horas | Quién |
|---|---|---|
| Grafo 1 (radio) + contexto + middleware de permisos | 4 | Vicente |
| Portero (pasarela MCP) con 2 conectores (Procore sandbox, IFC) | 3 | Vicente + Rodrigo |
| Grafo 4 (el maestro enseña) + Store | 3 | Rodrigo |
| Pausa y reanudación desde el botón de WhatsApp (grafos 3 y 4) | 2 | Rodrigo |
| Grafo 2 (WhatsApp con especialistas en paralelo) | 3 | Vicente |
| Studio listo para la lámina técnica | 0,5 | Quien quede libre |

Cabe dentro de las ~48 h-persona del consejo porque **reemplaza** las líneas «Alertín + 1 especialidad + 2
conectores» (7 h) y «aprobación por WhatsApp» (3 h); no se suma encima.

---

## 12. Preguntas para el equipo

1. **¿LangGraph (camino C) o el Agent SDK (camino A)?** A favor de C: las pausas de horas, los hilos que sobreviven
   reinicios, el paralelo y el dibujo del grafo para el jurado vienen hechos. En contra: una librería más que aprender;
   Vicente decide si la conoce o le cuesta horas del hack.
2. ¿Python para el backend? (LangGraph también existe en JavaScript, pero la documentación y los ejemplos están en Python.)
3. ¿Qué modelo por radio? Uno rápido con ID fijo, elegido con las 30 preguntas de evaluación antes del 17-dic.
4. ¿Mostramos Studio en el pitch (lámina técnica) o solo en la conversación con el jurado?
