-- Aplicar después de 20261216_detalle_valoracion_social.sql. Añade eventos del partido.
create or replace function public.detalle_valoracion_social(p_id uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', v.id_voto_partido, 'autor', u.nickname, 'id_partido', p.id_partido,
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
      left join public.votacion_jugador r on r.id_participacion = pa.id_participacion and r.id_usuario = v.id_usuario
      where pa.id_partido = p.id_partido and pa.id_equipo in (p.id_equipo_local, p.id_equipo_visitante))
  )
  from public.votacion_partido v
  join public.usuario u on u.id_usuario = v.id_usuario
  join public.partido p on p.id_partido = v.id_partido
  left join public.equipo el on el.id_equipo = p.id_equipo_local
  left join public.equipo ev on ev.id_equipo = p.id_equipo_visitante
  where v.id_voto_partido = p_id and auth.uid() is not null
    and (v.id_usuario = auth.uid() or exists (
      select 1 from public.seguimiento s where s.id_seguidor = auth.uid() and s.id_seguido = v.id_usuario
    ))
$$;
revoke all on function public.detalle_valoracion_social(uuid) from public, anon;
grant execute on function public.detalle_valoracion_social(uuid) to authenticated;

