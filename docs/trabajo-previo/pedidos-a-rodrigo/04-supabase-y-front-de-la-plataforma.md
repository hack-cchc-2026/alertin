# 4 · Supabase y el front de la plataforma

**Para qué:** que el estado del módulo, sus eventos y (después) el control se vean en la plataforma web de la obra, y no solo en el panel `/firmware` del agente.
Es una **cadena**: cada paso depende del anterior, por eso va en un solo archivo.

**No bloquea nada de las otras tareas.** El módulo funciona con el servidor del agente sin Supabase. **Depende de:** nada para empezar (los pasos 1–3); el paso 5 depende de la [tarea 1](01-revisar-y-mezclar-pr.md).

## Qué hay hecho (lo dejé listo en el PR #27, ya mezclado)

- `software/plataforma/backend/supabase/migrations/0001_esquema.sql`, `0002_rls.sql` y **`0003_modulo.sql`**: tablas del módulo (`dispositivos`, `estado_modulo`, `eventos_modulo`) y la función
  **`registrar_evento_modulo(...)`**, ejecutable solo por `service_role`. Una sola puerta de entrada: el UID se guarda enmascarado, no se guarda audio y los duplicados se ignoran.
- Pruebas en `backend/pruebas/` (RLS con PGlite, sin Supabase real).
- El monitor y la vista `/franja` de la app (`software/plataforma/app`).
- Lo que **no** pude verificar: Realtime y RLS contra un Supabase real. Lo dice el README del backend.

## Qué necesito de ti, en orden

1. **Crear el proyecto Supabase** en la organización del equipo Alertín (no en la de una empresa), región São Paulo. Pasos exactos en `backend/README.md`, sección «Crear el proyecto en Supabase».
2. **Aplicar las migraciones 0001, 0002 y 0003** y la semilla (`supabase/seed.sql`; está generada, no se edita a mano).
3. **Cargar las variables** (valores **por privado**, nunca al repo): `NEXT_PUBLIC_SUPABASE_URL` y la llave pública en la app de Vercel; la llave de servicio **solo** en el servidor del agente, jamás en la app.
4. **Llamar a `registrar_evento_modulo` desde `src/modulo.mjs`** sin bloquear la respuesta al módulo (regla 13: acuse en menos de 1 s). Ejemplo de llamada en `0003_modulo.sql` línea 125 y en el README del backend.
   La obra viene de `OBRA_DEMO` (o `A`), el cargo de la membresía y `permitido` de la pasarela. **El cargo lo fija el servidor**, nunca el mensaje (regla 3).
5. **Decidir dónde vive la sección Control** (esto es lo que más te necesito):
   - **Opción A, la dejo en `/firmware`** (agente). Ya existe y funciona. La plataforma web solo muestra estado.
   - **Opción B, la llevamos a la app Next** (`software/plataforma/app`), con las mismas dos rutas (`POST /firmware/api/config` y `/comando`) detrás. Es lo que Vicente describió como «la plataforma web es el único punto de contacto».
   Mi propuesta: **A para el hackathon, B después**, porque B necesita login (tarea 3) y la sesión de Supabase.
   Si eliges B, dime qué parte del front puedo escribir yo (componentes en `app/src/components/`) y cuál prefieres tú.

## Un pedido concreto sobre el diseño

El módulo no escribe en Supabase: **escribe el agente**. Mantén eso. La placa no lleva llaves de Supabase.

## Criterio de éxito

Pasa una tarjeta en el módulo → en unos segundos aparece en el monitor de la app (Realtime) con el UID enmascarado `****XX`. 1.000 reportes de estado dejan una sola fila.

## Qué hago yo

Con el proyecto creado puedo correr las pruebas de RLS contra el proyecto real (si me das una URL y una llave de **prueba**, por privado) y ajustar lo que falle. Mientras no exista, no lo toco.
