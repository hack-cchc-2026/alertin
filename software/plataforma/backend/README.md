# Backend de la plataforma · Supabase

**Lo lleva:** Rodrigo, con Vicente · **Estado (18-dic):** esquema, permisos y semilla listos y probados en memoria.
**Todavía no hay proyecto Supabase creado**: los pasos para crearlo están abajo.

Todo lo que hay aquí es **ficticio** (obras A «Edificio Las Acacias» y B «Bodegas Quilicura», personas, teléfonos
`+56 9 5555 …` de prueba). Nada de llaves en el repo.

| Archivo | Qué es |
|---|---|
| `supabase/migrations/0001_esquema.sql` | Tablas: catálogos (cargos N1-N5, clases C0-C5, matriz), obras, personas, membresías, tarjetas, turnos y la bitácora en vivo |
| `supabase/migrations/0002_rls.sql` | Permisos por sesión (RLS) con denegación por defecto, RPC `decidir_propuesta`, enlace Google → persona, Realtime |
| `supabase/seed.sql` | Semilla **generada**. No se edita a mano |
| `scripts/generar_seed.py` | Arma `seed.sql` desde [`docs/arquitectura/PERMISOS.md`](../../../docs/arquitectura/PERMISOS.md) §2 y [`software/agente/datos/obras-ficticias/`](../../agente/datos/obras-ficticias/) |
| `pruebas/rls.test.mjs` | 43 pruebas de aislamiento y permisos en Postgres en memoria (PGlite). Nunca contra una base real |

## Cómo se protege

1. **Aislamiento por obra.** Toda tabla de dominio lleva `obra_id`. Las relaciones usan llaves foráneas compuestas
   `(obra_id, x_id)`: una consulta de la obra B no puede apuntar a una membresía de la obra A, ni siquiera escribiendo
   con la llave de servidor.
2. **Sesión → persona → membresía activa.** `auth.uid()` se cruza con `personas.user_id` y con las membresías en estado
   `activa`. Una membresía invitada o revocada no ve nada. Las funciones que lo resuelven viven en el schema `app`
   (no lo expone la API) y son `security definer` con `search_path` fijo.
3. **Denegación por defecto.** RLS activado **y forzado** en todas las tablas; `anon` no lee nada.
4. **La bitácora la escribe solo el servidor.** `eventos_modulo`, `consultas`, `alertas_canal`, `acciones` y `turnos`
   no tienen policy de escritura: las inserta el servidor del agente (`software/agente`) con su **llave de servidor**
   (`service_role` o `sb_secret_…`), que vive solo en el `.env.local` del notebook de la demo. **Nunca** en la app web,
   nunca en una variable `NEXT_PUBLIC_*`, nunca en el repo.
5. **La bitácora respeta la matriz.** Una consulta se ve si tu cargo puede ver ese tipo de dato (tabla
   `permisos_tipo`, la misma que usa la pasarela): el capataz no ve la pregunta de costos del administrador, pero sí la
   suya. Seguridad (C0) la ve toda membresía activa. El uso de los módulos (quién pasó qué tarjeta y cuándo) es dato
   personal: lo ven GP, AO, ADM, PR y JT.
6. **Alertín propone; una persona decide.** Nadie edita `propuestas`: se decide con `select decidir_propuesta(id, true|false)`,
   que revisa en la base que tu cargo sea el que aprueba (o AO), que la obra no esté pausada y que no se haya decidido antes.
   Guarda quién y cuándo.

## Tablas

```mermaid
erDiagram
    EMPRESAS ||--o{ OBRAS : construye
    OBRAS ||--o{ MEMBRESIAS : agrupa
    PERSONAS ||--o{ MEMBRESIAS : tiene
    PERSONAS ||--|| PERSONAS_CONTACTO : "contacto aparte"
    CARGOS ||--o{ MEMBRESIAS : define
    CARGOS ||--o{ PERMISOS_CLASE : "cargo x clase"
    CLASES_INFORMACION ||--o{ PERMISOS_CLASE : ""
    CLASES_INFORMACION ||--o{ TIPOS_DATO : agrupa
    TIPOS_DATO ||--o{ PERMISOS_TIPO : "tipo x cargo (manda)"
    CARGOS ||--o{ PERMISOS_TIPO : ""
    OBRAS ||--o{ DISPOSITIVOS : usa
    MEMBRESIAS ||--o{ TARJETAS : porta
    TARJETAS ||--o{ TURNOS : abre
    DISPOSITIVOS ||--o{ TURNOS : aloja
    DISPOSITIVOS ||--o{ EVENTOS_MODULO : manda
    MEMBRESIAS ||--o{ CONSULTAS : pregunta
    TURNOS ||--o{ CONSULTAS : ""
    OBRAS ||--o{ ALERTAS_CANAL : "oyente de canal"
    CONSULTAS ||--o{ ACCIONES : dispara
    ALERTAS_CANAL ||--o{ ACCIONES : dispara
    MEMBRESIAS ||--o{ PROPUESTAS : "crea (REPORTE)"
    MEMBRESIAS ||--o{ PROPUESTAS : "aprueba o rechaza"

    OBRAS {
        text id PK "A, B, C"
        text nombre
        text estado "activa pasada"
        bool pausada
    }
    PERSONAS {
        text id PK "P01..."
        text nombre
        uuid user_id "auth.users"
    }
    MEMBRESIAS {
        text id PK "M-A04"
        text obra_id FK
        text persona_id FK
        text cargo FK
        text estado "invitada activa revocada"
    }
    CARGOS {
        text codigo PK "AO CAP MAE..."
        text nivel "N1 a N5"
    }
    CLASES_INFORMACION {
        text codigo PK "C0 a C5"
        bool voz
        bool siempre_pasa
    }
    PERMISOS_TIPO {
        text version PK
        text tipo PK
        text cargo PK
        text nivel "E V P N"
        text alcance
    }
    TARJETAS {
        text uid PK "hex sin separadores"
        text obra_id FK
        text membresia_id FK
        text estado
    }
    TURNOS {
        uuid id PK
        text tarjeta_uid FK
        text membresia_id FK
        timestamptz vence_en
    }
    EVENTOS_MODULO {
        uuid id PK
        text tipo "hola tarjeta boton estado error audio_fin"
        jsonb payload
        text cargo
        bool permitido
    }
    CONSULTAS {
        uuid id PK
        text texto
        text cargo
        text herramienta
        bool permitido
        text decision
        text fuente
        int tokens_entrada
        int tokens_salida
        numeric costo_usd
    }
    ALERTAS_CANAL {
        uuid id PK
        text canal
        text transcripcion "solo el tramo"
        text gravedad
        text estado
    }
    ACCIONES {
        uuid id PK
        text tipo "whatsapp llamada borrador_correo"
        text estado
        text destino
        text resumen
    }
    PROPUESTAS {
        uuid id PK
        text tipo
        text texto
        text aprueba_cargo
        text estado "propuesta aprobada rechazada"
        text aprobada_por
    }
```

## Correr las pruebas (sin Supabase, sin Docker)

```bash
cd software/plataforma/backend
npm install
npm test          # 43 ok, 0 mal
```

Si cambias `PERMISOS.md` o los JSON ficticios: `npm run seed` y vuelve a correr `npm test`.

## Correr local con Supabase (necesita Docker)

```bash
cd software/plataforma/backend
supabase init            # solo la primera vez; responde «no» a los ajustes de VS Code
supabase start           # levanta Postgres, Auth y Realtime locales
supabase db reset        # aplica 0001, 0002 y seed.sql
```

`supabase start` imprime la URL y la llave publicable locales: van en `software/plataforma/app/.env.local`.

## Crear el proyecto en Supabase (lo hace Rodrigo)

1. **Proyecto nuevo** en la organización **del equipo Alertín** (no en la de ninguna empresa), región São Paulo.
2. **Migraciones**, en orden, con la CLI (`supabase link --project-ref <ref>` y `supabase db push`) o pegando en el
   SQL Editor: `0001_esquema.sql`, `0002_rls.sql`, después `seed.sql`.
3. **Verificar** en el SQL Editor:
   ```sql
   select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relforcerowsecurity;   -- 0 filas
   select count(*) from public.permisos_tipo;                                         -- 360
   select rolbypassrls from pg_roles where rolname = 'postgres';                       -- true (las funciones de app lo necesitan con RLS forzado)
   ```
   Y en **Advisors → Security**: sin avisos nuevos.
4. **Google**: Authentication → Sign In / Providers → Google, con un cliente OAuth del equipo
   (callback `https://<ref>.supabase.co/auth/v1/callback`).
5. **URL de vuelta**: Authentication → URL Configuration → Site URL = la URL de Vercel; Redirect URLs =
   `http://localhost:3000/auth/callback` y `https://<tu-app>.vercel.app/auth/callback`.
6. **Realtime**: `0002_rls.sql` agrega las 5 tablas a la publicación `supabase_realtime`. Revisar en Database →
   Publications que estén.
7. **Entrar a la demo**: para que tu cuenta de Google vea la obra A como administrador de obra, **antes** de entrar por
   primera vez cambia el correo ficticio de la persona P01 por el tuyo (en la base, no en el repo):
   ```sql
   update public.personas_contacto set correo = '<tu correo de Google>' where persona_id = 'P01';
   ```
   Al entrar, un disparador enlaza tu usuario con P01 (solo si el correo está confirmado). Si ya entraste antes:
   ```sql
   update public.personas set user_id = (select id from auth.users where email = '<tu correo>') where id = 'P01';
   ```
   Un correo sin persona enlazada entra pero ve «Pedir acceso».

## Variables

| Dónde | Variable | Para qué |
|---|---|---|
| App web (Vercel y `.env.local`) | `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
| App web | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Llave publicable (pública por diseño; RLS protege) |
| Servidor del agente (solo notebook) | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Escribir eventos, consultas, alertas, acciones y propuestas. **Nunca** en la app web |

## Cómo escribe el agente (contrato para `software/agente`)

Con la llave de servidor, una fila por cosa que pasa. La obra y la membresía las resuelve el servidor desde la tarjeta
(`tarjetas.uid` → `membresia_id`, `obra_id`), nunca el mensaje ni el modelo:

| Pasa esto | Se inserta en |
|---|---|
| Llega una línea del ESP32 (`firmware/PROTOCOLO.md`) | `eventos_modulo` con el JSON en `payload`; si es `tarjeta`, también `uid`, `membresia_id`, `cargo` y `permitido` (lo mismo que se le devolvió al módulo en `rol`) |
| Se abre un turno | `turnos` |
| La pasarela decide una consulta | `consultas` con `tipo_dato`, `clase`, `herramienta`, `permitido`, `decision`, `fuente`, `version_politica`, `modelo`, tokens y `costo_usd` |
| El oyente de canal detecta algo | `alertas_canal` con **solo el tramo transcrito** |
| Alertín manda WhatsApp, llama o deja un borrador | `acciones` (en `destino` va el cargo, nunca el número) |
| Alguien aprieta REPORTE | `propuestas` con `aprueba_cargo` según PERMISOS.md §2.1 |
