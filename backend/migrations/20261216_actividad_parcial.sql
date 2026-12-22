-- Aplicar después de las migraciones del feed social y del detalle con eventos.
begin;

alter table public.votacion_partido
  alter column nota_partido type numeric(3,1) using nota_partido::numeric,
  alter column nota_arbitro type numeric(3,1) using nota_arbitro::numeric,
  alter column nota_partido drop not null,
  alter column nota_arbitro drop not null;
alter table public.votacion_jugador alter column nota type numeric(3,1) using nota::numeric;
alter table public.votacion_jugador add column if not exists updated_at timestamptz;
alter table public.votacion_jugador alter column updated_at set default now();
create or replace function public.actualizar_fecha_votacion_jugador()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists fecha_votacion_jugador on public.votacion_jugador;
create trigger fecha_votacion_jugador before update on public.votacion_jugador
  for each row execute function public.actualizar_fecha_votacion_jugador();

-- Una entrada por persona y partido, incluso sin nota global.
create or replace function public.feed_social(p_limite integer default 20, p_offset integer default 0)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with actividad as (
    select v.id_usuario, v.id_partido, v.updated_at
    from public.votacion_partido v
    where v.nota_partido is not null or v.nota_arbitro is not null or v.id_participacion_mvp is not null
    union all
    select r.id_usuario, p.id_partido, r.updated_at
    from public.votacion_jugador r join public.participacion p on p.id_participacion = r.id_participacion
    where r.nota is not null
  ), pagina as (
    select a.id_usuario, a.id_partido, max(a.updated_at) as updated_at
    from actividad a join public.seguimiento s on s.id_seguido = a.id_usuario and s.id_seguidor = auth.uid()
    where auth.uid() is not null
    group by a.id_usuario, a.id_partido
    order by max(a.updated_at) desc nulls last, a.id_partido desc, a.id_usuario
    limit least(greatest(coalesce(p_limite, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
  ), entradas as (
    select a.*, u.nickname, p.jornada, p.fecha, p.goles_local, p.goles_visitante,
      el.nombre as local_nombre, ev.nombre as visitante_nombre, v.nota_partido, v.nota_arbitro,
      v.id_participacion_mvp,
      coalesce(v.id_voto_partido, (select r.id_voto from public.votacion_jugador r
        join public.participacion pa on pa.id_participacion = r.id_participacion
        where r.id_usuario = a.id_usuario and pa.id_partido = a.id_partido and r.nota is not null
        order by r.updated_at desc nulls last, r.id_voto desc limit 1)) as id
    from pagina a join public.usuario u on u.id_usuario = a.id_usuario
    join public.partido p on p.id_partido = a.id_partido
    left join public.equipo el on el.id_equipo = p.id_equipo_local
    left join public.equipo ev on ev.id_equipo = p.id_equipo_visitante
    left join public.votacion_partido v on v.id_usuario = a.id_usuario and v.id_partido = a.id_partido
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', v.id, 'autor', v.nickname, 'id_usuario', v.id_usuario, 'id_partido', v.id_partido,
    'jornada', v.jornada, 'fecha', v.fecha, 'updated_at', v.updated_at,
    'local', v.local_nombre, 'visitante', v.visitante_nombre,
    'goles_local', v.goles_local, 'goles_visitante', v.goles_visitante,
    'nota_partido', v.nota_partido, 'nota_arbitro', v.nota_arbitro,
    'mvp', (select jsonb_build_object('id_participacion', p.id_participacion, 'nombre', j.nombre)
      from public.participacion p join public.jugador j on j.id_jugador = p.id_jugador
      where p.id_participacion = v.id_participacion_mvp and p.id_partido = v.id_partido),
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object('id_participacion', p.id_participacion,
      'nombre', j.nombre, 'nota', r.nota) order by r.nota desc, j.nombre, p.id_participacion), '[]'::jsonb)
      from public.votacion_jugador r join public.participacion p on p.id_participacion = r.id_participacion
      join public.jugador j on j.id_jugador = p.id_jugador
      where r.id_usuario = v.id_usuario and p.id_partido = v.id_partido and r.nota is not null)
  ) order by v.updated_at desc nulls last, v.id_partido desc, v.id_usuario), '[]'::jsonb)
  from entradas v
$$;

-- El identificador puede pertenecer al voto global o a un voto de jugador.
create or replace function public.detalle_valoracion_social(p_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with referencia as (
    select v.id_usuario, v.id_partido from public.votacion_partido v where v.id_voto_partido = p_id
    union all
    select r.id_usuario, p.id_partido from public.votacion_jugador r
    join public.participacion p on p.id_participacion = r.id_participacion where r.id_voto = p_id
    limit 1
  )
  select jsonb_build_object(
    'id', p_id, 'autor', u.nickname, 'id_partido', p.id_partido,
    'jornada', p.jornada, 'local', el.nombre, 'visitante', ev.nombre,
    'id_equipo_local', p.id_equipo_local, 'id_equipo_visitante', p.id_equipo_visitante,
    'goles_local', p.goles_local, 'goles_visitante', p.goles_visitante,
    'nota_partido', v.nota_partido, 'nota_arbitro', v.nota_arbitro,
    'id_participacion_mvp', v.id_participacion_mvp,
    'jugadores', (select coalesce(jsonb_agg(jsonb_build_object(
      'id_participacion', pa.id_participacion, 'id_equipo', pa.id_equipo,
      'nombre', j.nombre, 'posicion', coalesce(pa.posicion_campo, j.posicion),
      'grid', pa.grid, 'titular', pa.titular, 'nota', r.nota,
      'goles', (select count(*) from public.evento_partido e where e.id_partido = p.id_partido and e.id_jugador = pa.id_jugador and e.tipo_evento = 'GOL'),
      'asistencias', (select count(*) from public.evento_partido e where e.id_partido = p.id_partido and e.id_jugador = pa.id_jugador and e.tipo_evento = 'ASISTENCIA'),
      'amarillas', (select count(*) from public.evento_partido e where e.id_partido = p.id_partido and e.id_jugador = pa.id_jugador and e.tipo_evento = 'TARJETA_AMARILLA'),
      'rojas', (select count(*) from public.evento_partido e where e.id_partido = p.id_partido and e.id_jugador = pa.id_jugador and e.tipo_evento = 'TARJETA_ROJA')
    ) order by pa.titular desc, pa.id_participacion), '[]'::jsonb)
      from public.participacion pa join public.jugador j on j.id_jugador = pa.id_jugador
      left join public.votacion_jugador r on r.id_participacion = pa.id_participacion and r.id_usuario = a.id_usuario
      where pa.id_partido = p.id_partido and pa.id_equipo in (p.id_equipo_local, p.id_equipo_visitante))
  )
  from referencia a join public.usuario u on u.id_usuario = a.id_usuario
  join public.partido p on p.id_partido = a.id_partido
  left join public.votacion_partido v on v.id_usuario = a.id_usuario and v.id_partido = a.id_partido
  left join public.equipo el on el.id_equipo = p.id_equipo_local
  left join public.equipo ev on ev.id_equipo = p.id_equipo_visitante
  where auth.uid() is not null and (a.id_usuario = auth.uid() or exists (
    select 1 from public.seguimiento s where s.id_seguidor = auth.uid() and s.id_seguido = a.id_usuario
  ))
$$;
revoke all on function public.feed_social(integer, integer) from public, anon;
revoke all on function public.detalle_valoracion_social(uuid) from public, anon;
grant execute on function public.feed_social(integer, integer) to authenticated;
grant execute on function public.detalle_valoracion_social(uuid) to authenticated;
commit;
