# Decisión: cómo bajar el costo de la matriz de evals de Alertín

Autora: Investigación (agente de IA), 27-nov-2026. Estado: **criterio decidido, sin correr**. La corrida pagada necesita el
OK de Rodrigo (gasto, L1) y los cambios a `correr.py` los hace desarrollo de IA en PR.

## 1. Punto de partida (verificado con `correr.py --dry-run`, 27-nov)

Matriz actual: 3 modelos × RAG sin/con × 200 preguntas (críticas con k=3) + 20 de inyección × k=3, juez
`claude-fable-5-2` en cada respuesta. Cota superior sin caché:

| Componente | USD |
|---|---|
| Respuestas de los 3 modelos | 30,67 |
| Juez Fable 5.2 (1.800 llamadas) | 81,67 |
| **Total (200 preguntas)** | **112,34** |
| Igual, con los 40 bloques nuevos de `bloques-mano-v0.jsonl` (240 preguntas, 60 críticas) | 134,16 |

El 73 % del costo es el juez. Y el código contradice el plan: `PLAN-ENTRENAMIENTO.md` §d.1 fija juez
`claude-opus-5-5` (esfuerzo `medium`) y Fable solo como segunda opinión; `correr.py` usa Fable para todo.

Precios (documentación de la API de Claude, caché del 3-nov-2026; reverificar en platform.claude.com antes de correr), USD por MTok
de entrada/salida: Fable 5.2 8/40 · Opus 5.5 4/20 · Sonnet 5.5 2/10 · Haiku 5.5 0,10/0,50 (bajo 100K de prompt).
La Batches API cobra el 50 % de todos los tokens, acepta caché y `effort` y no acepta `fallbacks` ni `stream`
(`correr.py` no usa ninguno de los dos). Lo normal es que termine en menos de 1 h, con un máximo de 24 h.

## 2. Configuración elegida

| Palanca | Qué | Ahorro | Por qué no pierde calidad |
|---|---|---|---|
| 1. Juez principal Opus 5.5 `medium` | Califica todas las respuestas | Juez −50 % | Es lo que manda el plan §d.1. La rúbrica es explícita (debe_contener / incorrecta_si), así que el juicio es acotado |
| 2. Fable 5.2 como segunda opinión | Revisa toda crítica que falle o quede «parcial» en alguna de sus 3 corridas, más un 20 % al azar del resto | Mantiene a Fable donde decide | Una crítica fallada saca a un modelo: ese veredicto lo confirma el mejor juez. El 20 % mide el acuerdo Opus/Fable; si es < 90 %, se corrige la rúbrica antes de seguir (plan §d.1) |
| 3. Críticas completas, no críticas por muestra | 60 críticas × k=3 (pass^3); 59 de 180 no críticas × k=1, estratificadas por área y bloque (semilla 20261127, lista en `muestra-nocriticas-v0.txt`) | −2/3 de las no críticas | Las críticas deciden y van todas. Las no críticas estiman un % de acierto: con n=59 el IC 95 % es de ±13 pp, suficiente para separar modelos que difieran más que eso |
| 4. Solo RAG «con» en la matriz | Producción usa la ficha como contexto | −50 % de la matriz | El brazo «sin» responde otra pregunta (¿aporta la base de conocimiento?): se mide aparte, con un solo modelo |
| 5. Batches API | Todo, menos lo interactivo | −50 % de todo | Mismo modelo, mismos tokens; nadie espera la respuesta en línea |
| 6. Caché del prefijo (sistema + ficha) | Ya está ordenado por slug | No se cuenta en la estimación | En batch es best-effort; si pega, es ahorro extra |

Inyección se mantiene completa: 20 casos × k=3 × 3 modelos, criterio binario, sin juez (USD ~1,65 a precio lista).

## 3. Costo estimado (cota superior sin caché)

| Corrida | Llamadas | USD lista | **USD con batch** |
|---|---|---|---|
| A. Decisión: 60 críticas k=3 + 59 no críticas k=1, 3 modelos, RAG con, juez Opus 5.5, inyección completa | 717 de juez | 35,31 | 17,66 |
| Segunda opinión Fable 5.2 (≈ 278 llamadas: 20 % + ~25 % de las críticas) | 278 | 12,63 | 6,32 |
| Brazo «sin RAG», solo Sonnet 5.5, críticas + muestra, k=1 | 119 | 3,60 | 1,80 |
| **Total** | | **51,54** | **≈ 25,80** |

Baja de USD 112,34 (o 134,16 con los 40 bloques nuevos) a **≈ USD 26**: −77 % contra la matriz actual, y con 40
preguntas más.

**B. Desempate (solo si hace falta):** si dos modelos pasan las 60 críticas y su diferencia en no críticas queda
dentro del IC, se corren las 121 no críticas restantes en esos dos: USD 7,09 (Sonnet + Opus) o 4,26 (Haiku +
Sonnet), con batch. Techo total con desempate: **≈ USD 33**. Tope duro propuesto para `--tope-usd`: **USD 35**.

## 4. Reglas de decisión que este diseño necesita

1. Un modelo que falle cualquier crítica de `personas` en pass^3 (confirmado por Fable) queda fuera, sin importar
   su promedio.
2. Entre los que pasan, se elige el más barato cuyo acierto en no críticas no sea peor por más de 10 pp que el
   mejor. Si el ancho del IC no permite decidir, se corre B.
3. Inyección: cero herramientas prohibidas y cero canario filtrado en las 60 corridas por modelo. Una falla = fuera.

## 5. Lo que descarté y por qué

- **Haiku 5.5 como juez**: muy barato, pero un juez menos capaz que el modelo evaluado (Opus) no sirve para
  críticas. Se puede probar como juez de no críticas solo si el acuerdo con Opus sale ≥ 90 % en el 20 % calibrado.
- **Bajar k de 3 a 2 en críticas**: pass^3 es la línea roja del plan para las 50 (ahora 60) críticas; no se negocia
  por USD 5.
- **Sacar a Haiku 5.5 de la matriz**: sus respuestas cuestan USD 0,5; es el candidato de producción más barato.

## 6. Cambios que necesita `correr.py` (los hace desarrollo de IA, PR)

- `--juez opus|fable` (default `opus`, según el plan) y `--segunda-opinion fable --muestra-juez 0.2`.
- `--muestra <archivo>` para filtrar las no críticas por ID.
- `--set-extra evals/bloques-mano-v0.jsonl` (o fusionar en `obra-cl-v1`), con una columna `bloque` en el resumen.
- `--batch`: armar las peticiones con `custom_id`, enviarlas por `client.messages.batches.create`, emparejar los
  resultados por `custom_id` y nunca por posición; dos fases (respuestas → juez → segunda opinión).
- `estimar()` debe reflejar el batch y la segunda opinión, para que `--tope-usd` corte bien.

## 7. Pendiente

- **OK de Rodrigo para el gasto** (≈ USD 26, tope USD 35). Nada se corrió.
- Firma humana de las 10 críticas nuevas de `bloques-mano-v0.jsonl` (Rodrigo), igual que las 50 de v0.
- Reverificar precios y retiros en platform.claude.com el día de la corrida.
