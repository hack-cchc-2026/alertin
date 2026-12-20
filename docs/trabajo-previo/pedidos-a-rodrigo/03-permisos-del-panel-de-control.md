# 3 · Quién puede configurar el módulo y mandarle órdenes

**Es una decisión tuya, no una tarea mecánica.** Por eso va separada de la [tarea 2](02-servidor-del-modulo-en-la-nube.md).

**Depende de:** la [tarea 1](01-revisar-y-mezclar-pr.md).

## Cómo está hoy

El panel `/firmware` y sus rutas (`/firmware/api/*`, incluidas las dos nuevas de control) las protege `esLocal()` en `src/servidor.mjs`:
- desde el PC (loopback, sin cabeceras de proxy) → pasa;
- en la nube → siempre hace falta `DEMO_TOKEN` (cabecera `x-alertin-token`, o `?token=` solo para abrir la página).

Es una sola llave para todo el panel. **No hay cargos.** Quien abre el panel puede cambiar el volumen y mandar `reiniciar`.

## Qué órdenes existen y qué pueden hacer (para que decidas)

| Acción | Efecto | Riesgo |
|---|---|---|
| `led`, `sonido`, `ping` | LED, pitido, adelantar el reporte | Molestia, ninguno más |
| Volumen (0–60 %) | Cambia el volumen del parlante | Bajarlo a 0 deja al módulo mudo; el tope de 60 protege el oído y el parlante |
| Plazo de reinicio (30–600 s) | Cuánto espera sin servidor antes de reiniciar | Un plazo largo tarda en recuperarse; uno corto reinicia más seguido |
| `reiniciar` | Reinicia la placa **solo en reposo** | Si alguien lo manda en cada intento, el módulo no se queda quieto (hay un tope de 6 órdenes por minuto) |

Ninguna cambia la obra, transmite por radio ni toca datos de personas.

## Decisiones que necesito de ti

1. **¿Basta con `DEMO_TOKEN` para el hackathon?** Si sí, no hay nada que cambiar y esta tarea se cierra.
2. **¿Y después?** Tu `docs/arquitectura/PERMISOS.md` ya reparte por cargo (AO = administrador de obra, JT = jefe de terreno, PR = prevencionista, GP, ADM…). Propuesta mía, para que la corrijas:
   - `ping`, `led`, `sonido` y ver estado: cualquier persona con sesión de la obra.
   - Volumen, plazo y `reiniciar`: solo Administrador de obra y Jefe de terreno.
   - Ningún cargo puede cambiar `MODULOS_TOKENS` ni las tarjetas desde el panel (eso es de quien despliega).
3. **¿Quedan registradas las órdenes con persona?** Hoy el campo `quien` dice `panel`. Con sesión, debería decir quién. La bitácora es **de la obra, no un ranking de personas** (regla 15): propongo guardar el cargo y la hora, no armar métricas por persona.
4. **Una obra por módulo.** Hoy `RAD-2` existe en la obra A y en CCHC en el esquema de Supabase. Define qué obra manda sobre qué módulo cuando haya login.

## Qué hago yo después

- Si decides (1) = «basta el token»: nada.
- Si decides (2): cambio `control.mjs` para recibir el cargo y rechazar con 403 lo que no corresponda, con pruebas. Necesito saber **cómo me llega la sesión** al servidor del agente (cabecera, cookie, JWT de Supabase).
