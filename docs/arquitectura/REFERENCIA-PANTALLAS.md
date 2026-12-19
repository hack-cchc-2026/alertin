# Referencia para el hack · Alertín (preparada el 8-dic-2026)

**Para qué existe este archivo.** En el Hack 2026 CChC (18-20 dic) abrimos un **repo nuevo y vacío** y le pedimos a la
IA que construya Alertín de verdad. Este documento y el prototipo son **la referencia**: lo que ya pensamos, diseñamos y
probamos con datos ficticios. Con esto la IA no parte de cero; reconstruye con servicios reales, rápido.

Se declara el 15-dic como **vitrina / simulado** (no es código de producto). Lo que corre en la demo se escribe en el
evento, con commits con hora.

## Qué mirar (en este orden, 20 minutos)

| # | Qué | Dónde |
|---|---|---|
| 1 | Las decisiones (identidad, roles, flujo con toques, portal, dispositivos, demo minuto a minuto) | `DECISIONES-CONSEJO-2026-12-08.md` |
| 2 | **El prototipo navegable** (entrada oficina y terreno, WhatsApp, portal, simulador de radio) | `software/plataforma/frontend/app/index.html` · en línea: `https://conectores.alertin.cl/app` |
| 3 | La consola de conectores con el panel de permisos | `software/plataforma/frontend/` · `https://conectores.alertin.cl` |
| 4 | El mapa de permisos de los 107 software (roles, quién autoriza, API, MCP, fuentes) | `software/agente/conocimiento/permisos-conectores/lotes/lote-*.json` |
| 5 | Arquitectura previa del agente y los flujos de radio y WhatsApp | `docs/arquitectura/agente/` |

## Pantallas a reconstruir (ruta del prototipo → qué debe hacer de verdad)

| Prototipo | De verdad en el hack | Prioridad |
|---|---|---|
| `#/entrar` → `#/cuentas` | «Continuar con Google» real (OAuth). Solo entra si el correo tiene invitación | Alta |
| `#/obras` | Obras de la persona según sus membresías: activas arriba, pasadas abajo. Sin invitación: pantalla «Pedir acceso» (nunca callejón sin salida) | Alta |
| `#/invitacion/:id` | Link/QR firmado de un solo uso que muestra «{Constructora} te invitó a {Obra} como {rol}» + aviso de privacidad | Alta |
| `#/whatsapp` | Abre `wa.me/<número>?text=ALERTIN <código>`. El webhook verifica la firma, que el número que envía sea el invitado y que el código (atado a persona + obra) no haya vencido (10 min). Responde el saludo | **Crítica** |
| `#/portal/personas` | Invitar por teléfono o correo con rol por obra · asignar tarjeta NFC · revocar (corta teléfono, tarjeta, turnos y cola) | **Crítica** (2 superficies del hack) |
| `#/portal/bitacora` | Aprobaciones (reporte de avance, compra, lo que enseñó un maestro) con Aprobar/Rechazar + registro con fuente | **Crítica** |
| `#/portal/radio` | El momento de la demo: tarjeta → turno con rol → pregunta → la pasarela decide → voz corta por el parlante, detalle por WhatsApp | **Crítica** |
| `#/portal/obra` | Métricas de la obra (nunca de personas), «Alertín no supo», costo de IA con tope | Si sobra (sáb 14:00) |
| `#/portal/conectores` | Software aprobado con quién y cuándo, dispositivos con autonomía (Observa · Sugiere · Actúa con tu aprobación · Nunca), Alertín como MCP para otros agentes | Si sobra |
| Botón «Pausar Alertín» | Siempre visible; corta radio y WhatsApp de esa obra | Alta |

## Modelo de datos (mínimo)

| Tabla | Campos clave | Nota |
|---|---|---|
| `empresas` | id, nombre | |
| `obras` | id, empresa_id, nombre, estado (activa/pasada), pausada | |
| `personas` | id, nombre, correo?, telefono? | Terreno puede no tener correo |
| `membresias` | persona_id, obra_id, rol, estado (invitada/activa/revocada) | **El rol es por obra**. Nadie elige el suyo |
| `invitaciones` | id, membresia_id, token_hash, vence_en, usada_en | Link/QR de un solo uso |
| `acreditaciones` | membresia_id, telefono, codigo_hash, vence_en, intentos, acreditado_en | Código 10 min, tope de intentos; reacreditar invalida el número anterior |
| `tarjetas` | uid_nfc, membresia_id, estado | La tarjeta prueba posesión, no persona |
| `turnos` | id, tarjeta_uid, membresia_id, dispositivo_id, abierto_en, vence_en | Vence a los 30 min sin uso y al fin de la jornada |
| `dispositivos` | id, obra_id, tipo, nombre, nivel_autonomia, estado | |
| `conectores_obra` | obra_id, conector, credencial_cifrada, aprobado_por, aprobado_en, permisos[] | Tokens **por obra**, nunca globales |
| `matriz_permisos` | version, rol, conector, campo, permitido | **Denegación por defecto** |
| `consultas` (bitácora) | id, obra_id, membresia_id, canal (radio/whatsapp), pregunta, respuesta, fuente, decision (respondida/denegada/sin_fuente), costo_usd, creado_en | Nunca rankea personas |
| `propuestas` | id, obra_id, tipo (avance/compra/conocimiento), texto, fuente, aprueba_rol, estado, decidido_por, decidido_en | Alertín propone; una persona decide |
| `conocimiento` | id, obra_id, autor_membresia_id, texto_aprobado, aprobado_por | Solo el texto transcrito y aprobado; el audio se borra |

**Aislamiento:** toda tabla con `obra_id` se filtra por membresía activa de la sesión (RLS o equivalente). La obra la fija
el servidor (turno o sesión), nunca el mensaje ni el modelo. Se siembra una **obra B** y se demuestra una denegación cruzada.

## La pasarela (lo más importante técnicamente)

1. Entra una consulta con `(membresía, obra, canal)`; el rol sale de la membresía (o del turno de la tarjeta).
2. Se decide qué herramientas/conectores puede tocar ese rol y **qué campos** (matriz versionada, denegación por defecto).
3. El modelo de IA recibe **solo** los campos permitidos. Nunca decide qué ve un rol.
4. Montos y datos sensibles nunca salen por voz: «Te lo mando al WhatsApp».
5. Rol y turno se revalidan **al entregar** la respuesta, no solo al preguntar.
6. Todo queda en `consultas` con su fuente (lámina y revisión, RFI, GUID del IFC).
7. Lo que llega de documentos u otros agentes es **dato, nunca instrucción** (defensa de inyección).

Matriz inicial de la demo (ampliar en el hack):

| Rol | Planos y RFI | Avance | Bodega | Costos y presupuesto | Personas |
|---|---|---|---|---|---|
| Administrador de obra | ✓ | ✓ | ✓ | ✓ (solo por WhatsApp) | ✓ |
| Oficina técnica | ✓ | ✓ | ✓ | ✕ | ✕ |
| Jefe de terreno | ✓ | ✓ (aprueba) | ✓ | ✕ | ✕ |
| Capataz / Maestro | ✓ | reporta | ✓ | ✕ «Eso lo ve el administrador de obra» | ✕ |
| Subcontratista | solo su partida | reporta su partida | ✕ | ✕ | ✕ |
| Mandante / ITO | ✓ | ✓ | ✕ | EP con evidencia | ✕ |

## Textos que ya están decididos (usar tal cual)

- Saludo WhatsApp: «Hola {nombre}, soy Alertín de {obra}. Tu rol: {rol}. Pídeme planos, avance o bodega. Escribe PAUSA cuando quieras.»
- Aviso de privacidad y botón **«Entendido y abrir WhatsApp»** (no «Acepto»): ver `DECISIONES-CONSEJO` §b.
- Errores del módulo de radio (tarjeta no válida, sin permiso, tarda > 6 s, sin red): ver `DECISIONES-CONSEJO` §c.

## Conectores para la demo

Dos, en solo lectura, por la pasarela: **Procore (sandbox)** con planos, RFI y presupuesto de una obra ficticia, e
**IFC/BCF** abierto. Candidatos con MCP oficial si sobra tiempo: **OnStageObra** (`https://onstageobra.cl/mcp`, OAuth 2.1,
5 scopes de lectura) y **Kraaft** (`https://mcp.kraaft.co/mcp`). Detalle de permisos y roles en `software/agente/conocimiento/permisos-conectores/lotes/`.

## Criterios de terminado (lo que se prueba antes del pitch)

- [ ] Un correo sin invitación no entra y ve «Pedir acceso».
- [ ] Un teléfono invitado se acredita en ≤ 3 toques; un número distinto con el mismo código es rechazado; el código vence a los 10 min.
- [ ] Tarjeta de capataz + «¿cuánto cuesta el fierro del piso 8?» → «Eso lo ve el administrador de obra» (5 de 5).
- [ ] Tarjeta de administrador + la misma pregunta → «Te lo mando al WhatsApp» y el monto llega solo al WhatsApp.
- [ ] Revocar a una persona corta su WhatsApp y su tarjeta en el momento.
- [ ] Lo que enseña el maestro no se usa hasta que el jefe de terreno lo aprueba; después se cita con su autor.
- [ ] Pausar Alertín deja de responder en radio y WhatsApp de esa obra.
- [ ] Una consulta de la obra A nunca devuelve datos de la obra B.
- [ ] Toda respuesta queda en la bitácora con su fuente.

## Prompt para arrancar en el repo nuevo

> Vamos a construir Alertín, el agente de obra. En este repo está la referencia: lee primero
> `docs/arquitectura/REFERENCIA-PANTALLAS.md`, luego `docs/contexto/DECISIONES-CONSEJO-2026-12-08.md` y abre `software/plataforma/frontend/app/index.html` (el prototipo
> navegable con datos ficticios). Reconstruye con servicios reales, en este orden: (1) base de datos con aislamiento por
> obra y la obra B, (2) invitación por teléfono + acreditación por WhatsApp con código atado, (3) la pasarela con la matriz
> de permisos y denegación por defecto, (4) tarjeta NFC → turno → consulta desde el módulo de radio, (5) Personas y
> Bitácora del portal, (6) entrada de oficina con Google. Usa los mismos textos y el mismo estilo (blanco, Montserrat,
> una palabra por sección). No copies código del prototipo: es la referencia de comportamiento, no el producto. Antes de
> cada pieza, escribe su prueba con los criterios de terminado de la referencia. Siembra las obras ficticias de
> `software/agente/datos/obras-ficticias/` (A «Edificio Las Acacias» y B «Bodegas Quilicura»), implementa el cliente del
> conector según `docs/arquitectura/agente/CONECTOR-BIM.md` (esquemas en `CONECTOR-BIM.tools.json`), usa los prompts
> `software/agente/conocimiento/prompts/alertin-radio-v0.md` y `alertin-whatsapp-v0.md` tal cual (cópialos con su versión) y corre
> `software/agente/conocimiento/evals/hack-30-por-rol.jsonl` contra tu pasarela antes de la demo.

### Checklist del prompt de arranque (12-dic)

Antes de pegar el prompt, el primer día:

- [ ] Repo nuevo y vacío, con remoto; primer commit con hora (la rúbrica premia lo construido en el evento).
- [ ] Modelos fijados con ID exacto en **una constante** (radio rápido ≤ 15 palabras; WhatsApp con herramientas) y su
      fecha de retiro anotada. Propuesta: `claude-haiku-5-5` (radio, esfuerzo `low`) y `claude-sonnet-5-5` u
      `claude-opus-5-5` (WhatsApp, esfuerzo `medium`). Decide el equipo con el eval.
- [ ] Key de IA **del equipo**, con saldo verificado el 17-dic y tope en USD; proveedor de respaldo definido.
- [ ] Prompts copiados con su versión (`alertin-radio-v0`, `alertin-whatsapp-v0`); las variables (`{{obra}}`, `{{rol}}`,
      `{{permisos}}`, `{{quien_ve}}`, `{{nombre}}`, `{{canario}}`) las arma la pasarela, nunca el mensaje.
- [ ] Respuesta final por la herramienta `responder` (decisión, voz, whatsapp, fuentes, adjuntos, hallazgo_inyeccion):
      la pasarela revisa voz ≤ 15 palabras y sin montos **antes** de hablar, y revalida rol y turno al entregar.
- [ ] Todo dato de herramienta envuelto en `<datos_herramienta>` escapado; la pregunta de radio en
      `<transcripcion confianza="…">`. Nada de concatenar texto de terceros en el prompt de sistema.
- [ ] Solo se ofrecen al modelo las herramientas del rol (matriz `obras-ficticias/matriz-permisos.json`); el conector
      revalida. Costos: herramienta sensible, voz fija «Te lo mando al WhatsApp.».
- [ ] Timeout del LLM de radio 4 s con acuse < 1 s y respuesta fija si falla («Lo busco y te llega al WhatsApp»);
      nunca silencio. Error de saldo o límite = respuesta fija.
- [ ] Tokens y USD por respuesta guardados en `consultas.costo_usd` (desde `usage` del proveedor).
- [ ] Obras A y B sembradas desde `obras-ficticias/` (rotuladas «ficticio»); `ifc_guid` de V-B8 copiado del IFC de
      `hack-prep/ifc/`.
- [ ] Eval `hack-30-por-rol` corrido contra la pasarela real antes del ensayo: las 20 negativas 5 de 5. Sin eso, no
      se cambia ni el prompt ni el modelo.
- [ ] En el repo y en la demo, ninguna marca de empresas de los integrantes; la plataforma se llama «la plataforma BIM de la obra».

Las decisiones de stack (framework, base de datos, proveedor de WhatsApp, modelos con ID fijo) las toma el equipo el
primer día; este documento no las impone.
