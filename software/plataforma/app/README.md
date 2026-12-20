# App web de la plataforma · Next.js (código del evento)

**La llevan:** Rodrigo y Vicente · **Escrita el 18-dic-2026 en el Hack** (ver la hora de cada commit).

| Ruta | Qué muestra |
|---|---|
| `/` | **Monitor en vivo**: cargo de la última tarjeta, estado de cada módulo (conexión, qué está haciendo, latencia tarjeta → cargo, fallas), bitácora del módulo, consultas y alertas del oyente de canal, con Supabase Realtime |
| `/franja` | **Vista para proyectar**: cargo en grande, qué hace el módulo (reposo, escuchando, esperando respuesta, hablando) y si hay señal. Todo lo demás está en `/` |
| `/bitacora` | Consultas con su decisión, clase, herramienta, fuente y costo; acciones (WhatsApp, llamada, borrador de correo) |
| `/propuestas` | Lo reportado con REPORTE, con **Aprobar / Rechazar** (decide la base, no el navegador) |
| `/conectores` | La consola de conectores estática de [`../frontend/`](../frontend/) (trabajo previo), servida **tal cual** |
| `/organigrama` | Organigrama de la obra demo (CCHC): cargo, radio, permisos, canales y software de cada persona; ficha lateral al hacer clic. Datos de ejemplo |
| `/comunicaciones` | Lo hablado hoy por canal, resumen cada 2 h y registro de acciones de Alertín (filtrable). Datos de ejemplo |
| `/dispositivos` | Radios activas, señal, batería «sin medir», tabla de radios por persona y los módulos reales (pizarra) |
| `/asistencia` | Asistencia de hoy por tarjeta (ejemplo) y cómo la consulta el agente |
| `/automatizaciones` | Resumen cada 2 h, alerta por palabra clave, viento, plano nuevo (interruptores que no se guardan) |
| `/conectores-obra` | Drive, Gmail, Calendar, plataforma de planos, asistencia y WhatsApp: quién los usa y con qué permiso |
| `/onboarding` | Pública. Crear cuenta: Google → WhatsApp, cargo y obra → consentimiento (7 puntos) → primer mensaje de Alertín. No envía nada |
| `/api/asistencia` | `GET ?obra=CCHC&persona=<nombre o cargo>` con `Authorization: Bearer $ALERTIN_ASISTENCIA_TOKEN`. Una persona por consulta |
| `/entrar` | Login de oficina con Google (Supabase Auth). Terreno no entra aquí: usa la tarjeta o WhatsApp |

Con varias obras, `?obra=B` cambia de obra (solo las que RLS te deja ver).

**«Vista de demo como…»** (selector del encabezado): simula qué menú y qué datos ve cada cargo (administrador, jefe de terreno,
prevención, capataz, operador de grúa). Es una cookie de preferencia, **no control de acceso**: con Supabase, lo que cada
persona ve lo sigue decidiendo la base con su sesión.

## Correr

```bash
cd software/plataforma/app
npm install
npm run dev          # http://localhost:3000
npm run build        # lo mismo que corre Vercel
```

**Sin Supabase configurado la app no se bloquea:** corre en **modo ejemplo**, con los datos ficticios de la semilla y
una franja amarilla que dice «MODO EJEMPLO». En el monitor aparece «Simular tarjeta (ejemplo)» para ensayar sin módulo.
Aprobar o rechazar en modo ejemplo no se guarda.

**Con Supabase:** copia `.env.example` a `.env.local` y completa `NEXT_PUBLIC_SUPABASE_URL` y
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Toda página pide sesión y lee con **la sesión del usuario**: la base (RLS) decide
qué ve cada cargo. La app **no usa ni necesita** la llave de servidor.

## Cómo se arma

- `src/lib/datos.ts`: todas las lecturas. Con Supabase usa la sesión; sin Supabase, `src/lib/ejemplo.ts`.
- `src/proxy.ts`: refresca la sesión y manda a `/entrar` a quien no la tiene (Next 16 renombró `middleware` a `proxy`).
- `src/lib/useModulo.ts`: la suscripción Realtime del módulo que comparten `/` y `/franja` (`eventos_modulo` y `estado_modulo`).
  Al volver una conexión caída vuelve a leer lo vigente. En modo ejemplo simula el latido y el ciclo de una tarjeta.
- `src/lib/modulo.ts`: funciones puras (describir un evento, «conectado», semáforo de latencia, fallas por pieza). Tienen
  pruebas: `npm test` (Node 20.9 o más; sin paquetes nuevos).
- `src/components/Monitor.tsx` y `Franja.tsx`: las dos vistas. `EstadoModulos.tsx`: la tarjeta de cada módulo.
- `Monitor.tsx` además se suscribe a `consultas` y `alertas_canal` de la obra.
- `scripts/copiar-conectores.mjs`: copia `../frontend/index.html` y `../frontend/logos/` a `public/conectores/` antes
  de `dev` y `build`. La copia no se versiona.
- `next.config.ts`: cabeceras de seguridad y CSP; `/conectores` conserva la CSP de su propio `vercel.json`.

## Vercel (lo hace Rodrigo)

1. Proyecto nuevo en Vercel, en la cuenta **del equipo**, conectado a `hack-cchc-2026/alertin`.
2. **Root Directory = `software/plataforma/app`** (Settings → Build and Deployment). El framework se detecta solo
   (`vercel.json` lo fija en `nextjs`).
3. Dejar activado **«Include files outside the Root Directory in the Build Step»**: la copia de la consola lee
   `../frontend/`. Si se apaga, `/conectores` queda vacío (el build avisa y sigue).
4. Variables (Production y Preview): `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; para los módulos
   de cintura, `ALERTIN_AGENTE_URL` y `ALERTIN_MONITOR_TOKEN` (solo servidor; cambiar la URL pide redesplegar).
5. Agregar la URL de Vercel en Supabase → Authentication → URL Configuration (ver [`../backend/README.md`](../backend/README.md)).

## Módulos de cintura en Dispositivos (cómo se conecta)

1. El módulo manda telemetría cada 1 s al servidor del agente (`software/agente`, `/modulo/telemetria`, con su token).
2. La app lee, **desde el servidor** y con timeout de 3 s, `GET {ALERTIN_AGENTE_URL}/firmware/api/modulos` con la cabecera
   `x-alertin-token: {ALERTIN_MONITOR_TOKEN}` → `[{modulo, en_linea, ultima_senal, version_firmware, estado_version, wifi_rssi, maquina}]`.
3. `/dispositivos` muestra una tarjeta por módulo; «Abrir monitor» lleva a `/dispositivos/RAD-2`, que incrusta
   `{AGENTE}/firmware?vista=monitor&modulo=RAD-2&token=…` (y el esquema en `/firmware/esquema`). La CSP permite ese origen.
4. El token de monitor es de **solo lectura** (el agente rechaza escrituras con él) y solo llega a los cargos que ven Dispositivos.
5. Sin las dos variables o sin respuesta del agente: «Ningún módulo conectado todavía», nunca un error. Código:
   `src/lib/modulos-cintura.ts` (puro, con pruebas), `src/lib/agente-servidor.ts`, `src/components/ModulosCintura.tsx`.

## Cómo se lee el módulo (qué muestra y qué no)

- **Dos tablas.** `estado_modulo` es la pizarra (una fila por módulo, cómo está ahora) y `eventos_modulo` es el libro (solo
  hechos: tarjeta, botón, error…). El estado periódico no llena la lista de eventos, así que la última tarjeta no se pierde.
- **«En línea» se calcula.** Si pasan más de 15 s desde la última señal (`visto_en`), la tarjeta dice «Sin señal» y la
  máquina deja de mostrarse como si estuviera viva. El reloj es el del servidor de la app, no el del navegador.
- **Lo que no se sabe dice «sin medir».** La placa no mide batería. La latencia tarjeta → cargo y las consultas captadas
  las suma el puente cuando puede; si no llegan, se muestra «sin medir», nunca 0.
- **«Sin fallas reportadas», no «funciona».** El módulo reporta errores, no su salud: una pieza sin error no está
  confirmada como sana.
- **El UID llega enmascarado** (`****7F`). La base nunca guarda el completo.
- **Pendiente de verificar con un Supabase real** (todavía no existe el proyecto): Realtime sobre `estado_modulo`, que las
  filas lleguen filtradas por RLS y que la relectura al reconectar funcione. Con los datos de ejemplo sí se probó el ciclo
  completo en el navegador.
