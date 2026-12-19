-- 0001_esquema.sql · Alertín · Hack 2026 CChC
-- Tablas de la plataforma. Aislamiento por obra: toda tabla de dominio lleva obra_id.
-- Las relaciones entre filas de una obra usan FK compuestas (obra_id, x_id) para que una fila
-- nunca apunte a otra obra, ni siquiera escribiendo con la llave de servidor.
-- Los permisos de lectura están en 0002_rls.sql. Datos de ejemplo (ficticios) en seed.sql.
--
-- Convención de llaves: lo que se siembra desde los JSON ficticios usa los mismos códigos de texto
-- (obra 'A', membresía 'M-A04', persona 'P04') para que el agente y la base hablen igual.
-- Lo que se genera en vivo (eventos, consultas, alertas, acciones, propuestas) usa uuid.

create schema if not exists app;

-- ───────────────────────── Catálogos (sin datos de ninguna obra) ─────────────────────────

create table public.clases_informacion (
  codigo       text primary key check (codigo in ('C0','C1','C2','C3','C4','C5')),
  nombre       text not null,
  descripcion  text not null,
  voz          boolean not null,          -- C4 y C5: nunca por voz («Te lo mando al WhatsApp»)
  siempre_pasa boolean not null default false  -- C0: seguridad pasa a toda membresía activa
);

create table public.cargos (
  codigo text primary key,                -- MAN ITO PRY GP AO OT JT PR CAL ADM BOD CAP MAE SUB PRA
  slug   text not null unique,            -- nombre que usan los JSON del agente (capataz, jefe_terreno…)
  nombre text not null,
  nivel  text not null check (nivel in ('N1','N2','N3','N4','N5'))
);

-- Regla gruesa cargo × clase (PERMISOS.md §1.1). La matriz por tipo (permisos_tipo) manda si difiere.
create table public.permisos_clase (
  cargo   text not null references public.cargos(codigo),
  clase   text not null references public.clases_informacion(codigo),
  nivel   text not null check (nivel in ('E','V','P','N')),   -- N = no ve
  alcance text check (alcance in ('obra','frente','cuadrilla','persona','resumen','propio')),
  primary key (cargo, clase)
);

create table public.tipos_dato (
  codigo text primary key,                -- planos_vigentes, costo_directo, seguridad…
  nombre text not null,
  clase  text not null references public.clases_informacion(codigo),
  orden  int  not null
);

-- Matriz tipo × cargo (PERMISOS.md §2). La lee la pasarela antes del modelo.
create table public.permisos_tipo (
  version text not null,
  tipo    text not null references public.tipos_dato(codigo),
  cargo   text not null references public.cargos(codigo),
  nivel   text not null check (nivel in ('E','V','P','N')),
  alcance text check (alcance in ('obra','frente','cuadrilla','persona','resumen')),
  primary key (version, tipo, cargo)
);

-- ───────────────────────── Raíz de la tenencia ─────────────────────────

create table public.empresas (
  id     text primary key,
  nombre text not null,
  tipo   text not null default 'constructora'
         check (tipo in ('constructora','mandante','ito','proyectista','subcontrato'))
);

create table public.obras (
  id         text primary key,
  empresa_id text not null references public.empresas(id),
  nombre     text not null,
  detalle    text,
  estado     text not null default 'activa' check (estado in ('activa','pasada')),
  pausada    boolean not null default false,   -- botón «Pausar Alertín»
  ficticia   boolean not null default true,
  creado_en  timestamptz not null default now()
);

-- Una persona puede estar en varias obras con cargos distintos (el cargo es por obra).
create table public.personas (
  id        text primary key,
  nombre    text not null,
  user_id   uuid unique,                     -- auth.users.id cuando entra con Google
  ficticia  boolean not null default true,
  creado_en timestamptz not null default now()
);

-- Contacto separado: lo ve la propia persona y quien gestiona personas en una obra compartida.
create table public.personas_contacto (
  persona_id text primary key references public.personas(id) on delete cascade,
  correo     text,
  telefono   text                             -- texto, nunca número; los de la semilla son +56 9 5555 (prueba)
);

create table public.membresias (
  id         text primary key,
  persona_id text not null references public.personas(id),
  obra_id    text not null references public.obras(id) on delete cascade,
  cargo      text not null references public.cargos(codigo),
  estado     text not null default 'invitada' check (estado in ('invitada','activa','revocada')),
  partida    text,
  revocada_en timestamptz,
  creado_en  timestamptz not null default now(),
  unique (obra_id, id),
  unique (obra_id, persona_id)
);

create table public.dispositivos (
  id              text primary key,
  obra_id         text not null references public.obras(id) on delete cascade,
  tipo            text not null default 'modulo_cintura',
  nombre          text not null,
  nivel_autonomia text not null default 'sugiere'
                  check (nivel_autonomia in ('observa','sugiere','actua_con_aprobacion','nunca')),
  estado          text not null default 'activo' check (estado in ('activo','inactivo')),
  unique (obra_id, id)
);

-- UID en hex mayúscula sin separadores (6 a 20 caracteres: los de la semilla tienen 3 bytes), igual que lo manda el firmware ({"tipo":"tarjeta","uid":"04A2B91C"}).
create table public.tarjetas (
  uid          text primary key check (uid ~ '^[0-9A-F]{6,20}$'),
  obra_id      text not null references public.obras(id) on delete cascade,
  membresia_id text,
  estado       text not null default 'activa' check (estado in ('activa','revocada','perdida')),
  tecnologia   text not null default 'mifare_classic',
  foreign key (obra_id, membresia_id) references public.membresias(obra_id, id),
  unique (obra_id, uid)
);

create table public.turnos (
  id             uuid primary key default gen_random_uuid(),
  obra_id        text not null references public.obras(id) on delete cascade,
  tarjeta_uid    text not null,
  membresia_id   text not null,
  dispositivo_id text,
  abierto_en     timestamptz not null default now(),
  vence_en       timestamptz not null default now() + interval '30 minutes',
  cerrado_en     timestamptz,
  foreign key (obra_id, tarjeta_uid)    references public.tarjetas(obra_id, uid),
  foreign key (obra_id, membresia_id)   references public.membresias(obra_id, id),
  foreign key (obra_id, dispositivo_id) references public.dispositivos(obra_id, id),
  unique (obra_id, id)
);

-- ───────────────────────── Lo que pasa en vivo (bitácora: solo se agrega) ─────────────────────────

-- Lo que manda el firmware (firmware/PROTOCOLO.md), tal cual llega, más lo que resolvió el servidor.
create table public.eventos_modulo (
  id             uuid primary key default gen_random_uuid(),
  obra_id        text not null references public.obras(id) on delete cascade,
  dispositivo_id text,
  tipo           text not null check (tipo in ('hola','tarjeta','boton','estado','error','audio_fin')),
  payload        jsonb not null default '{}'::jsonb,   -- la línea JSON del ESP32 (sin audio)
  uid            text,                                 -- si tipo = tarjeta
  membresia_id   text,                                 -- resuelto por el servidor, nunca por el módulo
  cargo          text references public.cargos(codigo),
  permitido      boolean,                              -- lo que se le devolvió al módulo en «rol»
  creado_en      timestamptz not null default now(),
  foreign key (obra_id, dispositivo_id) references public.dispositivos(obra_id, id),
  foreign key (obra_id, membresia_id)   references public.membresias(obra_id, id)
);

create table public.consultas (
  id                uuid primary key default gen_random_uuid(),
  obra_id           text not null references public.obras(id) on delete cascade,
  membresia_id      text,
  turno_id          uuid,
  canal             text not null check (canal in ('radio','whatsapp','app')),
  boton             text check (boton in ('consulta','reporte')),
  texto             text not null,                    -- la pregunta transcrita
  respuesta         text,
  cargo             text references public.cargos(codigo),
  tipo_dato         text references public.tipos_dato(codigo),
  clase             text references public.clases_informacion(codigo),
  herramienta       text,
  permitido         boolean not null,
  decision          text not null default 'respondida'
                    check (decision in ('respondida','denegada','solo_whatsapp','sin_fuente','revocado_o_pausado')),
  fuente            text,                              -- lámina y revisión, RDI, GUID IFC, autor
  version_politica  text,
  modelo            text,
  tokens_entrada    int,
  tokens_salida     int,
  costo_usd         numeric(12,6),
  latencia_ms       int,
  hallazgo_inyeccion boolean not null default false,
  creado_en         timestamptz not null default now(),
  foreign key (obra_id, membresia_id) references public.membresias(obra_id, id),
  foreign key (obra_id, turno_id)     references public.turnos(obra_id, id),
  unique (obra_id, id)
);

-- Oyente de canal: guarda la transcripción del tramo que disparó la alerta, nunca el audio del canal.
create table public.alertas_canal (
  id            uuid primary key default gen_random_uuid(),
  obra_id       text not null references public.obras(id) on delete cascade,
  canal         text not null,                         -- nombre del canal de radio declarado en la obra
  transcripcion text not null,
  gravedad      text not null check (gravedad in ('baja','media','alta','critica')),
  lugar         text,
  estado        text not null default 'abierta' check (estado in ('abierta','confirmada','descartada')),
  fuente        text not null default 'oyente de canal',
  creado_en     timestamptz not null default now(),
  unique (obra_id, id)
);

create table public.acciones (
  id            uuid primary key default gen_random_uuid(),
  obra_id       text not null references public.obras(id) on delete cascade,
  tipo          text not null check (tipo in ('whatsapp','llamada','borrador_correo')),
  estado        text not null default 'pendiente'
                check (estado in ('pendiente','enviada','contestada','borrador_listo','fallida')),
  consulta_id   uuid,
  alerta_id     uuid,
  destino_membresia_id text,
  destino       text not null,                         -- descripción («administrador de obra»), nunca el número
  resumen       text not null,
  fuente        text,
  creado_en     timestamptz not null default now(),
  foreign key (obra_id, consulta_id)          references public.consultas(obra_id, id),
  foreign key (obra_id, alerta_id)            references public.alertas_canal(obra_id, id),
  foreign key (obra_id, destino_membresia_id) references public.membresias(obra_id, id)
);

-- Botón REPORTE: Alertín propone; una persona decide.
create table public.propuestas (
  id            uuid primary key default gen_random_uuid(),
  obra_id       text not null references public.obras(id) on delete cascade,
  tipo          text not null default 'avance'
                check (tipo in ('avance','compra','conocimiento','alerta','especialista','permiso_conector')),
  creada_por    text,                                  -- membresía que apretó REPORTE
  consulta_id   uuid,
  texto         text not null,
  fuente        text,
  aprueba_cargo text not null references public.cargos(codigo),
  estado        text not null default 'propuesta' check (estado in ('propuesta','aprobada','rechazada')),
  aprobada_por  text,                                  -- membresía que decidió (aprobó o rechazó)
  decidido_en   timestamptz,
  creado_en     timestamptz not null default now(),
  foreign key (obra_id, creada_por)   references public.membresias(obra_id, id),
  foreign key (obra_id, aprobada_por) references public.membresias(obra_id, id),
  foreign key (obra_id, consulta_id)  references public.consultas(obra_id, id),
  check ((estado = 'propuesta') = (decidido_en is null))
);

create index on public.eventos_modulo (obra_id, creado_en desc);
create index on public.consultas      (obra_id, creado_en desc);
create index on public.alertas_canal  (obra_id, creado_en desc);
create index on public.acciones       (obra_id, creado_en desc);
create index on public.propuestas     (obra_id, estado, creado_en desc);
create index on public.membresias     (persona_id);
create index on public.turnos         (obra_id, abierto_en desc);
