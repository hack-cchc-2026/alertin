-- 0002_rls.sql · Alertín · permisos de lectura y escritura por sesión
--
-- Reglas:
--  1. RLS activado y forzado en TODAS las tablas de public. Sin policy = nadie ve nada (denegación por defecto).
--  2. La pertenencia se resuelve con auth.uid() → personas.user_id → membresías ACTIVAS, en funciones
--     security definer del schema `app` (no expuesto por la API), envueltas en (select …) en cada policy.
--  3. anon no ve nada. La app web lee con la sesión del usuario (cookies), nunca con la llave de servidor.
--  4. La bitácora (eventos_modulo, consultas, alertas_canal, acciones, turnos) es de solo lectura para las
--     personas: la escribe el servidor del agente con su llave de servidor (service_role), que se salta RLS
--     y vive SOLO en el servidor del agente (.env.local del notebook o variable de servidor), nunca en el
--     navegador ni en una variable NEXT_PUBLIC_*. Las FK compuestas impiden que esas escrituras crucen obras.
--  5. Las propuestas se deciden solo por la RPC public.decidir_propuesta, que revisa el cargo en el servidor.

-- ───────────────────────── Funciones de pertenencia (schema app) ─────────────────────────

create or replace function app.mi_persona_id()
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select p.id from public.personas p where p.user_id = auth.uid()
$$;

-- Obras donde tengo membresía ACTIVA. Una membresía invitada o revocada no da acceso.
create or replace function app.mis_obras()
returns setof text language sql stable security definer set search_path = public, pg_temp as $$
  select m.obra_id
  from public.membresias m
  join public.personas p on p.id = m.persona_id
  where p.user_id = auth.uid() and m.estado = 'activa'
$$;

create or replace function app.mi_cargo(p_obra text)
returns text language sql stable security definer set search_path = public, pg_temp as $$
  select m.cargo
  from public.membresias m
  join public.personas p on p.id = m.persona_id
  where p.user_id = auth.uid() and m.estado = 'activa' and m.obra_id = p_obra
$$;

-- ¿Mi cargo en esta obra puede ver este dato? Orden de la pasarela (PERMISOS.md §5):
--  · sin membresía activa en la obra → no
--  · C0 (seguridad) → sí, siempre
--  · con tipo de dato → matriz tipo × cargo de la versión con que se decidió: E o V → sí; P (parcial) → solo si es mío
--  · sin tipo, con clase → regla gruesa cargo × clase con el mismo criterio
--  · sin tipo ni clase (reporte sin clasificar) → solo quienes gestionan la obra
create or replace function app.puedo_ver_dato(p_obra text, p_tipo text, p_clase text, p_version text, p_membresia text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  with yo as (
    select m.id as membresia, m.cargo
    from public.membresias m join public.personas p on p.id = m.persona_id
    where p.user_id = auth.uid() and m.estado = 'activa' and m.obra_id = p_obra
  ),
  celda as (
    select pt.nivel from public.permisos_tipo pt, yo
    where p_tipo is not null and pt.tipo = p_tipo and pt.cargo = yo.cargo
      and pt.version = coalesce(p_version, (select max(version) from public.permisos_tipo))
    union all
    select pc.nivel from public.permisos_clase pc, yo
    where p_tipo is null and p_clase is not null and pc.clase = p_clase and pc.cargo = yo.cargo
  )
  select case
    when not exists (select 1 from yo) then false
    when p_clase = 'C0' then true
    when p_membresia is not null and p_membresia = (select membresia from yo) then true   -- lo mío siempre lo veo
    when p_tipo is null and p_clase is null then (select cargo from yo) in ('GP','AO','OT','JT','PR')
    else coalesce((select bool_or(nivel in ('E','V')) from celda), false)                   -- P o N: no veo lo ajeno
  end
$$;

-- Quién usó qué módulo y cuándo es dato personal (ARQUITECTURA §8): lo ven quienes gestionan personas y seguridad.
create or replace function app.veo_uso_de_modulos(p_obra text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(app.mi_cargo(p_obra) in ('GP','AO','ADM','PR','JT'), false)
$$;

-- Contacto de una persona: ella misma, o AO/ADM de una obra donde esa persona tenga membresía.
create or replace function app.veo_contacto(p_persona text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select p_persona = app.mi_persona_id()
      or exists (
        select 1 from public.membresias m
        where m.persona_id = p_persona
          and app.mi_cargo(m.obra_id) in ('AO','ADM')
      )
$$;

-- Personas con las que comparto al menos una obra activa (para mostrar el nombre en el monitor).
create or replace function app.personas_visibles()
returns setof text language sql stable security definer set search_path = public, pg_temp as $$
  select distinct m.persona_id from public.membresias m
  where m.obra_id in (select app.mis_obras())
$$;

revoke all on all functions in schema app from public, anon;
grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;

-- ───────────────────────── RLS: activar y forzar en todo ─────────────────────────

do $$
declare t text;
begin
  foreach t in array array[
    'clases_informacion','cargos','permisos_clase','tipos_dato','permisos_tipo',
    'empresas','obras','personas','personas_contacto','membresias','dispositivos','tarjetas','turnos',
    'eventos_modulo','consultas','alertas_canal','acciones','propuestas'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke all on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- ───────────────────────── Catálogos: legibles con sesión (no tienen datos de ninguna obra) ─────────────────────────

create policy "catalogo clases"   on public.clases_informacion for select to authenticated using (true);
create policy "catalogo cargos"   on public.cargos             for select to authenticated using (true);
create policy "catalogo permisos clase" on public.permisos_clase for select to authenticated using (true);
create policy "catalogo tipos"    on public.tipos_dato         for select to authenticated using (true);
create policy "catalogo permisos tipo"  on public.permisos_tipo for select to authenticated using (true);

-- ───────────────────────── Raíz de la tenencia ─────────────────────────

create policy "empresas de mis obras" on public.empresas for select to authenticated
  using (id in (select o.empresa_id from public.obras o where o.id in (select app.mis_obras())));

create policy "mis obras" on public.obras for select to authenticated
  using (id in (select app.mis_obras()));

create policy "personas de mis obras" on public.personas for select to authenticated
  using (id in (select app.personas_visibles()));

create policy "contacto propio o gestionado" on public.personas_contacto for select to authenticated
  using ((select app.veo_contacto(persona_id)));

create policy "membresias de mis obras" on public.membresias for select to authenticated
  using (obra_id in (select app.mis_obras()));

create policy "dispositivos de mis obras" on public.dispositivos for select to authenticated
  using (obra_id in (select app.mis_obras()));

create policy "tarjetas: gestion de personas" on public.tarjetas for select to authenticated
  using ((select app.veo_uso_de_modulos(obra_id)));

create policy "turnos: gestion de personas" on public.turnos for select to authenticated
  using ((select app.veo_uso_de_modulos(obra_id)));

-- ───────────────────────── Bitácora en vivo (solo lectura con sesión) ─────────────────────────

-- El monitor de la demo: eventos del módulo, con el cargo de la tarjeta. Dato de uso → gestión de personas.
create policy "eventos: gestion de personas" on public.eventos_modulo for select to authenticated
  using ((select app.veo_uso_de_modulos(obra_id)));

-- Consultas: miembro activo de la obra Y su cargo puede ver el tipo de dato consultado (misma regla que la pasarela).
-- Así la pregunta de costos del administrador no aparece en la bitácora de un capataz.
create policy "consultas: obra y matriz" on public.consultas for select to authenticated
  using (
    obra_id in (select app.mis_obras())
    and (select app.puedo_ver_dato(obra_id, tipo_dato, clase, version_politica, membresia_id))
  );

-- Alertas de seguridad: C0, siempre pasan a toda membresía activa de la obra.
create policy "alertas: toda la obra" on public.alertas_canal for select to authenticated
  using (obra_id in (select app.mis_obras()));

create policy "acciones: gestion de la obra" on public.acciones for select to authenticated
  using ((select app.veo_uso_de_modulos(obra_id)));

-- Propuestas: las ve quien puede aprobarlas, quien las creó y quien gestiona la obra.
create policy "propuestas: aprobador, autor o gestion" on public.propuestas for select to authenticated
  using (
    obra_id in (select app.mis_obras())
    and (
      aprueba_cargo = (select app.mi_cargo(obra_id))
      or (select app.mi_cargo(obra_id)) in ('GP','AO')
      or creada_por in (select m.id from public.membresias m where m.persona_id = (select app.mi_persona_id()))
    )
  );

-- ───────────────────────── Decidir una propuesta (único camino de escritura de una persona) ─────────────────────────

create or replace function public.decidir_propuesta(p_id uuid, p_aprobar boolean)
returns public.propuestas
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_prop public.propuestas;
  v_mem  public.membresias;
begin
  select * into v_prop from public.propuestas where id = p_id for update;
  if not found then
    raise exception 'propuesta no encontrada' using errcode = '42501';
  end if;

  select m.* into v_mem
  from public.membresias m join public.personas p on p.id = m.persona_id
  where p.user_id = auth.uid() and m.obra_id = v_prop.obra_id and m.estado = 'activa';
  if not found then
    raise exception 'sin membresia activa en la obra' using errcode = '42501';
  end if;

  if exists (select 1 from public.obras o where o.id = v_prop.obra_id and o.pausada) then
    raise exception 'Alertin esta pausado en esta obra' using errcode = '42501';
  end if;

  -- Aprueba el cargo indicado; el administrador de obra también puede (PERMISOS.md §2.1).
  if v_mem.cargo <> v_prop.aprueba_cargo and v_mem.cargo <> 'AO' then
    raise exception 'tu cargo no decide esta propuesta' using errcode = '42501';
  end if;

  if v_prop.estado <> 'propuesta' then
    raise exception 'la propuesta ya fue decidida' using errcode = '22023';
  end if;

  update public.propuestas
     set estado = case when p_aprobar then 'aprobada' else 'rechazada' end,
         aprobada_por = v_mem.id,
         decidido_en = now()
   where id = p_id
  returning * into v_prop;

  return v_prop;
end $$;

revoke all on function public.decidir_propuesta(uuid, boolean) from public, anon;
grant execute on function public.decidir_propuesta(uuid, boolean) to authenticated;

-- ───────────────────────── Vincular la cuenta de Google con su persona ─────────────────────────
-- Al entrar con Google, si el correo CONFIRMADO calza con el correo de una persona invitada, se enlaza.
-- Sin calce, la persona entra pero ve 0 obras (pantalla «Pedir acceso»).

create or replace function app.vincular_usuario()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    update public.personas p
       set user_id = new.id
      from public.personas_contacto c
     where c.persona_id = p.id
       and lower(c.correo) = lower(new.email)
       and p.user_id is null;
  end if;
  return new;
end $$;

revoke all on function app.vincular_usuario() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'auth' and table_name = 'users') then
    drop trigger if exists alertin_vincular_usuario on auth.users;
    create trigger alertin_vincular_usuario
      after insert or update of email_confirmed_at on auth.users
      for each row execute function app.vincular_usuario();
  end if;
end $$;

-- ───────────────────────── Realtime (monitor en vivo) ─────────────────────────
-- postgres_changes respeta RLS: cada sesión recibe solo las filas que puede leer.

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.eventos_modulo, public.consultas, public.alertas_canal, public.acciones, public.propuestas;
  end if;
end $$;
