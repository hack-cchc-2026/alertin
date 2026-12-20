# Tablero · domingo 20-dic-2026 (demo del Hack CChC)

Una línea por cambio, con hora. Cada terminal edita **solo su fila y su sección de bitácora** (así no hay conflictos).
Reglas completas: prompt común de las terminales (fuera del repo) y [`CLAUDE.md`](../../CLAUDE.md).

## Hora del pitch y congelamiento

- Pitch: **por confirmar (Rodrigo)**.
- Congelamiento de `main`: 90 min antes del pitch. Después solo entran arreglos de demo con OK de Rodrigo.

## Quién hace qué

| Terminal | Dueño de (carpetas) | Rama | PR | Estado |
|---|---|---|---|---|
| T0 integrador y vigía | este tablero, `docs/arquitectura/CONTRATO-EVENTOS.md`, `software/vigia/`, merges `dev → main`, deploys | `rodrigo/t0-integrador` | — | main 32b115b en producción (08:10) |
| T1 un solo agente | `software/agente/**`, `software/telefono/**`, ElevenLabs, Twilio | `rodrigo/t1-cerebro-unico` | PR a dev | listo para revisión: cerebro único + eval 10×3 (10/10) |
| T2 pitch y landing | `software/landing/**`, `docs/estrategia/{GUION-5MIN,PITCH,DEMO}.md`, video | `rodrigo/t2-pitch` | — | trabajando |
| T3 app | `software/plataforma/**` | `rodrigo/t3-app` | #87 #92 | **cerrado**: 3 módulos en prod; Gmail real vía portal configurado |
| Vicente (su PC) | `firmware/**`, `hardware/**` | `vicente/firmware` | — | módulo por HTTPS |

Flujo: rama propia → PR a `dev` → **solo T0** mezcla `dev → main` y despliega (con OK de Rodrigo).
Contrato congelado: `/firmware/api/*` y `/modulo/*` (los usa el módulo de Vicente). No se renombran ni cambian de forma.

## Pedidos entre terminales

| Hora | De → para | Pedido | Estado |
|---|---|---|---|
| 01:50 | T0 → T1 | Implementar `GET /eventos` según el contrato (§3) y escribir cada evento en el almacén al momento | **hecho T1** (`src/eventos.mjs`; `GET /eventos` con `x-alertin-token`) |
| 01:50 | T0 → T3 | Resumen lee `/eventos` + `/monitor.json` y organigrama `/firmware/api/activos` (contrato §4) | abierto |
| 01:50 | T3 → T2 | URL exacta del Resumen para el botón «Entrar a la plataforma» (hoy va a `/onboarding`) | **respondido 01:35: `https://app.alertin.cl/`** (la raíz abre el Resumen; no uses `/onboarding`) |
| 01:35 | T3 → T1 | Sumar `GET /eventos` y `GET /monitor.json?probar=0` a `LECTURA_MONITOR` (`firmware/rutas.mjs`): hoy `/monitor.json` exige `DEMO_TOKEN`/local y la app solo tiene el token del monitor (contrato §2 asume que lo lee) | **hecho T1**: `/eventos` y `/monitor.json` (sin sondas) con `x-alertin-token` |
| 01:51 | T3 → T0/Rodrigo | **Decisión antes de desplegar:** app.alertin.cl no tiene login (modo ejemplo). Con `/eventos` vivo, el Resumen mostrará a cualquiera nombres, cargos, títulos de WhatsApp/llamadas y destinatarios de borradores. Opciones: protección de Vercel en `alertin-app` (recomendado para la demo) o dejarla pública con eventos solo de datos ficticios | abierto |
| 01:51 | T3 → T1 | Formato que espera la app: `quien.nombre` igual al organigrama («Rodrigo Requena», «Martín», «Vicente») o al menos el nombre de pila; `/eventos` ordenado por `t` y devolviendo los **más nuevos** si pasa de `limite` | **hecho T1**: `quien.nombre` = nombre de pila del directorio; `/eventos` ordenado por `t` y, si pasa de `limite`, los más nuevos |
| 01:35 | T3 → T1 | Emitir también `tipo: tarjeta` en `/eventos` al validar tarjeta (mientras no esté, la app deriva el verde de `/firmware/api/activos`) | **hecho T1** (`modulo.mjs`, evento `tarjeta`) |
| 02:25 | T2 → T1 | **D2 Gmail real (decisión de Rodrigo 02:20):** OAuth de Gmail de Martín (pedírselo con el paso exacto) + borrador con la lámina anotada **adjunta** (hoy `herramientas/correo.mjs:52-64` es text/plain sin adjunto y queda como .eml) | **código hecho T1** (multipart con el plano; Gmail propio en todos los canales). Falta humano: cliente OAuth web (`GOOGLE_CLIENT_ID/SECRET`) y que Martín conecte Gmail en `/portal`: pasos en `docs/arquitectura/CEREBRO-UNICO.md` |
| 02:25 | T2 → T1 | El aviso «borrador listo» al administrador llega al chat de Martín: usar `respuestaEntrante.exit` en `agente.mjs:382` y quitar «de demo» del texto (`agente.mjs:377`) | **hecho T1** (va al número del ADO del directorio, sin «de demo») |
| 02:25 | T2 → T1 | **D3 = Vicho reporta con tarjeta y botón (decisión de Rodrigo):** la llamada hoy dice «alerta en reportada por operador de grúa desde el módulo» y agrega «gente bajo carga suspendida» por «pendulando» (`voz.mjs:62-65`, `clasificar.mjs:42`). Frase de Vicho: «Alertín, hay viento, la carga está pendulando» | **hecho T1**: «alerta del operador de grúa por su módulo: carga pendulando y viento en la maniobra» |
| 02:25 | T2 → T1 | D1 desde radio pierde la lámina para la anotación por WhatsApp (memoria por teléfono ficticio, `conectores/memoria.mjs:12` + `pasarela.mjs:33`). Si no se arregla, D1 va entera por WhatsApp | **hecho T1** (memoria por persona; la tarjeta usa el número acreditado) |
| 02:25 | T2 → T1 | «↺ Reiniciar» no limpia turnos del almacén, propuestas de alerta, anotaciones ni avisos de RAD-4 (`servidor.mjs:185-194`) | **hecho T1** (borra 6 prefijos del almacén y la memoria) |
| 02:25 | T2 → T1 | Control remoto `/firmware#control`: escenas 1-4 iguales a las demos del guion v6 (hoy esc. 1 = Rosa, esc. 3 = Fabián, 3b no está) | **hecho T1**: 1 = Martín planta S-1 + 3 pilares · 2 = borrador al ADO con la lámina adjunta · 3 = canal grúa (3b) · 4 = traducción; las de antes quedan como extras |
| 02:25 | T2 → T3 | `app.alertin.cl/api/activos` responde sin sesión; el tablero proyecta «Viento 42 km/h» (`lib/demo/obra.ts:250`), que el pitch no puede decir | **viento: hecho en #87** (ahora es el reporte de Vicente). Sin sesión: decide Rodrigo (pedido T3 → T0/Rodrigo) |
| 03:30 | T2 → T0 | **Desplegar alertin.cl** (PR #88, no se despliega sola) solo con OK de Rodrigo: misma presentación de siempre, ahora con Alertín de primera escena y «Entrar a la plataforma» → Resumen con retorno al cierre. Verificar 1440 y 390 en vivo | abierto |

## PR abiertos de antes

| PR | Qué | Decisión |
|---|---|---|
| #54 `rodrigo/plataforma-v2` | monitor tipo chat, radio 3D, conectores, propuestas, onboarding QR | **se parte** (auditor, 01:55). T1 rescata el commit `74b8d1b` (`conversaciones.mjs` + ganchos + ruta; base de `/eventos`). T3 rescata `MonitorChat`, `lib/chat.ts`, `api/conversaciones`, `ConsolaConectores` + catálogo y logos. No se rescata: `Radio3D` (abre la CSP, +1,7 MB), onboarding/QR, `Encabezado`/`MarcoDemo` (quitan el rótulo «datos ficticios»). T0 cierra #54 cuando T1 y T3 avisen. **Cerrado por T0 03:10.** |
| #46 `rodrigo/llamada-reintentos` | reintentos de la llamada de alerta + WhatsApp | **entra tal cual** (sin conflictos, conserva `sesion=sin_sesion`, 5/5 pruebas). T1 lo mezcla a dev **antes** de tocar `voz.mjs`. Decidir si hoy baja `MAX_INTENTOS_OCUPADO` a 2 (hoy suena hasta 4 veces en ~20 s). |

## Bitácora

### T0
- 01:45 Worktree `alertin-t0-integrador` desde `origin/dev` (b315098). Tablero y contrato v0 (PR #80, en dev).
- 01:55 Revisión de #46 y #54 (arriba). Vigía `software/vigia/` primera pasada: ver `MONITOR-Y-RESPALDO.md`.
- 01:55 **Para T1:** el monitor pinta verde el motor aunque cae a reglas; WhatsApp falló 1 vez con 63019 (adjunto); 1 conversación de voz fallida a las 00:40 (ya corregida).
- 01:55 **Para Rodrigo:** créditos de ElevenLabs al 85 % (quedan ~20.800 caracteres; reinicia el 21-dic).
- 01:45 **Arreglo urgente (pedido de Rodrigo, T0 toca `software/agente` por esta vez, T1 avisado aquí):** por el módulo, Martín
  pidió el avance y la voz dijo «Te lo mando al WhatsApp» sin que saliera nada. Causa: la tarjeta usaba el teléfono ficticio
  del repo (el envío se simula) y `vozSegura` promete WhatsApp sin mandar. Arreglo en `rodrigo/t0-whatsapp-tarjeta`:
  `pasarela.telefonoReal` (tarjeta = mismo número que su WhatsApp, desde `WHATSAPP_ACREDITADOS`), `agente.cumplirPromesa`
  (regla 8) y corte a 4 s con entrega tardía en `modulo.mjs` (regla 13). UID reales fuera de las pruebas del agente.
- 01:50 Arreglo publicado: #84 → dev, #86 → main, agente desplegado. Prueba en vivo: consulta por el módulo PANEL con la tarjeta de Martín → WhatsApp real «delivered».
- 02:10 **Falla vista por Rodrigo:** «Necesito que le envíes un mensaje a Martín» → «No puedo enviar mensajes». No existía la herramienta (faltó en el brief de T1, error de T0). Encargo urgente a T1: intención `mensaje_persona` en #89.
- 02:15 **OK de Rodrigo en T0:** publicar #89 (merge a main + deploy), variables `GOOGLE_*` en producción y fusión de la rama de ElevenLabs `cerebro-unico-20dic`. `VOZ_LLM_SECRETO` no se carga (ElevenLabs no permite Custom LLM con retención cero; queda opción B).
- 02:16 App: `alertin-app` desplegada desde main 0c66ddf (trae #92, conectores con estado real: ya no dice «Conectado» de adorno).
- 02:20 Antes del deploy: `WHATSAPP_DESTINO` no existe en producción (cada persona recibe en su número). Pruebas propias de #89: 354/354 y simulación local de «envíale un mensaje a Martín» / «dile al administrador» / «avísale a Rodrigo» por radio.
- 02:22 #89 → dev, #94 → main (b35a013), agente desplegado. 02:24 #95 (un riesgo nunca espera el «sí» por teléfono) → dev, #96 → main (29aa9c2), agente desplegado. 355/355.
- 02:25 ElevenLabs: rama `cerebro-unico-20dic` fusionada en Main (prompt mínimo, Haiku 5.5, base de conocimiento vacía, todo dato por `consultar_obra`). Para volver atrás: versión `agtvrsn_6601ma8rrasxe879nr3ryhewq09q`.
- 02:26 **Prueba real en producción:** Martín (tarjeta, panel) «avísale a Rodrigo que el agente único ya quedó en producción» → «Listo, se lo mandé a Rodrigo»; Twilio: *delivered*.
- 02:55 Portal de Google: `GOOGLE_CLIENT_SECRET` cargado por Rodrigo → agente redesplegado → `/portal/api/yo` configurado:true. 03:05 el primer secreto era inválido (401 invalid_client); T3 generó otro, Rodrigo lo cargó, agente redesplegado.
- 03:02 Primera llamada con la versión nueva de ElevenLabs que usa `consultar_obra` (antes: 0 usos en llamadas de Martín). Llamada corta = 90-160 créditos.
- 03:10 #97 (correo «real» solo si el portal confirma un Gmail sano) → dev. #54 cerrado (lo rescatable entró por #87, #92 y #89).
- 03:15 Falsa alarma del vigía: corte de red de este PC, no de los servicios.
- 08:10 **OK de Rodrigo en T0:** «mergea todo lo que esté pendiente a Main». #46 (reintentos de la llamada de alerta) → dev, #99 dev → main (32b115b, trae #46, #97, #98). 357/357. Agente desplegado (el primer intento falló en Vercel; el segundo quedó READY).
- 08:16 **Gmail del portal daba 403:** en el proyecto de Google «Alertin» (creado a las 02:50) la API de Gmail y la de Drive estaban apagadas. T0 las habilitó a las 08:20. Rodrigo debe apretar «Probar» de nuevo.
- Estado del vigía 03:56: todo verde salvo amarillos conocidos (motor de reglas sin llave del modelo, saldo de Twilio no visible con la subcuenta, ElevenLabs 90 %, reinicia el 21-dic 17:02).
- 08:35 #102/#103: borrador por WhatsApp reconoce al equipo aunque diga «para enviárselo a Martín», sin depender de `CORREO_DESTINO`; «de lo que sea» deja borrador sin «Para». 08:42 Rodrigo vinculó su WhatsApp en el portal: el borrador cae en su Gmail real.
- 08:48 #104/#105: borrador al equipo redactado como nota interna (asunto con el motivo, tuteo, firma con nombre). #106/#107: «Para» real desde la variable `CORREOS_EQUIPO` de Vercel (nunca en el repo); cargada para el jefe de terreno.
- 08:54 #108/#109: «ese plano» / «el detalle» en un pedido de borrador adjunta la última lámina. main 58b58d2, 361/361, agente desplegado. **Fin de cambios al repo (límite 09:00).**
- **Pendiente:** llamada saliente de prueba 3b; llamada entrante de Martín; Rodrigo, Martín y Vicente conectan Gmail y vinculan WhatsApp en `/portal`; decidir si app.alertin.cl queda pública; Vicente reemplaza UID reales en firmware/puente.
- **Para T1:** el error 21210 sale del camino simple de llamada (`herramientas/llamada.mjs` con la subcuenta y
  `TWILIO_VOICE_FROM`, que es de la cuenta principal). La conversacional sí funciona.
- **Para Vicente:** quedan UID reales de tarjetas en `firmware/puente/test_protocolo.py` y `generar_vectores.py` (repo
  público): cambiarlos por UID inventados. Si Vercel cambia el intermedio del certificado (hoy WR1), el módulo pierde https.

### T1

- 01:38 auditoría (Fable) → `docs/arquitectura/FLUJOS-20DIC.md`; consejo de 5 → híbrido A+B (5/5).
- 01:36 cerebro único (`src/cerebro.mjs`): WhatsApp, medios, radio, panel y las dos llamadas entran por `entrar()`; eventos según el contrato.
- 01:46 identidad por persona en todos los canales; directorio real (Rodrigo ADO, Martín JT, Vicente grúa); índice sin «administradora» ficticia.
- 01:54 «mándale a Martín el plano S01 (marcado)» y «déjale un borrador a X con el plano» (adjunto) desde cualquier canal; nubes rojas con catálogo de pilares.
- 01:50 agente de voz: rama `cerebro-unico-20dic` (prompt mínimo, siempre `consultar_obra`, base vacía, 33 términos de obra) · 15/19 pruebas del proveedor · **NO fusionada**. Custom LLM bloqueado por retención cero (decide Rodrigo).
- 01:56 eval «misma pregunta, todos los canales»: **10/10 iguales** en WhatsApp, llamada entrante y radio; 0 fallas de forma por voz. `npm test` 350/350.
- Pendiente de T1: «↺ Reiniciar» completo y escenas 1-4 del control remoto (pedidos de T2).
- 02:40 revisión Fable: recursión «el plano S01 a Martín», /eventos sin asistencia ni montos, tildes en destinatario → arreglado.
- 02:55 mensaje a persona (pedido T0): «envíale un mensaje a Martín: …» desde cualquier canal; 2.ª revisión Fable atendida. PR #89 MERGEABLE, 355/355 → avisado a T0 para publicar.

### T2
- 02:25 Worktree `alertin-t2-pitch` (`rodrigo/t2-pitch`). Auditoría Fable 5.2 de la demo: [`FALLAS-DEMO-20DIC.md`](FALLAS-DEMO-20DIC.md). D1-D3 no corren con las frases del guion v5.2; D4 sí. Decisiones de Rodrigo: D3 con botón, D2 con Gmail real.
- 03:30 alertin.cl sigue siendo la presentación (corrección de Rodrigo: nada de landing aparte). Primera escena = Alertín; «Entrar a la plataforma» → Resumen y retorno al cierre (tecla C, `?desde=demo`). Guion v6. Falta: URL del Resumen (T3), video v6.

### T3
- 03:10 Cierre. En prod: app de 3 módulos (#87) + conectores con estado real (#92). Gmail real: proyecto Google «Alertin» (marketing@), cliente OAuth web «Portal Alertin», usuarios de prueba marketing@ y martin.aguilar@uc.cl; GOOGLE_CLIENT_ID/SECRET en prod del agente (el primer secreto daba 401 invalid_client: se rotó). `/portal/api/yo` → configurado:true. Falta: login real de Rodrigo/Martín, correo de Vicho como usuario de prueba, #97 de T1 a main (OK de Rodrigo dado). Worktree T3 borrado.
- 01:51 PR #87 a `dev` con la app de 3 módulos. Prueba en vivo contra un agente de prueba que cumple el contrato: tarjeta → nodo verde **0,8 s**; WhatsApp → Resumen **1,3 s**; tarjeta → Resumen 1,6 s. Revisión Fable: 7 hallazgos corregidos (URLs, cursor, lecturas en serie, tarjetas fantasma); queda el acceso (pedido arriba). typecheck ok · app 41/41 · backend 88/88 · build ok · grounding BIEN. #54: rescatado `ConsolaConectores` + catálogo/logos; `MonitorChat`/`chat.ts`/`api/conversaciones` **no** se traen (el Resumen lee `/eventos`, que los reemplaza). T0 puede cerrar #54 cuando T1 rescate `74b8d1b`.
- 01:35 Worktree `alertin-t3-app` desde `origin/dev` (c861f2d). Decisión de Rodrigo: la app queda con 3 módulos (Resumen en `/`, Organigrama, Conectores); el resto se oculta del menú sin borrar código. De #54 rescato lo que dijo T0 (`chat.ts` como respaldo de lectura, `ConsolaConectores` + catálogo y logos).

### Vicente
