-- La selección nacional no sustituye al último club registrado.
create or replace function public.buscar_jugadores_v2(
  p_texto text default '', p_pais text default null, p_competicion integer default null,
  p_equipo integer default null, p_posiciones text[] default null,
  p_ultimo integer default 0, p_limite integer default 16
) returns table(id_jugador integer, nombre text, posicion text, nacionalidad text,
  foto_url text, id_equipo integer, equipo text, equipo_logo text)
language sql stable security invoker set search_path = '' as $$
  select j.id_jugador, j.nombre::text, j.posicion::text, j.nacionalidad, j.foto_url,
    club.id_equipo, club.nombre, club.logo_url
  from public.jugador j
  left join lateral (
    select e.id_equipo, e.nombre::text, e.logo_url::text
    from public.participacion a
    join public.partido p on p.id_partido = a.id_partido
    join public.equipo e on e.id_equipo = a.id_equipo
    left join public.competicion c on c.id_competicion = p.id_competicion
    where a.id_jugador = j.id_jugador and p.fecha <= (now() at time zone 'UTC')
      and coalesce(c.categoria, '') <> 'selecciones'
    order by p.fecha desc, p.id_partido desc, a.id_participacion desc limit 1
  ) club on true
  where j.id_jugador > greatest(coalesce(p_ultimo, 0), 0)
    and (coalesce(p_texto, '') = '' or j.nombre ilike '%' || p_texto || '%')
    and (p_pais is null or j.nacionalidad = p_pais)
    and (p_posiciones is null or j.posicion = any(p_posiciones))
    and (p_equipo is null or club.id_equipo = p_equipo)
    and (p_competicion is null or exists (
      select 1 from public.participacion a join public.partido p on p.id_partido = a.id_partido
      where a.id_jugador = j.id_jugador and p.id_competicion = p_competicion
        and (p_equipo is null or a.id_equipo = p_equipo)
    ))
  order by j.id_jugador limit least(greatest(coalesce(p_limite, 16), 1), 101);
$$;
