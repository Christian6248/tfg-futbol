-- Ejecutar en Supabase antes de habilitar el feed y la votación MVP.
begin;

-- Las restricciones de unicidad son necesarias para los upserts existentes.
-- Si existen duplicados históricos, revisar esos datos antes de aplicar la migración.
create unique index if not exists votacion_partido_usuario_unico
  on public.votacion_partido (id_partido, id_usuario);
create unique index if not exists votacion_jugador_usuario_unico
  on public.votacion_jugador (id_usuario, id_participacion);
create unique index if not exists participacion_partido_id_unico
  on public.participacion (id_partido, id_participacion);

alter table public.votacion_partido
  add column if not exists id_participacion_mvp integer,
  add column if not exists updated_at timestamptz;
alter table public.votacion_partido alter column updated_at set default now();

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'votacion_partido_mvp_del_partido') then
    alter table public.votacion_partido add constraint votacion_partido_mvp_del_partido
      foreign key (id_partido, id_participacion_mvp)
      references public.participacion (id_partido, id_participacion);
  end if;
end $$;

create or replace function public.actualizar_fecha_votacion_partido()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists fecha_votacion_partido on public.votacion_partido;
create trigger fecha_votacion_partido before update on public.votacion_partido
  for each row execute function public.actualizar_fecha_votacion_partido();

create table if not exists public.seguimiento (
  id_seguidor uuid not null references public.usuario(id_usuario) on delete cascade,
  id_seguido uuid not null references public.usuario(id_usuario) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (id_seguidor, id_seguido),
  check (id_seguidor <> id_seguido)
);
alter table public.seguimiento enable row level security;
drop policy if exists seguimiento_lectura_propia on public.seguimiento;
create policy seguimiento_lectura_propia on public.seguimiento for select to authenticated
  using (id_seguidor = auth.uid());
drop policy if exists seguimiento_insertar_propio on public.seguimiento;
create policy seguimiento_insertar_propio on public.seguimiento for insert to authenticated
  with check (id_seguidor = auth.uid());
drop policy if exists seguimiento_borrar_propio on public.seguimiento;
create policy seguimiento_borrar_propio on public.seguimiento for delete to authenticated
  using (id_seguidor = auth.uid());
grant select, insert, delete on public.seguimiento to authenticated;

-- Solo expone el identificador y el nombre público de cada perfil.
create or replace function public.buscar_perfiles_sociales(p_texto text)
returns table(id_usuario uuid, nickname text, siguiendo boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select u.id_usuario, u.nickname::text,
    exists(select 1 from public.seguimiento s where s.id_seguidor = auth.uid() and s.id_seguido = u.id_usuario)
  from public.usuario u
  where auth.uid() is not null and u.id_usuario <> auth.uid()
    and length(trim(p_texto)) >= 2 and strpos(lower(u.nickname), lower(trim(p_texto))) > 0
  order by u.nickname, u.id_usuario limit 20
$$;

-- Una entrada por usuario y partido. Las notas individuales viajan dentro de la entrada.
create or replace function public.feed_social(p_limite integer default 20, p_offset integer default 0)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with pagina as (
    select v.*, u.nickname, p.jornada, p.fecha, p.goles_local, p.goles_visitante,
      el.nombre as local_nombre, ev.nombre as visitante_nombre
    from public.votacion_partido v
    join public.seguimiento s on s.id_seguido = v.id_usuario and s.id_seguidor = auth.uid()
    join public.usuario u on u.id_usuario = v.id_usuario
    join public.partido p on p.id_partido = v.id_partido
    left join public.equipo el on el.id_equipo = p.id_equipo_local
    left join public.equipo ev on ev.id_equipo = p.id_equipo_visitante
    where auth.uid() is not null
    order by v.updated_at desc nulls last, v.id_voto_partido desc
    limit least(greatest(coalesce(p_limite, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id_voto_partido, 'autor', v.nickname, 'id_usuario', v.id_usuario,
    'id_partido', v.id_partido, 'jornada', v.jornada, 'fecha', v.fecha,
    'updated_at', v.updated_at, 'local', v.local_nombre, 'visitante', v.visitante_nombre,
    'goles_local', v.goles_local, 'goles_visitante', v.goles_visitante,
    'nota_partido', v.nota_partido, 'nota_arbitro', v.nota_arbitro,
    'mvp', (select jsonb_build_object('id_participacion', p.id_participacion, 'nombre', j.nombre)
      from public.participacion p join public.jugador j on j.id_jugador = p.id_jugador
      where p.id_participacion = v.id_participacion_mvp and p.id_partido = v.id_partido),
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object('nombre', j.nombre, 'nota', r.nota)
      order by r.nota desc, j.nombre), '[]'::jsonb)
      from public.votacion_jugador r join public.participacion p on p.id_participacion = r.id_participacion
      join public.jugador j on j.id_jugador = p.id_jugador
      where r.id_usuario = v.id_usuario and p.id_partido = v.id_partido)
  ) order by v.updated_at desc nulls last, v.id_voto_partido desc), '[]'::jsonb)
  from pagina v
$$;
revoke all on function public.buscar_perfiles_sociales(text) from public, anon;
revoke all on function public.feed_social(integer, integer) from public, anon;
grant execute on function public.buscar_perfiles_sociales(text) to authenticated;
grant execute on function public.feed_social(integer, integer) to authenticated;
commit;
