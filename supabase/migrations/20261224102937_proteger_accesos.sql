-- Preparar junto con el cambio de registro del backend. Revisar y probar antes de desplegar.
begin;

-- Evitar que políticas adicionales amplíen el acceso sin revisión.
do $$
begin
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename in ('equipo','jugador','arbitro','partido','participacion','evento_partido',
                        'usuario','votacion_partido','votacion_jugador','seguimiento')
      and not (tablename = 'seguimiento' and policyname in
        ('seguimiento_lectura','seguimiento_alta','seguimiento_baja'))
  ) then
    raise exception 'Hay políticas existentes que deben revisarse antes de aplicar esta migración';
  end if;
end $$;

do $$
declare
  tabla text;
  columnas text;
begin
  foreach tabla in array array['equipo','jugador','arbitro','partido','participacion',
                                'evento_partido','usuario','votacion_partido','votacion_jugador','seguimiento']
  loop
    execute format('alter table public.%I enable row level security', tabla);
    execute format('revoke all privileges on table public.%I from public, anon, authenticated', tabla);
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into columnas
    from pg_attribute a
    where a.attrelid = format('public.%I', tabla)::regclass and a.attnum > 0 and not a.attisdropped;
    execute format('revoke all privileges (%s) on table public.%I from public, anon, authenticated', columnas, tabla);
  end loop;
end $$;

-- El catálogo se consulta públicamente. Su escritura queda para la sincronización del servidor.
do $$
declare tabla text;
begin
  foreach tabla in array array['equipo','jugador','arbitro','partido','participacion','evento_partido']
  loop
    execute format('grant select on table public.%I to anon, authenticated', tabla);
    execute format('create policy lectura_catalogo on public.%I for select to anon, authenticated using (true)', tabla);
  end loop;
end $$;

-- Los perfiles públicos dentro de la comunidad nunca incluyen el correo.
grant select (id_usuario, nickname, id_equipo_favorito) on public.usuario to authenticated;
grant update (nickname, id_equipo_favorito) on public.usuario to authenticated;
create policy perfiles_comunidad on public.usuario for select to authenticated using (true);
create policy editar_perfil_propio on public.usuario for update to authenticated
  using ((select auth.uid()) = id_usuario)
  with check ((select auth.uid()) = id_usuario and length(btrim(nickname)) between 1 and 50);

-- Los visitantes reciben notas sin identificadores de usuario. La comunidad autenticada
-- necesita identificar las valoraciones para mostrar el feed.
grant select (id_voto, id_participacion, nota) on public.votacion_jugador to anon;
grant select (id_voto_partido, id_partido, nota_partido, nota_arbitro) on public.votacion_partido to anon;
grant select on public.votacion_jugador, public.votacion_partido to authenticated;
create policy leer_notas on public.votacion_jugador for select to anon, authenticated using (true);
create policy leer_valoraciones on public.votacion_partido for select to anon, authenticated using (true);

grant insert (id_usuario, id_participacion, nota), update (id_usuario, id_participacion, nota), delete
  on public.votacion_jugador to authenticated;
grant insert (id_usuario, id_partido, nota_partido, nota_arbitro),
      update (id_usuario, id_partido, nota_partido, nota_arbitro), delete
  on public.votacion_partido to authenticated;

-- Si ya se ha aplicado la migración de MVP, validar también las escrituras directas.
create or replace function public.validar_mvp_del_partido()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id_participacion_mvp is not null and not exists (
    select 1 from public.participacion p join public.partido m on m.id_partido = p.id_partido
    where p.id_participacion = new.id_participacion_mvp and p.id_partido = new.id_partido
      and p.id_equipo in (m.id_equipo_local, m.id_equipo_visitante)
  ) then
    raise exception 'El MVP debe pertenecer a uno de los equipos del partido' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.validar_mvp_del_partido() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'votacion_partido' and column_name = 'id_participacion_mvp') then
    grant select (id_participacion_mvp) on public.votacion_partido to anon;
    grant insert (id_participacion_mvp), update (id_participacion_mvp)
      on public.votacion_partido to authenticated;
    create trigger validar_mvp_del_partido before insert or update of id_partido, id_participacion_mvp
      on public.votacion_partido for each row execute function public.validar_mvp_del_partido();
  end if;
end $$;

create policy votar_jugador_propio_insertar on public.votacion_jugador for insert to authenticated
  with check ((select auth.uid()) = id_usuario and id_participacion is not null and nota between 0 and 10);
create policy votar_jugador_propio_actualizar on public.votacion_jugador for update to authenticated
  using ((select auth.uid()) = id_usuario)
  with check ((select auth.uid()) = id_usuario and id_participacion is not null and nota between 0 and 10);
create policy votar_jugador_propio_borrar on public.votacion_jugador for delete to authenticated
  using ((select auth.uid()) = id_usuario);

create policy votar_partido_propio_insertar on public.votacion_partido for insert to authenticated
  with check ((select auth.uid()) = id_usuario and id_partido is not null
    and (nota_partido is null or nota_partido between 0 and 10)
    and (nota_arbitro is null or nota_arbitro between 0 and 10));
create policy votar_partido_propio_actualizar on public.votacion_partido for update to authenticated
  using ((select auth.uid()) = id_usuario)
  with check ((select auth.uid()) = id_usuario and id_partido is not null
    and (nota_partido is null or nota_partido between 0 and 10)
    and (nota_arbitro is null or nota_arbitro between 0 and 10));
create policy votar_partido_propio_borrar on public.votacion_partido for delete to authenticated
  using ((select auth.uid()) = id_usuario);

-- Seguimiento mantiene sus políticas de propietario ya existentes.
grant select, insert, delete on public.seguimiento to authenticated;
drop policy if exists seguimiento_lectura on public.seguimiento;
drop policy if exists seguimiento_alta on public.seguimiento;
drop policy if exists seguimiento_baja on public.seguimiento;
create policy seguimiento_lectura on public.seguimiento for select to authenticated
  using ((select auth.uid()) = id_seguidor);
create policy seguimiento_alta on public.seguimiento for insert to authenticated
  with check ((select auth.uid()) = id_seguidor);
create policy seguimiento_baja on public.seguimiento for delete to authenticated
  using ((select auth.uid()) = id_seguidor);

-- Las vistas antiguas incluyen identificadores personales. Solo quedan disponibles
-- para administración. La aplicación calcula los rankings sin consultar estas vistas.
alter view public.vista_top_equipos set (security_invoker = true);
alter view public.vista_top_jugadores set (security_invoker = true);
revoke all on public.vista_top_equipos, public.vista_top_jugadores from public, anon, authenticated;
do $$
declare vista text; columnas text;
begin
  foreach vista in array array['vista_top_equipos','vista_top_jugadores'] loop
    select string_agg(quote_ident(attname), ', ' order by attnum) into columnas
    from pg_attribute where attrelid = format('public.%I', vista)::regclass
      and attnum > 0 and not attisdropped;
    execute format('revoke all privileges (%s) on table public.%I from public, anon, authenticated', columnas, vista);
  end loop;
end $$;

-- El perfil se crea al registrar la cuenta, incluso con confirmación de correo activa.
create or replace function public.crear_perfil_al_registrar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  apodo text;
  favorito text;
  equipo_id integer;
begin
  apodo := btrim(coalesce(new.raw_user_meta_data ->> 'nickname', split_part(new.email, '@', 1)));
  if new.email is null or apodo is null or length(apodo) not between 1 and 50 then
    raise exception 'Datos de perfil no válidos';
  end if;
  favorito := new.raw_user_meta_data ->> 'id_equipo_favorito';
  if favorito ~ '^[0-9]{1,9}$' then
    select e.id_equipo into equipo_id from public.equipo e where e.id_equipo = favorito::integer;
  end if;
  insert into public.usuario (id_usuario, email, nickname, id_equipo_favorito)
    values (new.id, new.email, apodo, equipo_id)
    on conflict (id_usuario) do nothing;
  return new;
end $$;
revoke all on function public.crear_perfil_al_registrar() from public, anon, authenticated;
create trigger crear_perfil_al_registrar after insert on auth.users
  for each row execute function public.crear_perfil_al_registrar();

-- Las fechas de actividad las establece el servidor.
create or replace function public.marcar_actualizacion_voto()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.marcar_actualizacion_voto() from public, anon, authenticated;
alter table public.votacion_partido alter column updated_at set default now();
alter table public.votacion_jugador alter column updated_at set default now();
create trigger marcar_actualizacion_partido before update on public.votacion_partido
  for each row execute function public.marcar_actualizacion_voto();
create trigger marcar_actualizacion_jugador before update on public.votacion_jugador
  for each row execute function public.marcar_actualizacion_voto();

-- Permite que el backend compruebe la migración antes de crear cuentas.
create function public.seguridad_accesos_version() returns integer
  language sql stable set search_path = '' as $$ select 1 $$;
revoke all on function public.seguridad_accesos_version() from public, anon, authenticated;
grant execute on function public.seguridad_accesos_version() to anon, authenticated;

commit;
