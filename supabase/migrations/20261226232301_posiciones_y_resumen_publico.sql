begin;

-- La clasificación usa la posición habitual. La posición de cada alineación se conserva.
CREATE OR REPLACE FUNCTION public.ranking_comunidad_v1(p_tipo text, p_competicion integer DEFAULT NULL::integer, p_temporada integer DEFAULT NULL::integer, p_posicion text DEFAULT NULL::text, p_equipo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare
  v_datos jsonb;
  v_equipos jsonb;
begin
  if p_tipo = 'jugadores' then
    with votos as (
      select j.id_jugador, j.nombre, coalesce(e.nombre, 'Equipo Desconocido') as equipo,
        public.grupo_posicion_ranking(case when lower(coalesce(trim(j.posicion), '')) not in ('', 'unknown') then j.posicion else pa.posicion_campo end) as posicion,
        pa.id_participacion, p.fecha, v.suma_notas, v.total_votos
      from public.resumen_votos_jugador v
      join public.participacion pa on pa.id_participacion = v.id_participacion
      join public.partido p on p.id_partido = pa.id_partido
      join public.jugador j on j.id_jugador = pa.id_jugador
      left join public.equipo e on e.id_equipo = pa.id_equipo
      where v.total_votos > 0
        and ((p_competicion is null and p.id_competicion is null)
          or (p.id_competicion = p_competicion and p.temporada = p_temporada))
    ), filtrados as (
      select * from votos
      where (p_posicion is null or posicion = public.grupo_posicion_ranking(p_posicion))
        and (p_equipo is null or strpos(lower(equipo), lower(trim(p_equipo))) > 0)
    ), medias as (
      select id_jugador, round(sum(suma_notas)::numeric / sum(total_votos), 2) as nota_media, sum(total_votos) as votos
      from filtrados group by id_jugador having sum(total_votos) >= 3
    ), referencias as (
      select distinct on (id_jugador) id_jugador, nombre, posicion, equipo
      from filtrados order by id_jugador, fecha desc nulls last, id_participacion desc
    ), seleccion as (
      select m.id_jugador, r.nombre, r.posicion, r.equipo, m.nota_media as "notaMedia", m.votos as "votosEmitidos"
      from medias m join referencias r using (id_jugador)
      order by m.nota_media desc, m.id_jugador limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_jugador), '[]'::jsonb)
      into v_datos from seleccion s;
    select coalesce(jsonb_agg(nombre order by nombre), '[]'::jsonb) into v_equipos from public.equipo;
    return jsonb_build_object('datos', v_datos, 'equipos', v_equipos);
  elsif p_tipo = 'arbitros' then
    with seleccion as (
      select a.id_arbitro, a.nombre, round(sum(v.suma_arbitro)::numeric / sum(v.votos_arbitro), 2) as "notaMedia", sum(v.votos_arbitro) as "votosEmitidos"
      from public.resumen_votos_partido v join public.partido p using (id_partido)
      join public.arbitro a on a.id_arbitro = p.id_arbitro
      where v.votos_arbitro > 0 and ((p_competicion is null and p.id_competicion is null)
        or (p.id_competicion = p_competicion and p.temporada = p_temporada))
      group by a.id_arbitro, a.nombre order by "notaMedia" desc, a.id_arbitro limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_arbitro), '[]'::jsonb)
      into v_datos from seleccion s;
  elsif p_tipo = 'partidos' then
    with seleccion as (
      select p.id_partido, p.jornada, p.ronda,
        coalesce(l.nombre, 'Local') || ' vs ' || coalesce(a.nombre, 'Visitante') as partido,
        coalesce(p.goles_local::text, 'null') || ' - ' || coalesce(p.goles_visitante::text, 'null') as resultado,
        round(sum(v.suma_partido)::numeric / sum(v.votos_partido), 2) as "notaMedia", sum(v.votos_partido) as "votosEmitidos"
      from public.resumen_votos_partido v join public.partido p using (id_partido)
      left join public.equipo l on l.id_equipo = p.id_equipo_local
      left join public.equipo a on a.id_equipo = p.id_equipo_visitante
      where v.votos_partido > 0 and ((p_competicion is null and p.id_competicion is null)
        or (p.id_competicion = p_competicion and p.temporada = p_temporada))
      group by p.id_partido, p.jornada, p.ronda, l.nombre, a.nombre, p.goles_local, p.goles_visitante
      order by "notaMedia" desc, p.id_partido limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_partido), '[]'::jsonb)
      into v_datos from seleccion s;
  elsif p_tipo = 'equipos' then
    with votos as (
      select unnest(array[p.id_equipo_local, p.id_equipo_visitante]) as id_equipo, v.suma_partido, v.votos_partido
      from public.resumen_votos_partido v join public.partido p using (id_partido)
      where v.votos_partido > 0 and ((p_competicion is null and p.id_competicion is null)
        or (p.id_competicion = p_competicion and p.temporada = p_temporada))
    ), seleccion as (
      select e.id_equipo, e.nombre, e.logo_url, round(sum(v.suma_partido)::numeric / sum(v.votos_partido), 2) as "notaMedia", sum(v.votos_partido) as "votosEmitidos"
      from votos v join public.equipo e using (id_equipo)
      group by e.id_equipo, e.nombre, e.logo_url order by "notaMedia" desc, e.id_equipo limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_equipo), '[]'::jsonb)
      into v_datos from seleccion s;
  else
    raise exception 'Tipo de ranking no válido' using errcode = '22023';
  end if;
  return jsonb_build_object('datos', v_datos);
end;
$function$;


-- Resumen para perfiles visibles a miembros autenticados de la comunidad.
create or replace function public.resumen_perfil_publico_v1(p_usuario uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  with favorito as (
    select id_equipo_favorito as id from public.usuario
    where id_usuario = p_usuario and (select auth.uid()) is not null
  ), notas_jugador as materialized (
    select v.nota::numeric as nota, p.id_equipo, p.id_jugador,
      j.nombre as jugador, e.nombre as equipo, e.logo_url
    from public.votacion_jugador v
    join public.participacion p using (id_participacion)
    join public.jugador j using (id_jugador)
    join public.equipo e on e.id_equipo = p.id_equipo
    where v.id_usuario = p_usuario and v.nota is not null and exists (select 1 from favorito)
  ), notas_partido as materialized (
    select v.id_partido, v.nota_partido::numeric as nota, v.nota_arbitro::numeric as arbitro,
      l.nombre as local, a.nombre as visitante, l.logo_url
    from public.votacion_partido v join public.partido p using (id_partido)
    left join public.equipo l on l.id_equipo = p.id_equipo_local
    left join public.equipo a on a.id_equipo = p.id_equipo_visitante
    where v.id_usuario = p_usuario and exists (select 1 from favorito)
  ), resumen_jugador as (
    select count(*) as total,
      count(*) filter (where id_equipo = (select id from favorito)) as favoritos,
      count(*) filter (where id_equipo <> (select id from favorito)) as resto,
      round(avg(nota), 1) as media,
      round(avg(nota) filter (where id_equipo = (select id from favorito)), 1) as media_favorito,
      round(avg(nota) filter (where id_equipo <> (select id from favorito)), 1) as media_resto
    from notas_jugador
  ), resumen_partido as (
    select count(nota) as partidos, count(arbitro) as arbitros,
      round(avg(nota), 1) as media_partidos, round(avg(arbitro), 1) as media_arbitros
    from notas_partido
  ), top_jugadores as (
    select id_jugador as id, jugador as nombre, round(avg(nota), 1) as nota, count(*) as votos
    from notas_jugador group by id_jugador, jugador order by nota desc, votos desc, id limit 3
  ), top_clubes as (
    select id_equipo as id, equipo as nombre, logo_url, round(avg(nota), 1) as nota, count(*) as votos
    from notas_jugador group by id_equipo, equipo, logo_url order by nota desc, votos desc, id limit 3
  ), top_partidos as (
    select id_partido as id, coalesce(local,'Local') || ' – ' || coalesce(visitante,'Visitante') as nombre, nota, logo_url
    from notas_partido where nota is not null order by nota desc, id limit 3
  )
  select jsonb_build_object(
    'partidos', p.partidos, 'jugadores', j.total, 'arbitros', p.arbitros,
    'mediaPartidos', p.media_partidos, 'mediaJugadores', j.media, 'mediaArbitros', p.media_arbitros,
    'favoritos', j.favoritos, 'resto', j.resto, 'mediaFavorito', j.media_favorito, 'mediaResto', j.media_resto,
    'topJugadores', coalesce((select jsonb_agg(to_jsonb(t) order by nota desc, votos desc, id) from top_jugadores t), '[]'::jsonb),
    'topClubes', coalesce((select jsonb_agg(to_jsonb(t) order by nota desc, votos desc, id) from top_clubes t), '[]'::jsonb),
    'topPartidos', coalesce((select jsonb_agg(to_jsonb(t) order by nota desc, id) from top_partidos t), '[]'::jsonb)
  ) from resumen_jugador j cross join resumen_partido p;
$$;
revoke all on function public.resumen_perfil_publico_v1(uuid) from public, anon;
grant execute on function public.resumen_perfil_publico_v1(uuid) to authenticated;

commit;
