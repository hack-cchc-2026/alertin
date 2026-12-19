# CONTEXTO · plataforma de Alertín (19-dic-2026)

Verdad corta para programar `software/plataforma/` (app web y Supabase). Las reglas generales están en `CLAUDE.md` de la raíz.
Cada hecho lleva `[alias:línea «ancla»]` (alias: `ALIAS` en `ctx.py`) que `python3 docs/contexto/rag/ctx.py verificar plataforma` comprueba. `[I]` = inferencia sin verificar.

## Alcance
- Solo `software/plataforma/` y contexto; firmware, hardware y agente se leen, no se editan [contrib:14 «Trabaja solo dentro de tu carpeta»].
- La plataforma no habla con el módulo ni el puente: el servidor del agente escribe la bitácora y la app la lee con la sesión [plr:33 «escribe** la bitácora»] [plr:34 «solo lee** con la sesión»].
- No hay proyecto Supabase creado [bkr:4 «Todavía no hay proyecto Supabase creado»] y el servidor del agente no llama a Supabase (sin coincidencias en `servidor/src`, 19-dic) [I].
- La llave de servidor nunca va en la app ni en `NEXT_PUBLIC_*` [bkr:28 «Nunca** en la app web»]. Del oyente solo se guarda el tramo transcrito [esq:190 «nunca el audio del canal»].

## Base de datos (Supabase)
- RLS activado y forzado en todas las tablas; `anon` no lee nada [rls:107 «force row level security»].
- La bitácora (`eventos_modulo`, `consultas`, `alertas_canal`, `acciones`, `turnos`) no tiene policy de escritura: la inserta el servidor [rls:8 «4. La bitácora (eventos_modulo»].
- `eventos_modulo.tipo`: `hola`, `tarjeta`, `boton`, `estado`, `error`, `audio_fin` [esq:149 «'hola','tarjeta','boton','estado','error','audio_fin'»]. UID: hex mayúscula, 6 a 20 caracteres [esq:118 «{6,20}»].
- `dispositivos.id` es llave primaria global: un id solo existe en una obra [esq:106 «text primary key»]. Los eventos apuntan a `(obra_id, dispositivo_id)` [esq:138 «foreign key (obra_id, dispositivo_id)»].
- El uso de módulos (quién pasó qué tarjeta y cuándo) es dato personal: lo ven GP, AO, ADM, PR y JT [rls:71 «'GP','AO','ADM','PR','JT'»]. Las alertas C0 las ve toda membresía activa [rls:163 «"alertas: toda la obra"»].
- Una propuesta se decide solo con la RPC `decidir_propuesta` [rls:182 «function public.decidir_propuesta»]. Realtime publica 5 tablas [rls:263 «alter publication supabase_realtime add table»].
- Pruebas en memoria (PGlite): `cd software/plataforma/backend && npm test` [bkr:15 «43 pruebas de aislamiento»]. La semilla es generada [bkr:13 «No se edita a mano»].
- `personas.json` trae la obra CCHC y la semilla versionada no; RAD-2 solo existe en la obra A [I].

## App web (Next 16)
- Vercel, Root Directory `software/plataforma/app`; sin variables corre en modo ejemplo [apr:44 «Root Directory = `software/plataforma/app`»] [apr:25 «MODO EJEMPLO»]. Lee con la sesión, sin llave de servidor [apr:30 «La app **no usa ni necesita** la llave de servidor»].
- El monitor guarda 40 eventos y escucha `postgres_changes` por obra [mon:22 «const MAX = 40»] [mon:56 «postgres_changes»].
- Hoy espera `bateria_mv` y muestra el UID completo; la placa no mide batería [mon:27 «bateria_mv»] [mon:137 «UID {ultimaTarjeta.uid}»] [I].

## Contrato con el agente (solo lectura)
- `POST /modulo/evento` recibe `hola`, `estado`, `error`, `tarjeta`, `boton`, `audio_fin`, `consulta` [mod:36 «case 'hola'»] [mod:41 «case 'error'»].
- El módulo se identifica por el texto `modulo` del evento, sin lista que lo valide [mod:34 «const modulo = String(ev.modulo»] [I]. `RAD-2` es el id de la placa, fijo en el firmware, sin relación con la tarjeta [I].
- Turno de 30 min; sin turno: «Pasa tu tarjeta primero.» [mod:7 «const TURNO_MS»] [mod:66 «Pasa tu tarjeta primero.»].
- `OBRA_DEMO=CCHC` mueve las tarjetas de la obra A a Sede CChC con el mismo cargo [adat:29 «export const obraDemo»].
- El protocolo v1 (`estado`: `maquina`, `heap`, `uptime_s`, `wifi_rssi`) está en el PR #26 de `vicente/firmware`; `dev` tiene el v0 [I].

## Demo y abierto
- Se proyecta 5 s el monitor del módulo [demo:23 «Monitor del módulo»]. Respaldo: monitor del puente en 127.0.0.1:8791 [I].
- En construcción en `vicente/plataforma`: `estado_modulo`, `registrar_evento_modulo` (`0003_modulo.sql`) y `/franja` [I]. Después: `/alertas`, retención de 30 días y Broadcast [I].
