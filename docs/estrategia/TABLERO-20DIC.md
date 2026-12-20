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
| T2 pitch y landing | `software/landing/**`, `docs/estrategia/{GUION-5MIN,PITCH,DEMO}.md`, video | `rodrigo/t2-pitch` | — | por partir |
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

## PR abiertos de antes

| PR | Qué | Decisión |
|---|---|---|
| #54 `rodrigo/plataforma-v2` | monitor tipo chat, radio 3D, conectores, propuestas, onboarding QR | en revisión (T0) |
| #46 `rodrigo/llamada-reintentos` | reintentos de la llamada de alerta + WhatsApp | en revisión (T0) |

## Bitácora

### T0
- 01:45 Worktree `alertin-t0-integrador` desde `origin/dev` (b315098). Tablero y contrato v0.

### T1

### T2

### T3

### Vicente
