# CONTEXTO · plataforma de Alertín (19-dic-2026)

Verdad corta para programar `software/plataforma/` (app web y Supabase). Las reglas generales están en `CLAUDE.md` de la raíz.
Cada hecho lleva `[alias:línea «ancla»]` (alias: `ALIAS` en `ctx.py`) que `python3 docs/contexto/rag/ctx.py verificar plataforma` comprueba. `[I]` = inferencia sin verificar.

## Alcance
- Solo `software/plataforma/` y contexto; firmware, hardware y agente se leen, no se editan [contrib:14 «Trabaja solo dentro de tu carpeta»].
- La plataforma no habla con el módulo ni el puente: el servidor del agente escribe la bitácora y la app la lee con la sesión [plr:33 «escribe** la bitácora»] [plr:34 «solo lee** con la sesión»].
- No hay proyecto Supabase creado [bkr:4 «Todavía no hay proyecto Supabase creado»] y el servidor del agente no llama a Supabase (sin coincidencias en `servidor/src`, 19-dic) [I].
- La llave de servidor nunca va en la app ni en `NEXT_PUBLIC_*` [bkr:29 «Nunca** en la app web»]. Del oyente solo se guarda el tramo transcrito [esq:190 «nunca el audio del canal»].

## Base de datos (Supabase)
- RLS activado y forzado en todas las tablas; `anon` no lee nada [rls:107 «force row level security»].
- La bitácora (`eventos_modulo`, `consultas`, `alertas_canal`, `acciones`, `turnos`) no tiene policy de escritura: la inserta el servidor [rls:8 «4. La bitácora (eventos_modulo»].
- `eventos_modulo` es el libro (solo hechos: `hola`, `tarjeta`, `boton`, `error`, `audio_fin`); el `estado` va a `estado_modulo`, una fila por módulo [m3:59 «'hola','tarjeta','boton','error','audio_fin'»] [m3:71 «create table public.estado_modulo»]. El UID se guarda enmascarado `****XX` [m3:62 «eventos_modulo_uid_enmascarado»].
- Puerta única `registrar_evento_modulo`; `service_role` ya no inserta a mano en la bitácora [m3:129 «function public.registrar_evento_modulo»] [m3:250 «revoke insert, update, delete, truncate on public.eventos_modulo»]. Ignora `evento_id` repetido y estados viejos [m3:191 «on conflict (evento_id) do nothing»] [m3:221 «v_cuando >= e.ocurrido_en»].
- `dispositivos` tiene llave `(obra_id, id)`: RAD-2 existe en A y CCHC [m3:32 «add primary key (obra_id, id)»].
- El uso de módulos (quién pasó qué tarjeta y cuándo) es dato personal: lo ven GP, AO, ADM, PR y JT [rls:71 «'GP','AO','ADM','PR','JT'»]. Las alertas C0 las ve toda membresía activa [rls:163 «"alertas: toda la obra"»].
- Una propuesta se decide solo con la RPC `decidir_propuesta` [rls:182 «function public.decidir_propuesta»]. Realtime publica 5 tablas y 0003 suma `estado_modulo` [rls:263 «alter publication supabase_realtime add table»] [m3:261 «add table public.estado_modulo»].
- Pruebas en memoria (PGlite): `cd software/plataforma/backend && npm test` [bkr:16 «88 pruebas de aislamiento»]. La semilla es generada [bkr:14 «No se edita a mano»].
- La semilla generada ya trae la obra CCHC y copia los módulos de A en ella [sem:185 «'obra_id': 'CCHC'»].

## App web (Next 16)
- Vercel, Root Directory `software/plataforma/app`; sin variables corre en modo ejemplo [apr:62 «Root Directory = `software/plataforma/app`»] [apr:38 «MODO EJEMPLO»]. Lee con la sesión, sin llave de servidor [apr:43 «La app **no usa ni necesita** la llave de servidor»].
- Menú de 3 módulos (Rodrigo, 20-dic): Resumen `/`, Organigrama y Conectores; el resto sigue vivo fuera del menú. Resumen: `/api/resumen` (1 s) y `/api/salud` (30 s) según `CONTRATO-EVENTOS.md` [I]. `/franja` usa `useModulo` [umo:23 «export function useModulo»].
- «En línea» se calcula: más de 15 s sin señal = sin señal; meta de latencia < 1 s [mdl:6 «LIMITE_SIN_SENAL_MS = 15_000»] [mdl:8 «META_LATENCIA_MS = 1_000»]. Lo no medido dice «sin medir»; la placa no mide batería [I].

## Contrato con el agente (solo lectura)
- `POST /modulo/evento` recibe `hola`, `estado`, `error`, `tarjeta`, `boton`, `audio_fin`, `consulta` [mod:90 «case 'hola'»] [mod:97 «case 'error'»].
- El módulo se identifica por el texto `modulo` del evento, sin lista que lo valide [mod:88 «const modulo = String(ev.modulo»] [I]. `RAD-2` es el id de la placa, fijo en el firmware, sin relación con la tarjeta [I].
- Turno de 30 min; sin turno: «Pasa tu tarjeta primero.» [mod:13 «const TURNO_MS»] [mod:127 «Pasa tu tarjeta primero.»].
- `OBRA_DEMO=CCHC` mueve las tarjetas de la obra A a Sede CChC con el mismo cargo [adat:29 «export const obraDemo»].
- El protocolo v1 (`estado`: `maquina`, `heap`, `uptime_s`, `wifi_rssi`) está en el PR #26 de `vicente/firmware`; `dev` tiene el v0 [I]. El puente manda el UID como alias ficticio o `SIN-ALIAS`, y aún no manda `latencia_tarjeta_ms` ni `capturas` [I].

## Demo y abierto
- Se proyecta 5 s el monitor del módulo [demo:26 «Monitor del módulo»]. Respaldo: monitor del puente [I].
- Falta: crear el proyecto Supabase y que el agente llame `registrar_evento_modulo` (hoy nadie escribe en la base) [I]. Realtime y RLS no se probaron contra un Supabase real [I].
