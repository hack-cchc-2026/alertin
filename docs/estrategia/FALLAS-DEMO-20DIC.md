# Fallas del pitch y de la demo · 20-dic-2026, 02:25

Auditoría de solo lectura del guion v5.2 contra el código de `dev` (573d0ef) y producción. La hizo un agente de
revisión (Fable 5.2) por pedido de T2; las pruebas fueron locales, con todo simulado y sin red.

**Decisiones de Rodrigo (02:20), después de leerla:**
- Demo 3: **Vicho reporta con tarjeta y botón** (no «sin botón»: hoy no existe oyente de canal).
- Demo 2: **Gmail real**: OAuth y lámina adjunta (pedido a T1 en el [TABLERO](TABLERO-20DIC.md)).
- Apertura nueva con el personaje 3D de Alertín y «la radio es el canal oficial de comunicación».

Lo que cambia en el guion queda en [`GUION-5MIN.md`](GUION-5MIN.md) v6.

---

Revisión automática de un agente de IA (Fable 5.2), solo lectura. Decide Rodrigo.

**Veredicto: BLOQUEADO para subir con el guion v5.2 tal cual.** Hasta 0:50 se sostiene. De las 4 demos, solo D4 hace hoy lo que el guion dice. D1, D2 y D3 fallan de forma determinista con las frases escritas.

**Método.** HEAD `573d0ef` de `el worktree de T2`, worktree limpio al terminar. Lectura de código, más tres sondas locales con todo simulado y sin red (`SIMULAR=todo ALMACEN=memoria NODE_TEST_CONTEXT=1 OBRA_DEMO=CCHC`) que importan las funciones reales. GET de solo lectura a producción el 20-dic 01:37. No disparé escenas ni hice POST. Rutas de código relativas a `software/agente/servidor/src/` salvo indicación. [V] = verificado, [I] = inferido.

De tus hechos previos confirmé en código el correo simulado, el corte de 5 s del creole y la `sesion` de la llamada saliente. No pude confirmar desde acá las variables de producción ni el motivo de la falla de «marihuana» en sala (la regla sí la detecta en local).

## 1. Escena por escena

| Escena | Qué promete el guion | Qué hace hoy | Brecha | Riesgo | Plan B que existe y si calza |
|---|---|---|---|---|---|
| **0:50 Entrada** (`GUION-5MIN.md:78`) | Clic en «Entrar a la plataforma» abre el organigrama | El botón va a `app.alertin.cl/onboarding` (`software/landing/index.html:10,434,763`; en vivo 2 enlaces [V]). `alertin.cl/presentacion` da 404 [V]. La app responde 200 sin sesión en `/` y `/organigrama` [V] | El clic muestra «Crear tu cuenta». El «Resumen» no existe en `dev`: `/` es el Monitor (`plataforma/app/src/app/page.tsx:12-29`) | Medio | El guion ya lo tapa con el escritorio 2 preparado (`:174`), así que el clic es teatro. Sirve si no se muestra la URL |
| **0:55 Tarjetas** (`:82-86`) | Los tres pasan tarjeta por la radio y cada foto queda verde | El turno es **uno por módulo**: `modulo.mjs:94` pisa el anterior. Sonda: 3 tarjetas en RAD-2 dejan solo «Vicente» [V]. El organigrama asigna RAD-2 a Rodrigo, RAD-3 a Martín, RAD-14 a Vicente (`plataforma/app/src/lib/demo/obra.ts:60,82,175`); el servidor solo fija RAD-2 y RAD-4 (`firmware/rutas.mjs:140`) | Con un módulo físico hay un solo verde a la vez. Además el turno dura 30 min: ahora mismo `GET app.alertin.cl/api/activos` devuelve `JT` en `RAD-2` [V], Martín saldría verde antes de pasar la tarjeta | **Alto** | `POST /demo/tarjeta` (`servidor.mjs:332`) usa el módulo `PANEL`: también uno solo. No calza |
| **1:10 Pantalla dividida** (`:90-93`) | Organigrama a la izquierda, teléfono de Martín por Meet a la derecha | El organigrama sondea cada 1,5 s (`Organigrama.tsx:51-68`). Meet sin probar (`:210`, «Por probar») | La lámina en media pantalla de teléfono no se lee. «Martín activo» es falso si Vicente pasó la tarjeta último [V] | Medio | No hay respaldo de la mitad derecha (captura o video del teléfono) |
| **D1a Plano por radio** (`:97-98`) | Llega S01 rev. R03 al WhatsApp de Martín; el módulo dice «Te la mando al WhatsApp» | La regla funciona [V]. Voz real: «Planta del subterráneo menos uno, lámina S01 rev. R03, modelo de referencia: va al WhatsApp.» Por radio el destino es `WHATSAPP_DESTINO` o el teléfono ficticio de la tarjeta (`herramientas/whatsapp.mjs:39`; P03 = +56955550101) | Solo llega a Martín si `WHATSAPP_DESTINO` es su número [I]. Si pasa de 5 s dice «Lo busco y te llega al WhatsApp» (`modulo.mjs:114`) | Medio | Escena 1 manda el plano con tarjeta de **maestra Rosa Díaz** (`servidor.mjs:52,88`): enciende a Rosa, no a Martín. No calza |
| **D1b Anotación por WhatsApp** (`:99-101`) | Vuelve la lámina con nubes en C-4, E-6 y G-8 (dos avance 100 %, uno con problema) | Tres fallas [V por sonda]. (1) Responde **«¿En qué lámina? Reenvíame el plano o dime cuál, como S01»**: la memoria de la lámina se guarda por teléfono (`conectores/memoria.mjs:12`), el de la tarjeta es ficticio (`pasarela.mjs:33`) y el del WhatsApp es real (`pasarela.mjs:78`). (2) Diciendo la lámina salen **4 anotaciones** (C-4, E-6, G-8 «Reporte de avance» y D-9 «Problema»), en **4 mensajes**: «dos con avance» no calza con «dos de ellos» (`clasificar.mjs:94-95`) y «cien por ciento» en palabras no da «100 %» (`:78`). (3) La frase no dice «nube», así que no entra al camino de nubes (`clasificar.mjs:245`, `agente.mjs:476`); si entrara, corta a 3 y pierde el pilar con problema (`agente.mjs:479`) | La frase del guion no produce la imagen del guion por ningún camino. En producción son 4 llamadas seguidas a la plataforma de planos (hasta 3,5 s cada una), probable «Lo estoy revisando…» a los 8 s (`whatsapp-entrante.mjs:22`) [I] | **Alto** | Escena 1, caso 5: **una** anotación en C-4, «Se actualizaron las medidas», y corre **antes** de pedir el plano (`servidor.mjs:61,88`). No calza |
| **D2 Gmail** (`:106-109`) | Borrador en el Gmail del teléfono de Martín con la lámina adjunta; Martín aprieta Enviar; a Rodrigo le llega el aviso | El borrador es `text/plain` **sin adjunto por diseño** (`herramientas/correo.mjs:52-64`). Sin OAuth queda como `.eml` en el servidor (`:102`). Va a `CORREO_DESTINO` o a `camila.rojas@andes-ficticia.cl` (`agente.mjs:371`). El WhatsApp dice **«Borrador de demo para Rodrigo Requena»** (`agente.mjs:377-378`). El aviso al administrador **vuelve al chat de Martín**: `agente.mjs:382` no usa `respuestaEntrante.exit` (la línea 146 sí) y `herramientas/whatsapp.mjs:32-38` redirige todo al que escribió [V por sonda: los dos mensajes a `+56911111111`] | No hay Gmail, no hay adjunto, no hay Enviar, y a Rodrigo no le llega nada. «Me llegó, con el plano adjunto» es falso | **Alto** | Escena 3: aprueba lo último y deja borrador a **Fabián** por detener faena del S-1 (`servidor.mjs:63,90`). Otro destinatario, otro tema, sin anotaciones. No calza |
| **D3 Llamada** (`:116-124`) | Vicho habla por el canal de la grúa **sin botón**; Alertín llama; ante «¿Qué hago?» responde detener el izaje | **No existe oyente de canal**. `/canal/transcripcion` solo lo llaman el panel (`panel.html:191`) y las pruebas. `firmware/CONTEXTO.md:46`: «Entrada de audio al PC sin definir». `docs/arquitectura/ARQUITECTURA.md:49`: «no escucha el canal». Con clic, la llamada sale y abre con: **«Alertín, alerta en el canal grúa: gente bajo carga suspendida y viento fuerte en maniobra. ¿Te digo dónde es o qué hacer?»** (`voz.mjs:62-65`; «pendulando» activa «gente bajo carga suspendida», `clasificar.mjs:42`). La respuesta a «¿Qué hago?» la da ElevenLabs sin servidor: `sesion: 'sin_sesion'` (`voz.mjs:80`) y `voz-herramientas.mjs:155-156` responde 403 | Sin un clic no pasa nada. Alertín afirma «gente bajo carga», que nadie dijo. Con tarjeta y botón la frase sale rota: «alerta en reportada por operador de grúa desde el módulo» [V]. Reintento solo si da «ocupado» (`voz.mjs:160`) | **Alto** | Caso **3b** produce la misma llamada, pero está en `/demo` (`panel.html:95`), **no** en `/firmware#control`. Ahí solo está la escena 2, que es prevención y marihuana (`servidor.mjs:89`). Escena 9 con audio sí calza |
| **D4 Creole** (`:131-136`) | Rodrigo ordena; la radio de Jean lo dice en creole; texto ES/HT en pantalla | Funciona con la frase exacta [V]: «Jean, nou kanpe leve chaj yo jiskaske van an bese.», cuadro ES/HT 90 s (`Organigrama.tsx:122-126`), aviso en bandeja de RAD-4 | (1) Si la voz a texto escribe «Yan», «Jan» o «Shan», o falta el nombre, cae a seguridad y **llama al teléfono de Rodrigo** [V]. (2) TTS `eleven_v3` con tope 6 s contra corte de radio de 5 s (`traduccion.mjs:22`, `firmware/audio.mjs:26`, `modulo.mjs:114`): dice «te llega al WhatsApp», pero ese camino no manda WhatsApp, y el aviso se encola igual; al repetir quedan dos. (3) Creole sin revisar por hablante (`GUION:138-140`) | Medio | Escena **4** existe (`servidor.mjs:91`) y **sí calza**. El guion la da por «pendiente» (`:201,207`): está desactualizado |
| **Remate monitor** (`:144-145`) | «Todo quedó en el monitor: qué se dijo, qué se hizo y quién lo aprobó» | `app.alertin.cl/` muestra datos de **ejemplo** fijos (`plataforma/app/src/lib/datos.ts:55-56`). El agente no escribe en la base de la app y `GET /eventos` no está en `servidor.mjs` (pedido «abierto» en `TABLERO-20DIC.md`). `/monitor` del agente es un semáforo de salud. El panel `/demo` sí lista lo ocurrido, con nombres, y en la nube solo lo de su instancia (`CONTRATO-EVENTOS.md §1`) | Lo proyectado no es lo que pasó | **Alto** ante pregunta | No hay. Lo más cercano: escena 5, parte diario por WhatsApp (`servidor.mjs:92`) |
| **Escalabilidad** (`:149-151`) | «Consulta, edita y sube datos a la planificación, a los planos y al ERP» | Regla 6 del `CLAUDE.md`: solo lectura. La landing ya se corrigió (commit `25a8c4a`). Lo único que escribe es la anotación propuesta (`conectores/bim.mjs:67-83`). No hay conector de planificación ni ERP | El guion contradice la regla y la landing | Medio | Solo cambia la frase |

## 2. Frases falsas o exageradas y su reemplazo

| Frase (línea) | Por qué | Reemplazo honesto |
|---|---|---|
| «Escucha, entiende, razona y actúa» (`:72`) y «Alertín escucha los canales que la obra declara» (`:123`) | No hay escucha pasiva | «Aprietas el botón y Alertín entiende y actúa. Si lo que reportas es grave, no manda un mensaje: llama.» Si se mantiene el clic: «el oyente de canal está diseñado; hoy lo simulamos desde el panel» |
| «sin botón», «Nadie le pidió nada» (`:116,123`) | Requiere botón o clic | Vicho con tarjeta y botón: «Vicente lo reportó por su radio y, en segundos, el administrador tiene una llamada» |
| «¿Te digo dónde es…?» más respuesta sobre el izaje (`:119-122`) | El saludo real es otro, y «dónde» no tiene dato (lugar nulo en la sonda) | Ensayar solo «¿Qué hago?» y citar el saludo real |
| «anotada en terreno», nubes C-4, E-6, G-8 (`:101-102`) | Salen 4 anotaciones propuestas en 4 mensajes | «Alertín propone las anotaciones sobre una copia del plano; quedan pendientes hasta que alguien las apruebe» |
| «Revisión vigente» (`:102`) | El propio mensaje dice «modelo de referencia, no as-built» | «Lámina correcta, con su revisión y su fuente» |
| «En Gmail del teléfono de Martín aparece el borrador, con la lámina adjunta» y «aprieta Enviar» (`:107-108`) | Simulado y sin adjunto | «Alertín deja el correo redactado para el administrador y le manda a Martín el resumen con el plano. No lo envía: lo revisa y lo envía una persona» |
| «Me llegó, con el plano adjunto» (`:109`) | A Rodrigo no le llega nada por esta vía | Quitarla o mostrar el chat de Martín |
| «Sin audio y sin nombres en el canal» (`:145`) | Sin audio: cierto. Pero la bitácora guarda `para: dest.nombre` (`traduccion.mjs:179`) y el panel muestra nombres | «No guardamos audio. De lo que se reporta queda el texto, qué hizo Alertín y qué cargo lo aprobó» |
| «Todo lo que vieron quedó en el monitor» (`:144`) | Monitor con datos de ejemplo | «Cada acción queda registrada con hora, cargo y fuente», mostrando el parte diario |
| «Consulta, edita y sube datos» (`:149-150`) | Contradice la regla 6 | «Lee la planificación, los planos y el ERP que ya usan; lo que cambia algo queda como propuesta» |
| «Todo lo que vieron lo construimos este fin de semana» (`:155-156`) | `PITCH.md` escena 13 declara trabajo previo | «Lo construimos este fin de semana; la investigación y el diseño del módulo los traíamos y están declarados en el repositorio» |
| «Les dice lo mismo, en su idioma» (`:135-136`) | Solo 5 frases fijas; el resto es traducción automática sin revisar (`traduccion.mjs:33-41,104`) | Agregar «traducción automática, por revisar con un hablante» |

Además, la app proyecta «Viento 42 km/h, umbral 40» y un anemómetro que no existe (`plataforma/app/src/lib/demo/obra.ts:250,273,291`); `PITCH.md` prohíbe decir velocidades de viento.

## 3. Dependencias y estado sucio

- **D1a → D1b:** rota entre radio y WhatsApp por la clave de teléfono. Funciona si el plano también se pide por WhatsApp [V: 4 mensajes, decisión «propuesta»] o si la anotación nombra «S01».
- **D1b → D2:** sin anotaciones responde «Aún no tienes anotaciones hoy. Primero anota en el plano.» (`agente.mjs:363`) [V]. El borrador las vacía (`:384`), así que un segundo intento también falla [V]. Las de ensayos duran 24 h y entran al correo (`conectores/memoria.mjs:39-52`).
- **D3 → D4:** misma palabra «viento»; si D4 se entiende mal, suena otra vez el teléfono de Rodrigo.
- **Tarjetas:** Rodrigo debe volver a pasar la suya antes de D4 y Martín antes de D1a. Hay tope de 3 tarjetas distintas por minuto por módulo (`firmware/rutas.mjs:103-112`).
- **«↺ Reiniciar» no limpia casi nada** (`servidor.mjs:185-194`) [V]: tras reiniciar sigue 1 turno activo y 4 propuestas de correo por alerta. `reiniciarTurnos()` solo borra memoria (`modulo.mjs:16`); el organigrama lee el almacén (`modulo.mjs:57-65`). Tampoco limpia anotaciones, última lámina ni la bandeja de RAD-4.
- **Lo que queda de un ensayo:** verde hasta 30 min; propuestas «confirma xxxx» 24 h; avisos de RAD-4 2 min (`traduccion.mjs:27`); revisiones en la plataforma de planos que nadie borra [I]; caché de voz por `voice_id` (`firmware/audio.mjs:82`), que se pierde si cambia la voz.
- **Estado de escenas en memoria por instancia** (`servidor.mjs:96`): en la nube el control remoto puede mostrar «listo» tras correr una escena [I].
- **Precarga:** Rodrigo y Martín deben escribirle al número de Alertín ese mismo día (ventana de 24 h de WhatsApp para mensajes iniciados por Alertín) [I]; apagar el verde pasando una tarjeta inválida (`modulo.mjs:86-88`); correr la escena 4 una vez con la voz final; confirmar `WHATSAPP_DESTINO`, `LLAMADA_DESTINO` y `CORREO_DESTINO`.

## 4. Lo que el guion no considera

1. **Tiempos reales.** D1 en 30 s incluye voz a texto, agente, voz, entrega de imagen, dictar un WhatsApp y 4 anotaciones. `MONITOR-Y-RESPALDO.md:44-45` reconoce que no se midió con envíos reales; la tabla de ensayos está vacía (`GUION:218-223`).
2. **Meet con teléfonos.** No se sabe si compartir pantalla sobrevive a una llamada entrante en el teléfono de Rodrigo [I, por probar]. Dos cambios de quien comparte dentro del pitch. Sin plan si el wifi de sala bloquea Meet.
3. **Notificaciones en pantalla compartida.** Tras la llamada llega «responde confirma xxxx» (`correo-alerta.mjs:93`) y, con la falla de D2, el aviso al administrador aparece en el chat de Martín.
4. **Ruido de sala.** El micrófono del módulo capta aplausos y parlantes; «No te escuché bien. Repite corto.» no está en el guion.
5. **Quién toca qué.** Vicho opera pantallas, es actor en D3 y además es el plan B. La regla de 8 s es más corta que la latencia normal de un WhatsApp con imagen o del creole: dispararía el plan B encima del resultado y duplicaría mensajes o llamadas. Los botones están en dos páginas distintas.
6. **Preguntas previsibles sin respuesta.** «¿Dónde está el correo en Gmail?», «¿cómo escuchó el canal sin botón?», «¿quién revisó el creole?», «¿puedo llamar yo al número?» (ese agente es otro cerebro y no consulta al servidor), «¿ese monitor es en vivo?».
7. **Nombres.** El borrador dice «Hola Rodrigo» con correo de Camila Rojas (`personas.json` P01).
8. **Incoherencias internas del guion.** Encabezados 4:20 y 4:40 contra tabla 3:40 y 4:00 (`:147,153` contra `:37-38`); título «v5» contra v5.2.

## 5. Top 5 cambios, por reducción de riesgo

1. **D1 y D2 enteras por WhatsApp, un teléfono, un chat.** Elimina el «¿En qué lámina?» y la dependencia de `WHATSAPP_DESTINO`. Frase probada: «Anota con nubes tres pilares: dos de ellos con avance 100 % y el otro con problema» da C-4 y E-6 «Avance 100 %» y G-8 «Problema» [V en el parser; el dibujo en producción no es verificable desde acá]. En D2 mostrar el WhatsApp del borrador y sacar Gmail, adjunto y «Enviar» mientras no haya OAuth. Pedir a T1: `respuestaEntrante.exit` en `agente.mjs:382` (~15 min) y quitar «de demo» del texto.
2. **D3 honesta y con disparo propio.** O Vicho con tarjeta y botón (T1 arregla la frase «alerta en reportada por…» en `voz.mjs:62-65` y la etiqueta «gente bajo carga suspendida», ~30 min) o clic declarado. Poner 3b en `/firmware#control` en lugar de la escena 2. Ensayar solo «¿Qué hago?». Dejar que suene dos veces antes de ir a la escena 9.
3. **D4 blindada.** Decir «avísale al capataz haitiano que…» (funciona sin depender del nombre [V]), precalentar la escena 4 con la voz final, vaciar RAD-4, rotular «traducción automática». Es la única con plan B fiel: conviene cerrar con ella.
4. **Estado limpio y verde real.** Que «↺ Reiniciar» borre turnos del almacén, propuestas de alerta, anotaciones y avisos (T1, ~45 min). Con un solo módulo, cambiar el relato a una tarjeta a la vez. Que el botón de la landing vaya a una URL que exista y abra sin login (T3). Lista de precarga del punto 3 pegada al computador.
5. **Reescribir `ESCENAS` 1:1 con el guion nuevo y cambiar el remate.** Cada botón debe producir el mismo texto y destinatario que la escena en vivo. Remate con el parte diario o las líneas reales del panel. Corregir escalabilidad y «fin de semana». Subir la regla de 8 s a 12-15 s para WhatsApp con imagen y creole.

## No verificable desde acá

- Variables de producción (`WHATSAPP_DESTINO`, `LLAMADA_DESTINO`, `CORREO_DESTINO`, `MODULOS_TARJETAS`, `OBRA_DEMO`, modo de correo y de la plataforma de planos): `vercel env ls` por nombre y `GET /estado` con token.
- Si existen `planos-bim/pilares.json` y la planta S01 en el almacén de producción; sin eso las nubes no se dibujan (`planos-bim.mjs:95-98`).
- Prompt del agente de ElevenLabs (vive solo allá, `PLAN-CEREBRO-V2.md:10`) y su respuesta a «¿Qué hago?».
- Cuántos módulos físicos hay y qué tarjeta tiene cada uno.
- Meet con llamada entrante y latencias reales de Twilio en la red de la sala.

## Aparte (seguridad)

`https://app.alertin.cl/api/activos` responde sin sesión [V], y el propio código lo trata como dato personal (`plataforma/app/src/app/api/activos/route.ts:12`). Toda la app abre sin login [V]; que sea porque no tiene Supabase configurado es [I]. Con datos ficticios y del equipo es S3 hoy; antes de un piloto es S2. Para T3 y T0, no para hoy.

**Fuentes:** `CLAUDE.md`, `docs/estrategia/{GUION-5MIN,DEMO,PITCH,MONITOR-Y-RESPALDO,TABLERO-20DIC}.md`, `docs/arquitectura/CONTRATO-EVENTOS.md`, el código citado, sondas en `(sonda local) `(sonda local) `(sonda local) y `(sonda local) y GET a `alertin.cl`, `app.alertin.cl` y `alertin-agente.vercel.app/salud`.

**Espera aprobación de Rodrigo, por separado:** (1) qué versión de D3 se cuenta, botón o clic declarado; (2) sacar Gmail del relato o conectar OAuth; (3) arreglos de T1; (4) URL de entrada con T3.

**Siguiente paso:** T2 reescribe la sección de demo con las frases probadas; T1 toma los tres arreglos de código; T3 la URL. No edité nada del repo.
