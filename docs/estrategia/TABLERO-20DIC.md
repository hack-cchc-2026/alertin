# Tablero · domingo 20-dic-2026 (demo del Hack CChC)

Una línea por cambio, con hora. Cada terminal edita **solo su fila y su sección de bitácora** (así no hay conflictos).
Reglas completas: prompt común de las terminales (fuera del repo) y [`CLAUDE.md`](../../CLAUDE.md).

## Hora del pitch y congelamiento

- Pitch: **por confirmar (Rodrigo)**.
- Congelamiento de `main`: 90 min antes del pitch. Después solo entran arreglos de demo con OK de Rodrigo.

## Quién hace qué

| Terminal | Dueño de (carpetas) | Rama | PR | Estado |
|---|---|---|---|---|
| T0 integrador y vigía | este tablero, `docs/arquitectura/CONTRATO-EVENTOS.md`, `software/vigia/`, merges `dev → main`, deploys | `rodrigo/t0-integrador` | — | trabajando |
| T1 un solo agente | `software/agente/**`, `software/telefono/**`, ElevenLabs, Twilio | `rodrigo/t1-cerebro-unico` | — | por partir |
| T2 pitch y landing | `software/landing/**`, `docs/estrategia/{GUION-5MIN,PITCH,DEMO}.md`, video | `rodrigo/t2-pitch` | — | trabajando |
| T3 app | `software/plataforma/**` | `rodrigo/t3-app` | — | por partir |
| Vicente (su PC) | `firmware/**`, `hardware/**` | `vicente/firmware` | — | módulo por HTTPS |

Flujo: rama propia → PR a `dev` → **solo T0** mezcla `dev → main` y despliega (con OK de Rodrigo).
Contrato congelado: `/firmware/api/*` y `/modulo/*` (los usa el módulo de Vicente). No se renombran ni cambian de forma.

## Pedidos entre terminales

| Hora | De → para | Pedido | Estado |
|---|---|---|---|
| 01:50 | T0 → T1 | Implementar `GET /eventos` según el contrato (§3) y escribir cada evento en el almacén al momento | abierto |
| 01:50 | T0 → T3 | Resumen lee `/eventos` + `/monitor.json` y organigrama `/firmware/api/activos` (contrato §4) | abierto |
| 01:50 | T3 → T2 | URL exacta del Resumen para el botón «Entrar a la plataforma» (hoy va a `/onboarding`) | abierto |
| 02:25 | T2 → T1 | **D2 Gmail real (decisión de Rodrigo 02:20):** OAuth de Gmail de Martín (pedírselo con el paso exacto) + borrador con la lámina anotada **adjunta** (hoy `herramientas/correo.mjs:52-64` es text/plain sin adjunto y queda como .eml) | abierto |
| 02:25 | T2 → T1 | El aviso «borrador listo» al administrador llega al chat de Martín: usar `respuestaEntrante.exit` en `agente.mjs:382` y quitar «de demo» del texto (`agente.mjs:377`) | abierto |
| 02:25 | T2 → T1 | **D3 = Vicho reporta con tarjeta y botón (decisión de Rodrigo):** la llamada hoy dice «alerta en reportada por operador de grúa desde el módulo» y agrega «gente bajo carga suspendida» por «pendulando» (`voz.mjs:62-65`, `clasificar.mjs:42`). Frase de Vicho: «Alertín, hay viento, la carga está pendulando» | abierto |
| 02:25 | T2 → T1 | D1 desde radio pierde la lámina para la anotación por WhatsApp (memoria por teléfono ficticio, `conectores/memoria.mjs:12` + `pasarela.mjs:33`). Si no se arregla, D1 va entera por WhatsApp | abierto |
| 02:25 | T2 → T1 | «↺ Reiniciar» no limpia turnos del almacén, propuestas de alerta, anotaciones ni avisos de RAD-4 (`servidor.mjs:185-194`) | abierto |
| 02:25 | T2 → T1 | Control remoto `/firmware#control`: escenas 1-4 iguales a las demos del guion v6 (hoy esc. 1 = Rosa, esc. 3 = Fabián, 3b no está) | abierto |
| 02:25 | T2 → T3 | `app.alertin.cl/api/activos` responde sin sesión; el tablero proyecta «Viento 42 km/h» (`lib/demo/obra.ts:250`), que el pitch no puede decir | abierto |

## PR abiertos de antes

| PR | Qué | Decisión |
|---|---|---|
| #54 `rodrigo/plataforma-v2` | monitor tipo chat, radio 3D, conectores, propuestas, onboarding QR | **se parte** (auditor, 01:55). T1 rescata el commit `74b8d1b` (`conversaciones.mjs` + ganchos + ruta; base de `/eventos`). T3 rescata `MonitorChat`, `lib/chat.ts`, `api/conversaciones`, `ConsolaConectores` + catálogo y logos. No se rescata: `Radio3D` (abre la CSP, +1,7 MB), onboarding/QR, `Encabezado`/`MarcoDemo` (quitan el rótulo «datos ficticios»). T0 cierra #54 cuando T1 y T3 avisen. |
| #46 `rodrigo/llamada-reintentos` | reintentos de la llamada de alerta + WhatsApp | **entra tal cual** (sin conflictos, conserva `sesion=sin_sesion`, 5/5 pruebas). T1 lo mezcla a dev **antes** de tocar `voz.mjs`. Decidir si hoy baja `MAX_INTENTOS_OCUPADO` a 2 (hoy suena hasta 4 veces en ~20 s). |

## Bitácora

### T0
- 01:45 Worktree `alertin-t0-integrador` desde `origin/dev` (b315098). Tablero y contrato v0 (PR #80, en dev).
- 01:55 Revisión de #46 y #54 (arriba). Vigía `software/vigia/` primera pasada: ver `MONITOR-Y-RESPALDO.md`.
- 01:55 **Para T1:** el monitor pinta verde el motor aunque cae a reglas; WhatsApp falló 1 vez con 63019 (adjunto); 1 conversación de voz fallida a las 00:40 (ya corregida).
- 01:55 **Para Rodrigo:** créditos de ElevenLabs al 85 % (quedan ~20.800 caracteres; reinicia el 21-dic).

### T1

### T2
- 02:25 Worktree `alertin-t2-pitch` (`rodrigo/t2-pitch`). Auditoría Fable 5.2 de la demo: [`FALLAS-DEMO-20DIC.md`](FALLAS-DEMO-20DIC.md). D1-D3 no corren con las frases del guion v5.2; D4 sí. Decisiones de Rodrigo: D3 con botón, D2 con Gmail real.

### T3

### Vicente
