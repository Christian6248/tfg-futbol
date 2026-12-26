begin;

-- El bloqueo impide perder votos entre la carga inicial y la creación de los disparadores.
lock table public.votacion_jugador, public.votacion_partido in share row exclusive mode;

create table public.resumen_votos_jugador (
  id_participacion integer primary key references public.participacion(id_participacion) on delete cascade,
  suma_notas bigint not null,
  total_votos bigint not null check (total_votos >= 0)
);
create table public.resumen_votos_partido (
  id_partido integer primary key references public.partido(id_partido) on delete cascade,
  suma_partido bigint not null,
  votos_partido bigint not null check (votos_partido >= 0),
  suma_arbitro bigint not null,
  votos_arbitro bigint not null check (votos_arbitro >= 0)
);

insert into public.resumen_votos_jugador
  select id_participacion, sum(nota), count(*) from public.votacion_jugador
  where nota is not null and id_participacion is not null group by id_participacion;
insert into public.resumen_votos_partido
  select id_partido, coalesce(sum(nota_partido),0), count(nota_partido),
    coalesce(sum(nota_arbitro),0), count(nota_arbitro)
  from public.votacion_partido where id_partido is not null group by id_partido;

alter table public.resumen_votos_jugador enable row level security;
alter table public.resumen_votos_partido enable row level security;
create policy resumen_jugador_lectura on public.resumen_votos_jugador for select to anon, authenticated using (true);
create policy resumen_partido_lectura on public.resumen_votos_partido for select to anon, authenticated using (true);
revoke all on public.resumen_votos_jugador, public.resumen_votos_partido from anon, authenticated;
grant select on public.resumen_votos_jugador, public.resumen_votos_partido to anon, authenticated;

create function public.actualizar_resumen_jugador()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE','DELETE') then
    if old.id_participacion is not null and old.nota is not null then
      update public.resumen_votos_jugador set suma_notas = suma_notas - old.nota,
        total_votos = total_votos - 1 where id_participacion = old.id_participacion;
    end if;
  end if;
  if tg_op in ('INSERT','UPDATE') then
    if new.id_participacion is not null and new.nota is not null then
      insert into public.resumen_votos_jugador as r values (new.id_participacion, new.nota, 1)
      on conflict (id_participacion) do update set suma_notas = r.suma_notas + excluded.suma_notas,
        total_votos = r.total_votos + 1;
    end if;
  end if;
  return null;
end;
$$;
create function public.actualizar_resumen_partido()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE','DELETE') then
    if old.id_partido is not null then
      update public.resumen_votos_partido set
        suma_partido = suma_partido - coalesce(old.nota_partido,0),
        votos_partido = votos_partido - (case when old.nota_partido is null then 0 else 1 end),
        suma_arbitro = suma_arbitro - coalesce(old.nota_arbitro,0),
        votos_arbitro = votos_arbitro - (case when old.nota_arbitro is null then 0 else 1 end)
      where id_partido = old.id_partido;
    end if;
  end if;
  if tg_op in ('INSERT','UPDATE') then
    if new.id_partido is not null then
      insert into public.resumen_votos_partido as r values (new.id_partido, coalesce(new.nota_partido,0),
        case when new.nota_partido is null then 0 else 1 end, coalesce(new.nota_arbitro,0),
        case when new.nota_arbitro is null then 0 else 1 end)
      on conflict (id_partido) do update set suma_partido = r.suma_partido + excluded.suma_partido,
        votos_partido = r.votos_partido + excluded.votos_partido,
        suma_arbitro = r.suma_arbitro + excluded.suma_arbitro,
        votos_arbitro = r.votos_arbitro + excluded.votos_arbitro;
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.actualizar_resumen_jugador() from public;
revoke all on function public.actualizar_resumen_partido() from public;
create trigger votacion_jugador_resumen after insert or update or delete on public.votacion_jugador
  for each row execute function public.actualizar_resumen_jugador();
create trigger votacion_partido_resumen after insert or update or delete on public.votacion_partido
  for each row execute function public.actualizar_resumen_partido();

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
$$;


create or replace function public.medias_partidos_publicas(p_ids integer[])
returns table (id_partido integer, nota_media numeric, total_votos bigint, suma_notas numeric)
language sql stable security invoker set search_path = '' as $$
  select r.id_partido, round(r.suma_partido::numeric / nullif(r.votos_partido,0), 1),
    r.votos_partido, r.suma_partido::numeric
  from public.resumen_votos_partido r
  where cardinality(p_ids) <= 300 and r.id_partido = any(p_ids) and r.votos_partido > 0
$$;

commit;
