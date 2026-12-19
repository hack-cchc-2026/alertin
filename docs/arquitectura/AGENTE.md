# Alertín · cómo funciona el agente

Versión 19-dic-2026. Documento vivo del agente: qué es, cómo responde, qué herramientas y conectores usa, qué recuerda,
cómo se protege y cómo corre en la nube. Este archivo también entra al conocimiento del bot: si le preguntan por
WhatsApp «¿cómo funcionas?», responde desde aquí citando la fuente.

## Qué es

Alertín es el agente de obra del equipo Alertín (Hack 2026 CChC, track «Agentes para la obra»). Atiende a las personas
de la obra por **WhatsApp** (texto, notas de voz, fotos y documentos), por **teléfono** (llama y contesta con un agente de
voz) y por el **módulo de cintura** (tarjeta NFC y botón CONSULTA). Detrás de todo hay **un solo cerebro**: el servidor de
`software/agente/servidor`, que hoy corre en la nube (Vercel) y responde aunque el PC del equipo esté apagado.

## Cómo responde un mensaje de WhatsApp

1. **Twilio** manda el mensaje a `POST /whatsapp/entrante`. Sin firma `X-Twilio-Signature` válida (o de otra cuenta): 403.
2. Cada `MessageSid` se atiende **una sola vez** (si Twilio reintenta, no se responde dos veces).
3. Se marca como **leído** y aparece **«escribiendo…»** (indicador de Twilio; WhatsApp no deja reaccionar desde Twilio).
4. **El número fija quién es** (regla 3): cargo y obra salen de los números acreditados del servidor, nunca del mensaje.
   Un número no acreditado recibe «Este número no está registrado en la obra» (o, si se activa `WHATSAPP_VISITANTES=conversar`,
   conversa solo sobre Alertín y el Hack, sin nada de la obra).
5. Audio → texto (ElevenLabs Scribe) y la respuesta parte con «Escuché: …». Foto y PDF → filtro de seguridad y modelo de
   visión, como dato. Todo archivo pasa antes por el filtro de `src/medios/` (tipo real, macros, JavaScript, zip bomb…).
6. **La pasarela decide** qué tipo de dato pide y si ese cargo lo puede ver (regla 1). Después, una de dos:
   - **Herramienta**: plano, anotación, borrador de correo, acta en Drive, bodega, costo (solo WhatsApp), alerta de seguridad.
   - **Conversación libre**: si ninguna herramienta calza, el modelo conversa (nunca un «no te entendí» seco). Aquí el
     modelo **no tiene herramientas**: no puede mandar planos ni correos ni llamar; solo explica y orienta.
7. Si la respuesta está en menos de 8 s sale en la misma respuesta a Twilio. Si no, sale un acuse («Lo estoy revisando…»)
   y la respuesta llega después por la API (con reintentos). Si algo falla, siempre sale un mensaje corto (regla 13).

## Herramientas y conectores

| Pedido | Qué hace | Fuente |
|---|---|---|
| «Mándame la planta del subterráneo menos uno» | Manda la lámina por WhatsApp | 1.º la plataforma de planos de la obra (lámina vigente con su revisión); 2.º las láminas del repo; 3.º las 31 plantas del modelo BIM de la sede (rev. R03), guardadas en el almacén privado, nunca en el repo |
| «Anota en la lámina S01, eje C con 4, que se actualizaron las medidas» | Propone una anotación (nueva revisión pendiente de validar) | La plataforma de planos; si no responde, una copia anotada con la marca «pendiente de validar» |
| «Marca el pilar C12 del piso 4: revisar fisura» | Nube de revisión sobre una COPIA de la planta | Pilares del IFC; franja «propuesta · borrador · no escrita en la plataforma» |
| «Prepara un correo a Fabián…» | Deja un **borrador** en Gmail (lo envía una persona) | Directorio de la obra |
| «¿Qué dice el acta de la última reunión sobre el S-1?» | Busca en la carpeta de la obra y cita el documento | Drive (solo lectura) |
| «¿A qué hora llegó Pedro Soto?» · «¿Vino Pedro hoy?» · «¿Está Pedro Soto en obra?» | Dice si **una** persona marcó entrada hoy y a qué hora, por WhatsApp (por radio solo «te mando la asistencia al WhatsApp»). Solo administrador de obra, jefe de terreno y prevención; a otro cargo: «Esa consulta la puede hacer el administrador, el jefe de terreno o prevención.» Nunca listas ni rankings. Si el nombre calza con varias personas, pregunta cuál (nombre y cargo, sin horas) | Plataforma de Alertín, `GET /api/asistencia` (datos **ficticios** de la obra demo, siempre con «datos de ejemplo de la obra demo»); si no responde en 2,5 s o no está configurada, el respaldo local `datos/asistencia-demo.json` solo con `ALERTIN_ASISTENCIA_RESPALDO=demo` |
| Reporte de riesgo («están fumando en la bodega del S-1») | Llama al administrador de obra con el agente de voz y avisa por WhatsApp | Seguridad (C0) siempre pasa |

### Asistencia (variables)

Decisión del consejo (19-dic): la asistencia es **ficticia** y la sirve la plataforma de Alertín, no la plataforma de
planos ni un sistema de remuneraciones. Código: `software/agente/servidor/src/conectores/asistencia.mjs`; pruebas sin red
en `test/asistencia.test.mjs`.

| Variable | Qué es |
|---|---|
| `ALERTIN_PLATAFORMA_URL` | Base de la plataforma de Alertín, https y sin barra final. El agente llama `GET <base>/api/asistencia?obra=CCHC&persona=<nombre>` |
| `ALERTIN_ASISTENCIA_TOKEN` | Credencial compartida con la plataforma, en `Authorization: Bearer`. Nunca en la URL, el log ni el repo |
| `ALERTIN_ASISTENCIA_RESPALDO` | `demo` = si la plataforma no está configurada o no responde, usa el respaldo local ficticio (marca `simulado`). La demo del Hack lo usa. Vacío = responde «el control de acceso no respondió» y no inventa nada (lo correcto con un control de acceso real) |
| `ALERTIN_ASISTENCIA_TIMEOUT_MS` | Opcional. Default 2500, máximo 3000 |

Contrato: 200 `{ficticio:true, obra, persona, cargo, presente, hora_entrada, fuente}` · 200 `{ambigua:true, obra,
candidatos:[{persona,cargo}]}` · 401 credencial mala · 503 sin configurar · 404 no encontrada. Toda respuesta 200 tiene
que traer `obra` igual a la del servidor (también la ambigua) y el dato, `ficticio:true`. 503, timeout o respuesta
inválida → respaldo local solo con `ALERTIN_ASISTENCIA_RESPALDO=demo`. **401 → error de configuración**: el panel lo
muestra (`/estado` › conectores › asistencia: «error: credencial (401)») y la persona recibe «el control de acceso
rechazó la credencial», nunca el respaldo. La obra la pone el servidor, nunca el mensaje.

Privacidad (Ley 21.719): `asistencia.jsonl` guarda modo, estado, tiempo y cargo de quien pregunta; `whatsapp.jsonl`,
`conversaciones.jsonl`, la memoria de la conversación y el log del panel guardan solo «asistencia · 1 persona», nunca
el nombre ni la hora. El conocimiento base (`npm run conocimiento`) excluye todo fragmento con datos de asistencia, y la
conversación libre no responde nada que suene a asistencia («¿anda Pedro por la obra?», «¿quién vino hoy?»): eso pasa
por la pasarela. Por cargo («¿llegó el ITO?») Alertín pide el nombre; «¿quién llegó tarde?» es un pedido de lista y se niega.

Cómo se agrega un conector: [`CONECTORES.md`](CONECTORES.md). Permisos por cargo: [`PERMISOS.md`](PERMISOS.md).

## Teléfono

- **Llamada de alerta**: el número de voz de la obra llama al administrador; la conversación la lleva el agente de voz de
  ElevenLabs, que abre con la alerta y responde «¿dónde?», «¿qué hago?». Montos y datos personales nunca por voz.
- **Llamada entrante**: quien llama al número habla con el mismo agente de voz.
- Topes: 5 llamadas por número al día y 60 en total.

## Qué recuerda (memoria) y cómo aprende

| Memoria | Qué guarda | Cuánto dura |
|---|---|---|
| Conversación | Últimos 10 turnos por persona y un resumen corto de lo anterior | 30 días (`RETENCION_DIAS`) |
| Última lámina | La última lámina enviada a cada persona, para anotar sin repetirla | 30 minutos |
| Lo aprendido de la obra | Hechos nuevos: anotaciones propuestas, reportes de seguridad, nubes y lo que una persona cuenta en la conversación | 30 días |
| Conocimiento base | Los documentos del repo (decisiones, glosario, arquitectura, permisos, demo, pitch, trabajo previo, este archivo) y la obra demo, sin costos ni personas | Hasta que se regenere |

**Lo aprendido entra como propuesta** (regla 7) y el bot lo usa como «según reportó el capataz, sin confirmar». Lo
confirma por WhatsApp un cargo con permiso (administración, oficina técnica, jefe de terreno, prevención) escribiendo
**«qué hay por confirmar»** (o «confirma lo último»): Alertín muestra las propuestas pendientes con un código y se confirma una con **«confirma a3f2»**. Nunca se confirma a ciegas y nadie confirma lo que reportó. Desde ahí se usa como «dato confirmado por …». **«Olvida eso»** borra el último hecho propio
(o el último de cualquiera, si el cargo puede confirmar). Los hechos con montos (también «lucas», «MM», «UF», USD o cifras de 4 dígitos o más), y todo lo que cuenta un cargo que ve costos, solo llegan al modelo de quien puede ver
costos. Cada hecho guarda fuente, fecha y **cargo** (nunca nombre ni teléfono).

Ver y borrar la memoria: `GET /memoria` y `POST /memoria/borrar` desde el panel (con `DEMO_TOKEN`). Las claves de la
memoria son un hash del número: el almacén no guarda teléfonos. Ley 21.719: se guarda lo mínimo y vence solo.

Actualizar el conocimiento base: editar los documentos y correr `npm run conocimiento` en `software/agente/servidor`
(arma `software/agente/conocimiento/indice.json`, que se revisa en el PR como cualquier cambio).

## Seguridad

- La pasarela decide antes del modelo; denegación por defecto; C0 siempre pasa; C4 y C5 nunca por voz.
- Todo lo externo es dato: mensajes, transcripciones, documentos, conocimiento y lo aprendido entran delimitados
  (`<mensaje_usuario>`, `<conocimiento>`, `<aprendido>`) y nunca cambian cargo, permisos ni herramientas.
- La respuesta del modelo se limpia: sin enlaces ajenos, sin markdown y sin montos si el cargo no los ve.
- WhatsApp: firma de Twilio contra `URL_PUBLICA` exacta + `AccountSid` propio + un `MessageSid` una sola vez.
- Voz: secreto de ≥ 24 caracteres en la URL (Twilio firma con el token de la cuenta principal, que no usamos); la alerta
  viaja con un id aleatorio de un uso que vence en 10 minutos.
- Panel, `/estado`, `/conectores`, `/memoria`, `/alerta` y rutas de demo: solo con `DEMO_TOKEN` (en la nube no existe
  «localhost»; sin token, 403).
- Topes contra abuso de costo: 30 mensajes con modelo por número por hora, 200 al día; 300 y 2.000 en total.
- Detalle de amenazas: [`software/agente/whatsapp/SEGURIDAD.md`](../../software/agente/whatsapp/SEGURIDAD.md).

## En la nube

| Pieza | Dónde |
|---|---|
| Función | Vercel, proyecto `alertin-agente`, Node en Fluid compute, región São Paulo (`gru1`), 120 s máximo. `software/agente/api/index.mjs` usa el mismo router que `npm start` |
| Estado | Vercel Blob **privado** del proyecto (`src/almacen.mjs`): memoria, lo aprendido, bitácora por tandas, idempotencia, alertas de voz, topes, imágenes de anotaciones y audio, plantas del modelo BIM. En el PC, los mismos datos en `salida/estado/` |
| Trabajo después de responder | `waitUntil` (`src/segundo-plano.mjs`): la función no se congela antes de mandar la respuesta tardía |
| Archivos temporales | `/tmp` (cuarentena de medios, PNG antes de subirlos) |
| Variables | En Vercel (nunca en el repo): Twilio, ElevenLabs, OpenRouter, plataforma de planos, asistencia (`ALERTIN_PLATAFORMA_URL`, `ALERTIN_ASISTENCIA_TOKEN`, `ALERTIN_ASISTENCIA_RESPALDO=demo`), Google, `WHATSAPP_ACREDITADOS`, `DEMO_TOKEN`, `ALMACEN_SAL` (≥ 32, obligatoria en la nube), `URL_PUBLICA` (obligatoria en producción: el dominio exacto que está en Twilio), `RETENCION_DIAS` |

Desplegar: `cd software/agente && vercel deploy` (preview) y `vercel deploy --prod` (producción, lo decide una persona del
equipo). Después, en Twilio: webhook del WhatsApp a `URL_PUBLICA/whatsapp/entrante` y de voz a
`URL_PUBLICA/voz/entrante?k=VOZ_SECRETO`. Volver al PC: apuntar esos dos webhooks otra vez al túnel.

Probar en el PC: `cd software/agente/servidor && npm start` (todo simulado sin llaves) y `npm test` (sin red).
