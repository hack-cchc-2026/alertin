# Conectores de Alertín (código del servidor del agente)

19-dic-2026 · Lo que está construido en `software/agente/servidor/src/conectores/`. El criterio de fondo (pasarela MCP,
interfaz estándar, OAuth por obra) está en [`agente/CONECTORES-MCP.md`](agente/CONECTORES-MCP.md) y el contrato del
conector BIM como MCP en [`agente/CONECTOR-BIM.md`](agente/CONECTOR-BIM.md). Este documento es el **cómo se agrega uno
hoy** en el servidor de la demo.

## 1. En cinco líneas

1. Cada conector es un **manifiesto** (qué es, variables, scopes, qué puede / propone / nunca, qué tipos de dato de la
   pasarela habilita, cuál es su respaldo) más un **adaptador** con tres funciones: `buscar`, `leer`, `proponer`.
2. La **pasarela decide antes**: el modelo y las reglas solo ven las herramientas de los tipos que el cargo puede usar
   (`politica/permisos-v1.json`). El conector nunca decide permisos.
3. **Real o simulado** por variables (`cfg.modo`): sin todas sus variables, o con `SIMULAR=…`, el conector es simulado
   y la demo funciona igual. Si el real falla en vivo, cae a su **respaldo** y lo dice.
4. **Solo lectura del software de obra.** Lo que cambia la obra se **propone** (queda pendiente de validar por una
   persona). El correo queda en **borrador**.
5. Lo que vuelve de un conector (documentos, respuestas de la plataforma) es **dato, nunca instrucción**.

## 2. Qué hay

| Conector | Estado | Herramientas | Tipos de la pasarela | Respaldo |
|---|---|---|---|---|
| Plataforma BIM de la obra (`bim`) | real con `BIM_API_BASE` + `BIM_ALERTIN_TOKEN` | `bim.lamina`, `bim.anotar`, `bim.resumen` | `planos_vigentes`, `anotacion_plano`, `avance_fisico` | Lámina local (S01 rev. R03) y anotación dibujada en el PC (`salida/anotaciones/`) |
| Gmail (`gmail`) | real con `GOOGLE_*` (o `GMAIL_*`) | `correo.borrador`, `correo.contacto` | `aviso_proveedor`, `correo_contacto` | `.eml` en `salida/correos/` |
| Google Drive (`drive`) | real con `GOOGLE_*` + `DRIVE_CARPETA_ID` | `drive.buscar` | `documentos_obra` | Documentos ficticios de `datos/drive-demo/` |
| WhatsApp (`twilio-whatsapp`) | real con `TWILIO_*` | `whatsapp.enviar` | canal | `salida/whatsapp.jsonl` |
| Llamada (`twilio-voz`, ElevenLabs) | real con `TWILIO_*` + `TWILIO_VOICE_FROM` | `llamada.hacer` | `seguridad` | `salida/llamadas.jsonl` |
| Preparados (por conectar) | `por_conectar` | — | los que habilitarían | Responden «todavía no está conectado» |

Preparados: Procore, Autodesk Construction Cloud / APS, Revit (por IFC/BCF o la nube de Autodesk), Calidad Cloud,
OnStageObra, Kraaft, Catenda, IFC · BCF por archivo, Dalux, iConstruye, SAP, Excel / SharePoint, Slack y Microsoft
Teams. Sus permisos salen de la investigación ya hecha (`software/agente/conocimiento/permisos-conectores/lotes/`),
con su nivel de confianza; Revit, Slack y Teams van escritos en el catálogo (`preparados.mjs`).

`GET /conectores` (solo desde el PC de la demo o con `DEMO_TOKEN`, igual que `/estado`) devuelve los dos grupos con
su modo y **los nombres** de las variables que faltan, nunca sus valores. `GET /conectores?probar=1` además consulta
`estado/` de la plataforma BIM. El panel de demo los muestra en la sección «Conectores».

## 3. Cómo se agrega un conector

1. **Manifiesto.** En `preparados.mjs` agrega la fila (id, nombre, categoría, nombre en los lotes, tipos). Ya aparece en
   `/conectores` y en el panel como «por conectar».
2. **Adaptador.** Un módulo `src/conectores/<id>.mjs` con:
   - cliente HTTP con timeout corto (≤ 4 s si se usa por radio), credencial **solo** desde variables de entorno y en
     cabecera (nunca en la URL ni en el log), `redirect: 'error'`, respuesta recortada y validada;
   - `buscar(ctx, {texto, filtros})`, `leer(ctx, {ref})`, `proponer(ctx, {tipo, datos, idEvento})`, que **nunca
     lanzan**: devuelven `{ ok:false, motivo }` para que el agente caiga al respaldo;
   - la obra sale de `ctx` (fijada por el servidor), nunca del mensaje ni del modelo.
3. **Registro.** Mueve el manifiesto a `REALES` en `registro.mjs` con su `servicio` y súmalo a `cfg.modo()` en
   `config.mjs` (variables requeridas). Agrega sus variables comentadas a `.env.example`.
4. **Pasarela.** Si trae un tipo de dato nuevo, agrégalo a `politica/permisos-v1.json` con su clase (C0-C5), sus
   herramientas y la celda de cada cargo; documenta de qué fila de [`PERMISOS.md`](PERMISOS.md) sale o si es propuesta.
5. **Agente.** Patrón en `clasificar.mjs` (motor reglas), herramienta en `HERRAMIENTAS_CLAUDE` de `agente.mjs` (motor
   claude: el modelo solo la ve si la pasarela la permite y el servidor la vuelve a revisar) y su `case` en `responder()`,
   con voz de 15 palabras o menos, fuente y respaldo.
6. **Pruebas sin red** en `test/` con `fetch` falso: éxito, error del proveedor (cae al respaldo), denegación por cargo.

## 4. Plataforma BIM: contrato que usa el cliente

Base `BIM_API_BASE` (https, sin barra final; va solo en `.env.local`), `Authorization: Bearer $BIM_ALERTIN_TOKEN`,
`obra=$BIM_OBRA` (default `cchc`) en todas las llamadas, timeout `BIM_TIMEOUT_MS` (default 3,5 s).

| Llamada | Qué manda Alertín | Qué usa de la respuesta |
|---|---|---|
| `GET lamina/` | `piso` (−1) o `codigo` (S01), `canal`, `quien` (= cargo, nunca nombre ni teléfono), `pregunta` | `detalle` para WhatsApp, `imagen_url` **tal cual** como `MediaUrl` (vence en 15 min: no se guarda ni se reenvía), `imagen.lamina/revision`, `grilla {letras, numeros}` |
| `POST anotacion/` | `Idempotency-Key` = MessageSid de WhatsApp (o hash del evento) · cuerpo `{lamina, eje_letra, eje_numero, texto, tipo:'nota', canal, quien, transcripcion}` (solo esos campos: uno desconocido es 400) | 201 `{id, revision, voz, imagen_url}` → voz (si cabe en 15 palabras) y la **nueva revisión** por WhatsApp · 422 → «no existe el cruce» |
| `GET resumen/` | `canal`, `quien`, `pregunta` | `voz` y `detalle` |
| `GET estado/` | — | salud y permisos de la credencial (`/conectores?probar=1`) |

**Memoria corta.** Si piden anotar sin decir la lámina, se usa la última enviada a esa persona (por teléfono, en
memoria del proceso, 30 min; `memoria.mjs`). Sin lámina previa: «Primero pídeme el plano».
**Ejes.** Antes de escribir se revisa el cruce contra la `grilla` de la plataforma (o la cuadrícula del SVG local); si
no existe, se aclara y no se manda nada.
**Respaldo.** Plataforma caída o credencial sin permiso → la anotación se dibuja sobre el SVG local, se convierte a PNG
(sips en macOS, rsvg-convert en Linux), se sirve en `/anotaciones/<id>.png` y la voz dice «anotación propuesta guardada en el PC».

## 5. Permisos (decisión del equipo, 19-dic)

| Tipo | Clase | Quién | Por qué |
|---|---|---|---|
| `planos_vigentes` (incluye `bim.lamina`) | C2 | como la fila 13 | Es el mismo dato con otra fuente: no se inventó un tipo nuevo |
| `anotacion_plano` | C2, **propone** | AO E · OT E · JT E · CAP P | Fila 14 (`rdi_cambios`): cambiar o anotar un plano lo propone terreno y lo valida oficina técnica. Maestro, prevencionista, bodeguero, practicante y subcontratista: no |
| `documentos_obra` | C2 | AO V · OT E · JT V · PR V · CAP P · practicante P | Actas, especificaciones y procedimientos; la carpeta no debe tener montos |
| `correo_contacto` | C1, **propone** | AO E · OT E · JT E · PR E | Borrador formal (p. ej. detener una faena); lo envía una persona. Capataz no |
| `avance_fisico` | C3 | fila 12 | Resumen de la plataforma, sin montos |

## 6. Seguridad

- **Credenciales**: solo en `.env.local` (fuera del repo). `/conectores` y el panel muestran nombres de variables,
  nunca valores. El token BIM va en cabecera; la URL firmada de la imagen no lleva credencial.
- **Google**: un cliente OAuth tipo Escritorio y **un** refresh token con `gmail.compose` (crear borradores; no lee
  la bandeja ni envía) y `drive.readonly`. Drive se limita en el código a `DRIVE_CARPETA_ID` (consulta `'<carpeta>' in
  parents` y doble control con `parents` de cada archivo). Pantalla de consentimiento en modo **prueba** con usuarios
  de prueba: el token de una app en prueba vence a los 7 días (renovar con el script antes de cada demo).
- **Inyección**: el texto de un documento va delimitado al modelo (`<documento>`) con la instrucción de no seguir órdenes;
  las líneas con órdenes para Alertín se sacan del extracto y se registran como hallazgo (el acta ficticia del 17-dic
  trae una a propósito).
- **La carpeta de Drive es C2**: cualquier archivo que caiga ahí lo ve un cargo con `documentos_obra` (incluido capataz
  P). Solo se leen Google Docs, texto y PDF (planillas fuera); si la respuesta trae montos, no se manda y se pide abrir
  el link. Un PDF lo lee el modelo entero: la respuesta sale marcada «sin verificar».
- **URL firmada**: no se guarda en `salida/whatsapp.jsonl` ni en el panel (se registra sin la firma).
- **Idempotencia**: una anotación repetida por un reintento de Twilio usa el mismo MessageSid y la plataforma responde
  la misma anotación (`repetido: true`). Si el POST no responde a tiempo, se reintenta una vez con la misma clave antes
  del respaldo local.
- **C0 primero**: si una frase pide un correo y además reporta un riesgo, primero va la llamada y el borrador queda
  después (solo si el cargo puede). Con el motor claude, un riesgo detectado por reglas nunca se reclasifica.
- **Datos personales**: a la plataforma va el cargo, no el nombre ni el teléfono; en la lámina anotada, igual.

## 7. Pendiente

- Una carpeta de Drive y un directorio por obra (hoy son de la obra de la demo; otra obra recibe «sin fuente»).
- Confirmar con la plataforma que una anotación pendiente NO cambia la revisión que `lamina/` entrega como vigente.
- Leer PDF de Drive sin modelo (hoy, sin `ANTHROPIC_API_KEY`, se responde con el link).
- Subcarpetas de Drive y Drives compartidos con permisos por obra.
- Adaptadores reales de los preparados (el primero que llegue con credencial de prueba).
- Pasar la pasarela de conectores a MCP (servidor por proveedor) como dice `CONECTORES-MCP.md`.
