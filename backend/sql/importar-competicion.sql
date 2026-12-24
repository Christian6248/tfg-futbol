do $futvote$
declare
  carga jsonb := __CARGA__;
begin
  if not exists (select 1 from public.competicion where id_competicion = (carga->>'id_competicion')::integer) then
    raise exception 'La competición no está registrada';
  end if;

  -- Un identificador existente debe representar el mismo partido.
  if exists (
    select 1
    from jsonb_to_recordset(carga->'partidos') as x(
      id_partido integer, id_equipo_local integer, id_equipo_visitante integer, fecha timestamptz)
    join public.partido p using (id_partido)
    where p.id_equipo_local is distinct from x.id_equipo_local
       or p.id_equipo_visitante is distinct from x.id_equipo_visitante
       or (p.id_competicion is not null and
         (p.id_competicion <> (carga->>'id_competicion')::integer or p.temporada <> (carga->>'temporada')::integer))
       or (p.id_competicion is null and abs(extract(epoch from (p.fecha - (x.fecha at time zone 'UTC')))) > 129600)
  ) then
    raise exception 'Hay identificadores de partidos incompatibles. Revisa la carga.';
  end if;

  insert into public.competicion_temporada (id_competicion, temporada, fecha_inicio, fecha_fin, cobertura)
  values ((carga->>'id_competicion')::integer, (carga->>'temporada')::integer,
    nullif(carga->>'fecha_inicio','')::date, nullif(carga->>'fecha_fin','')::date, carga->'cobertura')
  on conflict (id_competicion, temporada) do update set
    fecha_inicio = excluded.fecha_inicio, fecha_fin = excluded.fecha_fin, cobertura = excluded.cobertura;

  insert into public.equipo (id_equipo, nombre, logo_url)
  select id_equipo, nombre, logo_url from jsonb_to_recordset(carga->'equipos')
    as e(id_equipo integer, nombre text, logo_url text)
  on conflict (id_equipo) do nothing;

  insert into public.arbitro (nombre)
  select distinct a.nombre from jsonb_array_elements_text(carga->'arbitros') as a(nombre)
  where not exists (select 1 from public.arbitro r where r.nombre = a.nombre);

  insert into public.partido as existente (id_partido, fecha, estado, goles_local, goles_visitante,
    id_equipo_local, id_equipo_visitante, id_arbitro, jornada, id_competicion, temporada,
    ronda, estado_proveedor, penaltis_local, penaltis_visitante)
  select x.id_partido, x.fecha at time zone 'UTC', x.estado, x.goles_local, x.goles_visitante,
    x.id_equipo_local, x.id_equipo_visitante, a.id_arbitro, x.jornada,
    (carga->>'id_competicion')::integer, (carga->>'temporada')::integer,
    x.ronda, x.estado_proveedor, x.penaltis_local, x.penaltis_visitante
  from jsonb_to_recordset(carga->'partidos') as x(
    id_partido integer, fecha timestamptz, estado smallint, goles_local smallint, goles_visitante smallint,
    id_equipo_local integer, id_equipo_visitante integer, arbitro text, jornada integer, ronda text,
    estado_proveedor text, penaltis_local smallint, penaltis_visitante smallint)
  left join lateral (select id_arbitro from public.arbitro where nombre = x.arbitro order by id_arbitro limit 1) a on true
  on conflict (id_partido) do update set
    id_competicion = excluded.id_competicion, temporada = excluded.temporada, ronda = excluded.ronda,
    estado_proveedor = excluded.estado_proveedor, penaltis_local = excluded.penaltis_local,
    penaltis_visitante = excluded.penaltis_visitante
  where existente.id_competicion is null;

  update public.competicion_temporada set sincronizada_en = now()
  where id_competicion = (carga->>'id_competicion')::integer and temporada = (carga->>'temporada')::integer;
end;
$futvote$;
