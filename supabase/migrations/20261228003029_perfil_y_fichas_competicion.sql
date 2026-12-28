-- Desempata los partidos del perfil con las notas del propio usuario a sus jugadores.
create function public.top_partidos_perfil_v2(p_usuario uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with candidatos as materialized (
    select v.id_partido, v.nota_partido::numeric as nota
    from public.votacion_partido v
    where v.id_usuario = p_usuario and v.nota_partido is not null and (select auth.uid()) is not null
    order by v.nota_partido desc fetch first 3 rows with ties
  ), datos as (
    select c.*, p.fecha, coalesce(l.nombre, 'Local') || ' – ' || coalesce(a.nombre, 'Visitante') as nombre,
      l.logo_url, j.media as media_jugadores, j.votos as jugadores_votados,
      m.media as media_comunidad, m.votos as votos_comunidad
    from candidatos c join public.partido p using (id_partido)
    left join public.equipo l on l.id_equipo = p.id_equipo_local
    left join public.equipo a on a.id_equipo = p.id_equipo_visitante
    left join lateral (
      select avg(v.nota::numeric) as media, count(v.nota) as votos from public.votacion_jugador v
      join public.participacion pa using (id_participacion)
      where v.id_usuario = p_usuario and pa.id_partido = c.id_partido and v.nota is not null
    ) j on true
    left join lateral (
      select avg(v.nota_partido::numeric) as media, count(v.nota_partido) as votos
      from public.votacion_partido v where v.id_partido = c.id_partido and v.nota_partido is not null
    ) m on true
  ), seleccion as (
    select *, row_number() over (order by nota desc, media_jugadores desc nulls last,
      media_comunidad desc nulls last, votos_comunidad desc, fecha desc nulls last, id_partido desc) as orden
    from datos
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id_partido, 'nombre', nombre, 'nota', nota,
    'logo_url', logo_url, 'mediaJugadores', round(media_jugadores, 1), 'jugadoresVotados', jugadores_votados,
    'mediaComunidad', round(media_comunidad, 1), 'votosComunidad', votos_comunidad) order by orden), '[]'::jsonb)
  from seleccion where orden <= 3;
$$;
revoke all on function public.top_partidos_perfil_v2(uuid) from public, anon;
grant execute on function public.top_partidos_perfil_v2(uuid) to authenticated;

-- Datos de cada temporada. La interfaz agrupa las fases a partir de la ronda de origen.
create function public.ficha_competicion_v1(p_competicion integer, p_temporada integer) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with partidos as materialized (
    select p.id_partido, p.fecha, p.estado, p.ronda, p.jornada, p.goles_local, p.goles_visitante,
      p.penaltis_local, p.penaltis_visitante, p.id_equipo_local, p.id_equipo_visitante
    from public.partido p where p.id_competicion = p_competicion and p.temporada = p_temporada
  ), notas as (
    select v.id_partido, round(avg(v.nota_partido::numeric), 1) as nota, count(v.nota_partido) as votos
    from public.votacion_partido v join partidos p using (id_partido)
    where v.nota_partido is not null group by v.id_partido
  )
  select jsonb_build_object('competicion', c.id_competicion, 'nombre', c.nombre, 'pais', c.pais,
    'categoria', c.categoria, 'temporada', p_temporada, 'partidos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id_partido, 'fecha', p.fecha, 'estado', p.estado,
        'ronda', p.ronda, 'jornada', p.jornada, 'golesLocal', p.goles_local, 'golesVisitante', p.goles_visitante,
        'penaltisLocal', p.penaltis_local, 'penaltisVisitante', p.penaltis_visitante,
        'local', jsonb_build_object('id', l.id_equipo, 'nombre', l.nombre, 'logo', l.logo_url),
        'visitante', jsonb_build_object('id', a.id_equipo, 'nombre', a.nombre, 'logo', a.logo_url),
        'nota', n.nota, 'votos', coalesce(n.votos, 0)) order by p.fecha, p.id_partido)
      from partidos p join public.equipo l on l.id_equipo = p.id_equipo_local
      join public.equipo a on a.id_equipo = p.id_equipo_visitante left join notas n using (id_partido)
    ), '[]'::jsonb)) from public.competicion c
  where c.id_competicion = p_competicion and exists (
    select 1 from public.competicion_temporada t where t.id_competicion = p_competicion and t.temporada = p_temporada
  );
$$;
revoke all on function public.ficha_competicion_v1(integer,integer) from public;
grant execute on function public.ficha_competicion_v1(integer,integer) to anon, authenticated;

create or replace function futvote_privado.personalizacion_v1(p_accion text, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); total bigint; t text; c text; a text; preferencias jsonb; minimo integer;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  select coalesce(sum(puntos), 0) into total from futvote_privado.puntos_recompensa where usuario = u;
  if p_accion = 'guardar' then
    t := p_datos->>'tema'; c := p_datos->>'campo'; a := p_datos->>'adorno';
    minimo := case t when 'claro' then 0 when 'oscuro' then 0 when 'estadio' then 250
      when 'aurora' then 750 when 'matrix' then 1000 when 'arena' then 1250 when 'navidad' then 1500
      when 'granate' then 1750 when 'halloween' then 2000 when 'oceano' then 2250
      when 'pascua' then 2500 when 'lavanda' then 2750 when 'verano' then 3000 when 'retro' then 3500 end;
    if minimo is null or c is null or c not in ('automatico','carbon','azul')
      or a is null or a not in ('ninguno','nieve','telarana','flores','sol') then
      raise exception 'Personalización no válida' using errcode = '22023'; end if;
    if total < minimo or total < (case c when 'carbon' then 1000 when 'azul' then 1500 else 0 end)
      or total < (case a when 'nieve' then 500 when 'telarana' then 750 when 'flores' then 1000 when 'sol' then 1250 else 0 end) then
      raise exception 'Personalización bloqueada' using errcode = '42501'; end if;
    insert into futvote_privado.personalizacion(usuario, tema, campo, adorno) values (u, t, c, a)
      on conflict (usuario) do update set tema = excluded.tema, campo = excluded.campo, adorno = excluded.adorno;
  elsif p_accion is distinct from 'obtener' then
    raise exception 'Acción desconocida' using errcode = '22023';
  end if;
  select jsonb_build_object('tema', tema, 'campo', campo, 'adorno', adorno) into preferencias
    from futvote_privado.personalizacion where usuario = u;
  return jsonb_build_object('puntos', total, 'preferencias',
    coalesce(preferencias, '{"tema":"claro","campo":"automatico","adorno":"ninguno"}'::jsonb));
end;
$$;

-- Una vista personal de tareas pendientes para todos los grupos del usuario.
create function futvote_privado.panel_retos_v1() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); resultado jsonb;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  with accesibles as (
    select t.*, g.nombre as grupo_nombre, n.valor, n.puntos,
      case when t.resuelto_en is not null then 'resuelto' when t.inicio <= now() then 'esperando'
        when n.valor is null then 'pendiente' else 'pronosticado' end as estado
    from futvote_privado.miembro m join futvote_privado.grupo g on g.id = m.grupo
    join futvote_privado.reto t on t.grupo = g.id
    left join futvote_privado.pronostico n on n.reto = t.id and n.usuario = u where m.usuario = u
  ), elegidos as (
    select * from accesibles order by case estado when 'pendiente' then 0 when 'pronosticado' then 1
      when 'esperando' then 2 else 3 end, inicio desc limit 50
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'grupo', t.grupo, 'nombreGrupo', t.grupo_nombre,
    'local', l.nombre, 'visitante', a.nombre, 'inicio', t.inicio, 'cierre', t.inicio + interval '24 hours',
    'estado', t.estado, 'valor', t.valor, 'puntos', t.puntos, 'objetivo', t.objetivo)
    order by case t.estado when 'pendiente' then 0 when 'pronosticado' then 1 when 'esperando' then 2 else 3 end,
      t.inicio desc), '[]'::jsonb) into resultado
  from elegidos t join public.partido p on p.id_partido = t.partido
  join public.equipo l on l.id_equipo = p.id_equipo_local join public.equipo a on a.id_equipo = p.id_equipo_visitante;
  return resultado;
end;
$$;
create function public.panel_retos_v1() returns jsonb language sql stable security invoker set search_path = '' as $$
  select futvote_privado.panel_retos_v1();
$$;
revoke all on function futvote_privado.panel_retos_v1(), public.panel_retos_v1() from public, anon;
grant execute on function futvote_privado.panel_retos_v1(), public.panel_retos_v1() to authenticated;
