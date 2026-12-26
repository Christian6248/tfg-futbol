-- Las consultas devuelven únicamente agregados públicos, respetando las políticas RLS.
create or replace function public.grupo_posicion_ranking(p_posicion text)
returns text language sql immutable security invoker set search_path = '' as $$
  select case
    when lower(trim(p_posicion)) ~ '(goal|porter|^g$|^gk$)' then 'Portero'
    when lower(trim(p_posicion)) ~ '(def|^d$)' then 'Defensa'
    when lower(trim(p_posicion)) ~ '(mid|medio|centro|^m$)' then 'Centrocampista'
    when lower(trim(p_posicion)) ~ '(att|for|delant|^f$|^a$)' then 'Delantero'
    else coalesce(nullif(trim(p_posicion), ''), 'Futbolista') end
$$;

create or replace function public.ranking_comunidad_v1(
  p_tipo text, p_competicion integer default null, p_temporada integer default null,
  p_posicion text default null, p_equipo text default null
) returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_datos jsonb;
  v_equipos jsonb;
begin
  if p_tipo = 'jugadores' then
    with votos as (
      select j.id_jugador, j.nombre, coalesce(e.nombre, 'Equipo Desconocido') as equipo,
        public.grupo_posicion_ranking(coalesce(nullif(trim(pa.posicion_campo), ''), j.posicion)) as posicion,
        pa.id_participacion, p.fecha, v.nota
      from public.votacion_jugador v
      join public.participacion pa on pa.id_participacion = v.id_participacion
      join public.partido p on p.id_partido = pa.id_partido
      join public.jugador j on j.id_jugador = pa.id_jugador
      left join public.equipo e on e.id_equipo = pa.id_equipo
      where v.nota is not null
        and ((p_competicion is null and p.id_competicion is null)
          or (p.id_competicion = p_competicion and p.temporada = p_temporada))
    ), filtrados as (
      select * from votos
      where (p_posicion is null or posicion = public.grupo_posicion_ranking(p_posicion))
        and (p_equipo is null or strpos(lower(equipo), lower(trim(p_equipo))) > 0)
    ), medias as (
      select id_jugador, round(avg(nota)::numeric, 2) as nota_media, count(*) as votos
      from filtrados group by id_jugador having count(*) >= 3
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
      select a.id_arbitro, a.nombre, round(avg(v.nota_arbitro)::numeric, 2) as "notaMedia", count(*) as "votosEmitidos"
      from public.votacion_partido v join public.partido p using (id_partido)
      join public.arbitro a on a.id_arbitro = p.id_arbitro
      where v.nota_arbitro is not null and ((p_competicion is null and p.id_competicion is null)
        or (p.id_competicion = p_competicion and p.temporada = p_temporada))
      group by a.id_arbitro, a.nombre order by "notaMedia" desc, a.id_arbitro limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_arbitro), '[]'::jsonb)
      into v_datos from seleccion s;
  elsif p_tipo = 'partidos' then
    with seleccion as (
      select p.id_partido, p.jornada, p.ronda,
        coalesce(l.nombre, 'Local') || ' vs ' || coalesce(a.nombre, 'Visitante') as partido,
        coalesce(p.goles_local::text, 'null') || ' - ' || coalesce(p.goles_visitante::text, 'null') as resultado,
        round(avg(v.nota_partido)::numeric, 2) as "notaMedia", count(*) as "votosEmitidos"
      from public.votacion_partido v join public.partido p using (id_partido)
      left join public.equipo l on l.id_equipo = p.id_equipo_local
      left join public.equipo a on a.id_equipo = p.id_equipo_visitante
      where v.nota_partido is not null and ((p_competicion is null and p.id_competicion is null)
        or (p.id_competicion = p_competicion and p.temporada = p_temporada))
      group by p.id_partido, p.jornada, p.ronda, l.nombre, a.nombre, p.goles_local, p.goles_visitante
      order by "notaMedia" desc, p.id_partido limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_partido), '[]'::jsonb)
      into v_datos from seleccion s;
  elsif p_tipo = 'equipos' then
    with votos as (
      select unnest(array[p.id_equipo_local, p.id_equipo_visitante]) as id_equipo, v.nota_partido
      from public.votacion_partido v join public.partido p using (id_partido)
      where v.nota_partido is not null and ((p_competicion is null and p.id_competicion is null)
        or (p.id_competicion = p_competicion and p.temporada = p_temporada))
    ), seleccion as (
      select e.id_equipo, e.nombre, e.logo_url, round(avg(v.nota_partido)::numeric, 2) as "notaMedia", count(*) as "votosEmitidos"
      from votos v join public.equipo e using (id_equipo)
      group by e.id_equipo, e.nombre, e.logo_url order by "notaMedia" desc, e.id_equipo limit 20
    ) select coalesce(jsonb_agg(to_jsonb(s) order by s."notaMedia" desc, s.id_equipo), '[]'::jsonb)
      into v_datos from seleccion s;
  else
    raise exception 'Tipo de ranking no válido' using errcode = '22023';
  end if;
  return jsonb_build_object('datos', v_datos);
end;
$$;

create or replace function public.medias_partidos_publicas(p_ids integer[])
returns table (id_partido integer, nota_media numeric, total_votos bigint, suma_notas numeric)
language sql stable security invoker set search_path = '' as $$
  select v.id_partido, round(avg(v.nota_partido)::numeric, 1), count(*), sum(v.nota_partido)::numeric
  from public.votacion_partido v
  where cardinality(p_ids) <= 300 and v.id_partido = any(p_ids) and v.nota_partido is not null
  group by v.id_partido
$$;

revoke all on function public.grupo_posicion_ranking(text) from public;
revoke all on function public.ranking_comunidad_v1(text, integer, integer, text, text) from public;
revoke all on function public.medias_partidos_publicas(integer[]) from public;
grant execute on function public.grupo_posicion_ranking(text) to anon, authenticated;
grant execute on function public.ranking_comunidad_v1(text, integer, integer, text, text) to anon, authenticated;
grant execute on function public.medias_partidos_publicas(integer[]) to anon, authenticated;
