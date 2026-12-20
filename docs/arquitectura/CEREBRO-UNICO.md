# Cerebro único · 20-dic-2026

Un solo agente: mismo cerebro, misma identidad por tarjeta o número, mismos permisos y misma respuesta por WhatsApp,
llamada entrante, llamada saliente, módulo de radio y terminal. Causas raíz y mapa de flujos: [`FLUJOS-20DIC.md`](FLUJOS-20DIC.md).

## Decisión (consejo de agentes, voto a ciego, 5 votos)

Opción **híbrida A+B**, elegida por los 5 (A 4 · C 1 · R 0, riesgo medio 2,6): el agente de voz es oído y voz, y el cerebro
es el servidor. Líneas rojas: endpoint cerrado por defecto con sesión firmada y solo el último turno; cambios de voz en una
rama con reversión en 1 clic; prueba saliente 3b y entrantes de Rodrigo y Martín antes de fusionar; base de conocimiento de
voz vacía de datos de obra y personas; primer audio < 2 s; transcripción sí, audio no; no afirmar «todos los canales
responden igual» sin el eval 10×3.

**Hallazgo al implementar:** el proveedor de voz **no permite LLM propio con retención cero activada**
(`custom_llm_not_allowed_in_zrm`). La retención cero cumple la regla 8, así que la rama quedó en la **opción B**
(prompt mínimo, siempre `consultar_obra`, base vacía). El endpoint `/voz/llm` (opción A) está construido y probado, y
se activa solo si el equipo decide apagar la retención cero del proveedor (decide Rodrigo).

## Qué cambió en el servidor

| Pieza | Archivo | Qué hace |
|---|---|---|
| Entrada única | `src/cerebro.mjs` | `entrar({canal, ctx, texto})`: WhatsApp, medios, módulo/radio, panel y las dos llamadas entran aquí. La identidad la fija el servidor; agrega la cuenta del portal de la misma persona en todos los canales |
| Identidad por persona | `pasarela.mjs`, `conectores/memoria.mjs`, `memoria/conversacion.mjs` | La tarjeta usa el número acreditado real de la persona; la memoria va por persona, no por teléfono: lo pedido por WhatsApp existe por radio |
| Directorio real | `pasarela.directorioEquipo`, `conversacion.bloqueEquipo`, `herramientas/quien-es.mjs` | Fuente única de quién es quién (Rodrigo ADO, Martín JT, Vicente operador de grúa). El índice del bot ya no trae el organigrama ficticio |
| Mandar plano a otra persona | `herramientas/enviar-plano.mjs` | «Mándale a Martín el plano S01 (con los pilares marcados)» desde cualquier canal; la pasarela decide para quien pide y quien recibe |
| Borrador con plano | `herramientas/correo.mjs` | «Déjale un borrador a X con el plano S01»: borrador multipart con el plano adjunto, en el Gmail de quien lo pide si lo conectó en el portal. Nunca envía |
| Nubes rojas | `nubes.mjs`, `clasificar.mjs` | Pilares validados contra el catálogo de la planta, en todos los canales; sin catálogo lo dice y no inventa |
| Eventos | `eventos.mjs`, `GET /eventos` | Cada respuesta publica eventos según `CONTRATO-EVENTOS.md` (sin montos, teléfonos ni correos; alertas de canal sin `quien`) |
| Voz como LLM | `voz-llm.mjs`, `POST /voz/llm/chat/completions` | Opción A lista (SSE, relleno a 900 ms, `end_call`), cerrada con `VOZ_LLM_SECRETO` y sesión firmada. Inactiva mientras la retención cero esté encendida |
| Llamada saliente | `voz.mjs`, `voz-herramientas.mjs` | Sesión firmada de saliente (antes `sin_sesion` → 403) y alerta guardada por sesión |
| Transcripción | `voz-llm.mjs` | Cada turno de llamada queda en `llamadas.jsonl` (texto saneado, sin audio) |
| Términos de obra | `medios/interpretar.mjs` | 57 términos para transcribir audios de WhatsApp (antes 10) |

Pruebas: `npm test` → 342/342. Eval 10×3 (`test/eval-canales.test.mjs`): 10/10 iguales en WhatsApp, llamada entrante y radio,
0 fallas de forma por voz.

## Rama del agente de voz (no fusionada)

- Rama `cerebro-unico-20dic` (`agtbrch_2901ma8webgff9krzjfx2d23r2wa`), creada desde la versión de main
  `agtvrsn_6601ma8rrasxe879nr3ryhewq09q`.
- Prompt mínimo de [`software/telefono/PROMPT-VOZ.md`](../../software/telefono/PROMPT-VOZ.md), base de conocimiento vacía,
  herramienta `consultar_obra`, 33 términos de obra en el reconocimiento de voz.
- Pruebas del proveedor sobre la rama: 15/19. Las 4 que fallan esperaban respuestas de la base de conocimiento
  (dónde fue la alerta, canal de la grúa, avance S-1, «soy el administrador» desde número no acreditado); con la base vacía
  esas respuestas vienen de `consultar_obra`, que en la simulación no tiene respuesta simulada. Hay que darles respuesta
  simulada de la herramienta o probarlas en llamada real.
- **Reversión en 1 clic:** la rama no toca main. Si ya se fusionó: en el panel del agente → Versiones → restaurar
  `agtvrsn_6601ma8rrasxe879nr3ryhewq09q` (o fusionar de vuelta esa versión). El servidor no depende de la rama.

## Lo que necesita a una persona

1. **Gmail propio de Rodrigo y Martín** (hoy el portal dice `faltan: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET`):
   1. En Google Cloud, crear un cliente OAuth de tipo **Aplicación web** con el redirect exacto
      `https://alertin-agente.vercel.app/portal/google/callback`, y agregar a Rodrigo y Martín como usuarios de prueba
      en la pantalla de consentimiento.
   2. Cargar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (o `PORTAL_GOOGLE_CLIENT_*` si el Gmail global usa otro cliente) en
      producción y redesplegar (T0, con OK de Rodrigo).
   3. Cada uno entra a `https://alertin-agente.vercel.app/portal` → «Entrar con Google» → tarjeta **Gmail · Conectar** →
      «Probar» (deja un borrador de prueba) → tarjeta **WhatsApp · Vincular** con el código de 6 dígitos.
   Desde ahí, «déjame un borrador…» por radio, llamada o WhatsApp queda en **su** Gmail.
2. **Fusionar la rama de voz**: con OK de Rodrigo, después de la prueba saliente 3b y las entrantes de Rodrigo y Martín.
3. **Opción A (voz con el cerebro del servidor)**: solo si Rodrigo decide apagar la retención cero del proveedor; además
   `VOZ_LLM_SECRETO` en producción (el mismo valor quedó guardado como secreto en el proveedor).
4. **Catálogo de pilares en producción**: `GET /monitor.json` pieza `pilares`; si está amarilla, correr
   `npm run subir-planos-bim` con `PLANOS_BIM_DIR`.
