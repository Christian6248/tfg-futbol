begin;

create table if not exists public.seguimiento (
  id_seguidor uuid not null references public.usuario(id_usuario) on delete cascade,
  id_seguido uuid not null references public.usuario(id_usuario) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (id_seguidor, id_seguido),
  check (id_seguidor <> id_seguido)
);
alter table public.seguimiento enable row level security;
revoke all on public.seguimiento from anon;
grant select, insert, delete on public.seguimiento to authenticated;
create policy seguimiento_lectura on public.seguimiento for select to authenticated
  using ((select auth.uid()) = id_seguidor);
create policy seguimiento_alta on public.seguimiento for insert to authenticated
  with check ((select auth.uid()) = id_seguidor);
create policy seguimiento_baja on public.seguimiento for delete to authenticated
  using ((select auth.uid()) = id_seguidor);

alter table public.votacion_partido add column if not exists updated_at timestamptz;
alter table public.votacion_partido alter column updated_at set default now();
alter table public.votacion_jugador add column if not exists updated_at timestamptz;
alter table public.votacion_jugador alter column updated_at set default now();

create or replace function public.actividad_social_v2(
  p_usuario uuid default null, p_seguidos boolean default false,
  p_limite integer default 20, p_offset integer default 0
) returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  with actividad as (
    select id_usuario, id_partido, id_voto_partido as id, updated_at
    from public.votacion_partido
    union all
    select v.id_usuario, p.id_partido, v.id_voto, v.updated_at
    from public.votacion_jugador v join public.participacion p using (id_participacion)
    where v.nota is not null
  ), agrupada as (
    select a.id_usuario, a.id_partido, max(a.updated_at) as updated_at,
      (array_agg(a.id order by a.updated_at desc nulls last, a.id))[1] as id
    from actividad a
    where (select auth.uid()) is not null
      and (p_usuario is null or a.id_usuario = p_usuario)
      and (not p_seguidos or exists (
        select 1 from public.seguimiento s
        where s.id_seguidor = (select auth.uid()) and s.id_seguido = a.id_usuario
      ))
    group by a.id_usuario, a.id_partido
  ), pagina as (
    select a.*, p.fecha from agrupada a join public.partido p using (id_partido)
    order by a.updated_at desc nulls last, p.fecha desc, a.id_usuario
    limit least(greatest(coalesce(p_limite, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
  ), entradas as (
    select a.*, u.nickname, p.jornada, p.goles_local, p.goles_visitante,
      el.nombre as local_nombre, ev.nombre as visitante_nombre,
      el.id_equipo as local_id, ev.id_equipo as visitante_id,
      el.logo_url as logo_local, ev.logo_url as logo_visitante, v.nota_partido, v.nota_arbitro
    from pagina a join public.usuario u on u.id_usuario = a.id_usuario
    join public.partido p on p.id_partido = a.id_partido
    left join public.equipo el on el.id_equipo = p.id_equipo_local
    left join public.equipo ev on ev.id_equipo = p.id_equipo_visitante
    left join public.votacion_partido v on v.id_usuario = a.id_usuario and v.id_partido = a.id_partido
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'id_usuario', e.id_usuario, 'autor', e.nickname, 'id_partido', e.id_partido,
    'jornada', e.jornada, 'fecha', e.fecha, 'updated_at', e.updated_at,
    'local', e.local_nombre, 'visitante', e.visitante_nombre,
    'logo_local', coalesce(nullif(e.logo_local, ''), 'https://media.api-sports.io/football/teams/' || e.local_id || '.png'),
    'logo_visitante', coalesce(nullif(e.logo_visitante, ''), 'https://media.api-sports.io/football/teams/' || e.visitante_id || '.png'),
    'goles_local', e.goles_local, 'goles_visitante', e.goles_visitante,
    'nota_partido', e.nota_partido, 'nota_arbitro', e.nota_arbitro, 'mvp', null,
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object(
      'id_participacion', pa.id_participacion, 'nombre', j.nombre, 'nota', r.nota
    ) order by r.nota desc, j.nombre), '[]'::jsonb)
      from public.votacion_jugador r join public.participacion pa using (id_participacion)
      join public.jugador j using (id_jugador)
      where r.id_usuario = e.id_usuario and pa.id_partido = e.id_partido)
  ) order by e.updated_at desc nulls last, e.fecha desc, e.id_usuario), '[]'::jsonb) from entradas e
$$;

create or replace function public.detalle_actividad_social_v2(p_id uuid)
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  with referencia as (
    select id_usuario, id_partido from public.votacion_partido where id_voto_partido = p_id
    union all
    select v.id_usuario, p.id_partido from public.votacion_jugador v
    join public.participacion p using (id_participacion) where v.id_voto = p_id
    limit 1
  )
  select jsonb_build_object(
    'id', p_id, 'autor', u.nickname, 'id_partido', p.id_partido, 'jornada', p.jornada,
    'local', el.nombre, 'visitante', ev.nombre, 'id_equipo_local', p.id_equipo_local,
    'id_equipo_visitante', p.id_equipo_visitante, 'goles_local', p.goles_local,
    'goles_visitante', p.goles_visitante, 'nota_partido', v.nota_partido,
    'nota_arbitro', v.nota_arbitro, 'id_participacion_mvp', null,
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object(
      'id_participacion', pa.id_participacion, 'id_equipo', pa.id_equipo,
      'nombre', j.nombre, 'posicion', coalesce(pa.posicion_campo, j.posicion),
      'grid', pa.grid, 'titular', pa.titular, 'nota', r.nota
    ) order by pa.titular desc, pa.id_participacion), '[]'::jsonb)
      from public.participacion pa join public.jugador j using (id_jugador)
      left join public.votacion_jugador r on r.id_participacion = pa.id_participacion and r.id_usuario = ref.id_usuario
      where pa.id_partido = p.id_partido and pa.id_equipo in (p.id_equipo_local, p.id_equipo_visitante))
  )
  from referencia ref join public.usuario u on u.id_usuario = ref.id_usuario
  join public.partido p on p.id_partido = ref.id_partido
  left join public.equipo el on el.id_equipo = p.id_equipo_local
  left join public.equipo ev on ev.id_equipo = p.id_equipo_visitante
  left join public.votacion_partido v on v.id_usuario = ref.id_usuario and v.id_partido = ref.id_partido
  where (select auth.uid()) is not null
$$;
revoke all on function public.actividad_social_v2(uuid, boolean, integer, integer) from public, anon;
revoke all on function public.detalle_actividad_social_v2(uuid) from public, anon;
grant execute on function public.actividad_social_v2(uuid, boolean, integer, integer) to authenticated;
grant execute on function public.detalle_actividad_social_v2(uuid) to authenticated;
commit;
