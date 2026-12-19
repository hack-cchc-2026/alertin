-- 0003_modulo.sql · Alertín · el módulo de cintura en la base: una puerta de entrada, estado aparte de la bitácora
--
-- Problema que resuelve (19-dic):
--  · El módulo manda `estado` cada 5 s. Guardarlos como eventos llena la bitácora (≈17.000 filas al día por módulo) y,
--    en el monitor, empuja fuera de pantalla la última tarjeta.
--  · Un mismo módulo físico (RAD-2) se mueve entre obras (OBRA_DEMO=CCHC): `dispositivos.id` no puede ser único global.
--  · El UID de la tarjeta no debe quedar completo en la bitácora.
--
-- Modelo:
--  · `estado_modulo`  la «pizarra»: UNA fila por módulo con cómo está AHORA. Se sobrescribe; no guarda historia.
--  · `eventos_modulo` el «libro»: solo hechos (hola, tarjeta, boton, error, audio_fin). Solo se agrega, nadie lo edita.
--  · `registrar_evento_modulo()` es la única puerta: reparte cada evento a la tabla que corresponde, en una transacción.
--  · «Conectado» no se guarda: se calcula desde `visto_en` (si lo guardáramos, quedaría mintiendo al soltarse el cable).
--  · Cada evento puede traer `evento_id`: si llega dos veces (reintento del puente), el repetido se ignora.
--  · Dos horas: `ocurrido_en` (cuándo pasó, según quien lo mandó) y `creado_en` (cuándo llegó a la base).

-- ───────────────────────── 1. dispositivos: la llave pasa a (obra_id, id) ─────────────────────────
-- Las FK de turnos y eventos_modulo dependían de unique (obra_id, id): se sueltan y se recrean sobre la nueva llave.

do $$
declare r record;
begin
  for r in select c.conrelid::regclass as tabla, c.conname
             from pg_constraint c
            where c.contype = 'f' and c.confrelid = 'public.dispositivos'::regclass loop
    execute format('alter table %s drop constraint %I', r.tabla, r.conname);
  end loop;
end $$;

alter table public.dispositivos drop constraint dispositivos_pkey;
alter table public.dispositivos drop constraint dispositivos_obra_id_id_key;
alter table public.dispositivos add primary key (obra_id, id);

alter table public.turnos
  add foreign key (obra_id, dispositivo_id) references public.dispositivos (obra_id, id);
alter table public.eventos_modulo
  add foreign key (obra_id, dispositivo_id) references public.dispositivos (obra_id, id);

-- ───────────────────────── 2. eventos_modulo: solo hechos, sin duplicados, UID enmascarado ─────────────────────────

alter table public.eventos_modulo
  add column evento_id   uuid,
  add column ocurrido_en timestamptz not null default now();
update public.eventos_modulo set ocurrido_en = creado_en;

-- Los `estado` (latido cada 5 s) ya no son hechos: dejan de caber en el libro. Si quedara alguno de la versión anterior, se
-- borra aquí, una sola vez y antes de cerrar la bitácora (no guardaban nada que la pizarra no vuelva a tener en 5 s).
delete from public.eventos_modulo where tipo = 'estado';
-- Un UID completo de la versión anterior se enmascara en el lugar, para que la restricción de abajo no lo rechace.
update public.eventos_modulo
   set uid = case when uid ~* '^[0-9a-f]{6,20}$' then '****' || upper(right(uid, 2)) else '****??' end
 where uid is not null and uid !~ '^\*{4}';
update public.eventos_modulo set payload = payload - 'uid' - 'audio' where payload ?| array['uid','audio'];

alter table public.eventos_modulo add constraint eventos_modulo_evento_id_key unique (evento_id);

alter table public.eventos_modulo drop constraint eventos_modulo_tipo_check;
alter table public.eventos_modulo add constraint eventos_modulo_tipo_check
  check (tipo in ('hola','tarjeta','boton','error','audio_fin'));          -- `estado` vive en estado_modulo

-- Nunca el UID completo: `****` más los dos últimos hex (`****??` si no es un UID, por ejemplo SIN-ALIAS).
alter table public.eventos_modulo add constraint eventos_modulo_uid_enmascarado
  check (uid is null or uid ~ '^\*{4}([0-9A-F]{2}|\?\?)$');

comment on column public.eventos_modulo.evento_id   is 'Identidad del evento para ignorar reintentos. Opcional.';
comment on column public.eventos_modulo.ocurrido_en is 'Cuándo ocurrió según quien lo mandó (con cola sin red puede ser minutos antes que creado_en).';
comment on column public.eventos_modulo.creado_en   is 'Cuándo llegó a la base.';

-- ───────────────────────── 3. estado_modulo: la pizarra ─────────────────────────

create table public.estado_modulo (
  obra_id             text not null references public.obras(id) on delete cascade,
  dispositivo_id      text not null,
  maquina             text check (maquina in ('arranque','reposo','con tarjeta','captando','esperando respuesta','hablando','error','desconocida')),
  version             text,
  heap                bigint check (heap >= 0),
  uptime_s            bigint check (uptime_s >= 0),
  wifi_rssi           int    check (wifi_rssi between -127 and 0),   -- dBm; nulo = sin wifi
  bateria_mv          int    check (bateria_mv between 0 and 10000), -- nulo = sin medir (la placa no mide batería)
  latencia_tarjeta_ms int    check (latencia_tarjeta_ms between 0 and 600000),  -- tarjeta → rol, la mide el puente
  capturas            int    check (capturas >= 0),
  fallas              jsonb not null default '{}'::jsonb,            -- pieza → {detalle, en}; la última por pieza
  visto_en            timestamptz not null default now(),            -- última señal que llegó a la base
  ocurrido_en         timestamptz not null default now(),            -- hora del hola/estado más nuevo ya aplicado
  primary key (obra_id, dispositivo_id),
  foreign key (obra_id, dispositivo_id) references public.dispositivos (obra_id, id) on delete cascade
);
comment on table public.estado_modulo is 'Una fila por módulo: cómo está ahora. Sin historia. «Conectado» se calcula con visto_en.';

alter table public.estado_modulo enable row level security;
alter table public.estado_modulo force row level security;
revoke all on public.estado_modulo from anon, authenticated;
grant select on public.estado_modulo to authenticated;

-- Quién ve el estado de los módulos: los mismos cargos que ven el uso de módulos (0002).
create policy "estado modulo: gestion de personas" on public.estado_modulo for select to authenticated
  using ((select app.veo_uso_de_modulos(obra_id)));

-- ───────────────────────── 4. Ayudantes (schema app, no expuesto por la API) ─────────────────────────

-- Un número del evento, o nulo si no es número o cae fuera de [lo, hi]. CASE anidado: el cast solo se evalúa si es número.
create or replace function app.num(p jsonb, k text, lo numeric default null, hi numeric default null)
returns numeric language sql immutable set search_path = pg_catalog, pg_temp as $$
  select case when jsonb_typeof(p -> k) = 'number' then
           case when (p ->> k)::numeric between coalesce(lo, -1e300) and coalesce(hi, 1e300) then (p ->> k)::numeric end
         end
$$;

-- Texto de un evento externo: es dato, nunca instrucción. Se cortan los caracteres de control y se limita el largo.
create or replace function app.txt(p jsonb, k text, n int)
returns text language sql immutable set search_path = pg_catalog, pg_temp as $$
  select nullif(left(regexp_replace(case when jsonb_typeof(p -> k) = 'string' then p ->> k end, '[[:cntrl:]]', '', 'g'), n), '')
$$;

create or replace function app.mascara_uid(u text)
returns text language sql immutable set search_path = pg_catalog, pg_temp as $$
  select case when u ~* '^[0-9a-f]{6,20}$' then '****' || upper(right(u, 2)) else '****??' end
$$;

revoke all on function app.num(jsonb, text, numeric, numeric), app.txt(jsonb, text, int), app.mascara_uid(text)
  from public, anon, authenticated;

-- ───────────────────────── 5. La puerta única ─────────────────────────
-- La llama el servidor del agente con su llave de servidor:
--   select public.registrar_evento_modulo('A', '{"modulo":"RAD-2","tipo":"tarjeta","uid":"04D49C"}', 'M-A05', true);
-- La obra, la membresía y `permitido` los fija el servidor, nunca el evento (regla 3). El cargo se toma de la membresía en la base.
-- Devuelve {guardado, repetido, dispositivo}. Los tipos que no son del módulo (consulta) no se guardan aquí.

create or replace function public.registrar_evento_modulo(
  p_obra        text,
  p_evento      jsonb,
  p_membresia   text        default null,
  p_permitido   boolean     default null,
  p_evento_id   uuid        default null,
  p_ocurrido_en timestamptz default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_tipo    text := p_evento ->> 'tipo';
  v_modulo  text := left(coalesce(p_evento ->> 'modulo', ''), 40);
  v_cuando  timestamptz := least(coalesce(p_ocurrido_en, now()), now() + interval '1 minute');
  v_avanza  boolean;
  v_disp    text;
  v_cargo   text;
  v_uid     text;
  v_pieza   text;
  v_payload jsonb;
  v_maq     text;
  v_filas   int;
begin
  if jsonb_typeof(p_evento) is distinct from 'object' then
    raise exception 'el evento debe ser un objeto JSON' using errcode = '22023';
  end if;
  if v_tipo = 'consulta' then
    return jsonb_build_object('guardado', false, 'repetido', false, 'motivo', 'las consultas van en public.consultas');
  end if;
  if v_tipo is null or v_tipo not in ('hola','estado','error','tarjeta','boton','audio_fin') then
    raise exception 'tipo de evento desconocido: %', coalesce(left(v_tipo, 20), '(vacío)') using errcode = '22023';
  end if;
  perform 1 from public.obras where id = p_obra;
  if not found then
    raise exception 'obra desconocida' using errcode = '23503';
  end if;
  if p_membresia is not null then
    select m.cargo into v_cargo from public.membresias m where m.obra_id = p_obra and m.id = p_membresia;
    if not found then
      raise exception 'la membresia no pertenece a la obra' using errcode = '23503';
    end if;
  end if;

  -- Un módulo no registrado (por ejemplo PANEL, el panel de demo) guarda el hecho sin dispositivo y sin fallar.
  select d.id into v_disp from public.dispositivos d where d.obra_id = p_obra and d.id = v_modulo;

  v_pieza := case when p_evento ->> 'pieza' in ('nfc','mic','dac','wifi','sd','enlace','bateria') then p_evento ->> 'pieza' else 'otra' end;
  v_avanza := v_tipo in ('hola', 'estado');

  -- Solo campos conocidos y acotados: nunca audio, nunca el UID completo, nunca texto largo.
  v_payload := jsonb_strip_nulls(jsonb_build_object('modulo', nullif(v_modulo, '')) || case v_tipo
    when 'hola'      then jsonb_build_object('version', app.txt(p_evento, 'version', 20), 'bateria_mv', app.num(p_evento, 'bateria_mv', 0, 10000))
    when 'boton'     then jsonb_build_object('boton', app.txt(p_evento, 'boton', 20),
                                             'estado', case when p_evento ->> 'estado' in ('apretado','suelto') then p_evento ->> 'estado' end)
    when 'error'     then jsonb_build_object('pieza', v_pieza, 'detalle', app.txt(p_evento, 'detalle', 120))
    when 'audio_fin' then jsonb_build_object('motivo', app.txt(p_evento, 'motivo', 20), 'duracion_ms', app.num(p_evento, 'duracion_ms', 0, 600000))
    else '{}'::jsonb end);
  v_uid := case when v_tipo = 'tarjeta' then app.mascara_uid(p_evento ->> 'uid') end;

  -- El libro: solo hechos. Un evento repetido (mismo evento_id) no deja rastro ni toca la pizarra.
  if v_tipo <> 'estado' then
    insert into public.eventos_modulo (obra_id, dispositivo_id, tipo, payload, uid, membresia_id, cargo, permitido, evento_id, ocurrido_en)
    values (p_obra, v_disp, v_tipo, v_payload, v_uid, p_membresia, v_cargo, p_permitido, p_evento_id, v_cuando)
    on conflict (evento_id) do nothing;
    get diagnostics v_filas = row_count;
    if v_filas = 0 then
      return jsonb_build_object('guardado', false, 'repetido', true, 'dispositivo', v_disp is not null);
    end if;
  end if;

  -- La pizarra: una fila por módulo. Un dato más viejo que el ya aplicado no lo pisa.
  if v_disp is not null then
    v_maq := app.txt(p_evento, 'maquina', 30);
    if v_maq is not null and v_maq not in ('arranque','reposo','con tarjeta','captando','esperando respuesta','hablando','error') then
      v_maq := 'desconocida';
    end if;

    insert into public.estado_modulo as e
      (obra_id, dispositivo_id, maquina, version, heap, uptime_s, wifi_rssi, bateria_mv, latencia_tarjeta_ms, capturas, fallas, ocurrido_en)
    values (p_obra, v_disp,
      case v_tipo when 'hola' then 'arranque' when 'estado' then v_maq end,
      case when v_tipo = 'hola' then app.txt(p_evento, 'version', 20) end,
      case when v_tipo = 'estado' then app.num(p_evento, 'heap', 0, 4294967295)::bigint end,      -- u32 del protocolo
      case when v_tipo = 'estado' then app.num(p_evento, 'uptime_s', 0, 4294967295)::bigint end,
      case when v_tipo = 'estado' then app.num(p_evento, 'wifi_rssi', -127, 0)::int end,
      case when v_avanza then app.num(p_evento, 'bateria_mv', 0, 10000)::int end,
      case when v_tipo = 'estado' then app.num(p_evento, 'latencia_tarjeta_ms', 0, 600000)::int end,
      case when v_tipo = 'estado' then app.num(p_evento, 'capturas', 0, 1000000)::int end,
      case when v_tipo = 'error' then jsonb_build_object(v_pieza, jsonb_build_object('detalle', coalesce(app.txt(p_evento, 'detalle', 120), ''), 'en', v_cuando))
           else '{}'::jsonb end,
      v_cuando)
    on conflict (obra_id, dispositivo_id) do update set
      visto_en = now(),
      maquina             = case when v_avanza and v_cuando >= e.ocurrido_en then coalesce(excluded.maquina, e.maquina) else e.maquina end,
      version             = case when v_avanza and v_cuando >= e.ocurrido_en then coalesce(excluded.version, e.version) else e.version end,
      heap                = case when v_avanza and v_cuando >= e.ocurrido_en then coalesce(excluded.heap, e.heap) else e.heap end,
      uptime_s            = case when v_avanza and v_cuando >= e.ocurrido_en then coalesce(excluded.uptime_s, e.uptime_s) else e.uptime_s end,
      -- sin wifi llega como nulo y es un dato real: este sí se sobrescribe
      wifi_rssi           = case when v_tipo = 'estado' and v_cuando >= e.ocurrido_en then excluded.wifi_rssi else e.wifi_rssi end,
      bateria_mv          = case when v_avanza and v_cuando >= e.ocurrido_en then coalesce(excluded.bateria_mv, e.bateria_mv) else e.bateria_mv end,
      latencia_tarjeta_ms = case when v_tipo = 'estado' and v_cuando >= e.ocurrido_en then coalesce(excluded.latencia_tarjeta_ms, e.latencia_tarjeta_ms) else e.latencia_tarjeta_ms end,
      capturas            = case when v_tipo = 'estado' and v_cuando >= e.ocurrido_en then coalesce(excluded.capturas, e.capturas) else e.capturas end,
      fallas = case
        when v_tipo = 'hola' and v_cuando >= e.ocurrido_en then '{}'::jsonb          -- arranque nuevo: se limpian las fallas
        when v_tipo = 'error' and (e.fallas -> v_pieza is null or (e.fallas -> v_pieza ->> 'en')::timestamptz <= v_cuando)
          then e.fallas || excluded.fallas                                            -- la última falla de cada pieza
        else e.fallas end,
      ocurrido_en = case when v_avanza then greatest(e.ocurrido_en, v_cuando) else e.ocurrido_en end;
  end if;

  return jsonb_build_object('guardado', true, 'repetido', false, 'dispositivo', v_disp is not null);
end $$;

revoke all on function public.registrar_evento_modulo(text, jsonb, text, boolean, uuid, timestamptz) from public, anon, authenticated;

-- ───────────────────────── 6. La bitácora se agrega y no se edita ─────────────────────────
-- Solo existe el camino de la función. Ni la llave de servidor inserta, edita o borra a mano en estas dos tablas.
-- (Una retención futura de 30 días será otra función, no un DELETE suelto.)

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    revoke insert, update, delete, truncate on public.eventos_modulo from service_role;
    revoke insert, update, delete, truncate on public.estado_modulo  from service_role;
    grant execute on function public.registrar_evento_modulo(text, jsonb, text, boolean, uuid, timestamptz) to service_role;
  end if;
end $$;

-- ───────────────────────── 7. Realtime ─────────────────────────

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.estado_modulo;
  end if;
end $$;
