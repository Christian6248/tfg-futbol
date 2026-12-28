-- El cupo se cuenta por semana de creación del grupo, de lunes a domingo en España.
alter table futvote_privado.reto add column creado_en timestamptz;
-- Los retos antiguos carecían de fecha de creación. Se usa el inicio, acotado al presente.
update futvote_privado.reto set creado_en = least(inicio, statement_timestamp());
alter table futvote_privado.reto alter column creado_en set default clock_timestamp();
alter table futvote_privado.reto alter column creado_en set not null;
create index reto_grupo_creado_idx on futvote_privado.reto(grupo, creado_en);
create index if not exists partido_proximo_fecha_idx on public.partido(fecha, id_partido)
  where estado = 0 and id_competicion is not null;

create function futvote_privado.cupo_retos(p_grupo uuid, p_instante timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  with semana as (
    select date_trunc('week', p_instante at time zone 'Europe/Madrid') as inicio
  ), limites as (
    select inicio at time zone 'Europe/Madrid' as desde,
      (inicio + interval '1 week') at time zone 'Europe/Madrid' as hasta from semana
  )
  select jsonb_build_object('limite', 2, 'restantes', greatest(0, 2 - count(r.id)),
    'desde', l.desde, 'hasta', l.hasta)
  from limites l left join futvote_privado.reto r on r.grupo = p_grupo
    and r.creado_en >= l.desde and r.creado_en < l.hasta
  group by l.desde, l.hasta;
$$;

-- También protege las llamadas directas al RPC antiguo y las creaciones simultáneas.
create function futvote_privado.limitar_retos_semanales() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cupo jsonb;
begin
  perform 1 from futvote_privado.grupo where id = new.grupo for update;
  new.creado_en := clock_timestamp();
  cupo := futvote_privado.cupo_retos(new.grupo, new.creado_en);
  if (cupo->>'restantes')::integer <= 0 then
    raise exception 'El grupo ya ha creado sus dos retos esta semana' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger limitar_retos_semanales before insert on futvote_privado.reto
  for each row execute function futvote_privado.limitar_retos_semanales();

-- Solo el propietario puede consultar las sugerencias del grupo.
create function futvote_privado.opciones_retos(p_grupo uuid, p_texto text, p_fecha date, p_modo text, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); resultado jsonb; cantidad integer;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  if not exists (select 1 from futvote_privado.grupo where id = p_grupo and creador = u) then
    raise exception 'Solo quien creó el grupo puede hacer esto' using errcode = '42501'; end if;
  if p_modo not in ('sugeridos', 'todos', 'cupo') or p_modo is null or p_offset is null
    or p_offset < 0 or p_offset > 10000 or char_length(coalesce(p_texto, '')) > 80 then
    raise exception 'Filtros no válidos' using errcode = '22023'; end if;
  if p_modo = 'cupo' then
    return jsonb_build_object('cupo', futvote_privado.cupo_retos(p_grupo, now()), 'partidos', '[]'::jsonb, 'hayMas', false);
  end if;
  select count(*) into cantidad from futvote_privado.miembro where grupo = p_grupo;
  with preferencias as (
    select s.id_competicion, count(*) as seguidores, bool_or(s.id_usuario = u) as propia
    from futvote_privado.miembro m join public.usuario_competicion_seguida s on s.id_usuario = m.usuario
    where m.grupo = p_grupo group by s.id_competicion
  ), candidatos as (
    select p.id_partido, p.fecha at time zone 'UTC' as inicio, l.nombre as local, v.nombre as visitante,
      c.nombre as competicion, c.id_competicion,
      case when f.seguidores = cantidad and cantidad > 1 then 0
        when f.propia then 1 when f.seguidores > 0 then 2 else 3 end as prioridad,
      exists (select 1 from futvote_privado.reto r where r.grupo = p_grupo and r.partido = p.id_partido) as tiene_reto
    from public.partido p join public.equipo l on l.id_equipo = p.id_equipo_local
    join public.equipo v on v.id_equipo = p.id_equipo_visitante
    join public.competicion c on c.id_competicion = p.id_competicion
    left join preferencias f on f.id_competicion = c.id_competicion
    where p.estado = 0 and p.fecha > (now() at time zone 'UTC')
      and (p_fecha is null or (p.fecha >= ((p_fecha::timestamp at time zone 'Europe/Madrid') at time zone 'UTC')
        and p.fecha < (((p_fecha + 1)::timestamp at time zone 'Europe/Madrid') at time zone 'UTC')))
      and (btrim(coalesce(p_texto, '')) = '' or strpos(lower(concat_ws(' ', l.nombre, v.nombre, c.nombre, c.pais)),
        lower(btrim(p_texto))) > 0)
  ), pagina as (
    select * from candidatos
    order by case when p_modo = 'sugeridos' then prioridad else 0 end, inicio, id_partido
    limit 31 offset p_offset
  ), numerada as (
    select *, row_number() over (order by case when p_modo = 'sugeridos' then prioridad else 0 end, inicio, id_partido) as n
    from pagina
  )
  select jsonb_build_object('cupo', futvote_privado.cupo_retos(p_grupo, now()),
    'hayMas', count(*) > 30, 'partidos', coalesce(jsonb_agg(jsonb_build_object(
      'id_partido', id_partido, 'inicio', inicio, 'local', local, 'visitante', visitante,
      'competicion', competicion, 'id_competicion', id_competicion, 'tieneReto', tiene_reto,
      'motivo', case prioridad when 0 then 'compartida' when 1 then 'propia' when 2 then 'grupo' else 'general' end
    ) order by n) filter (where n <= 30), '[]'::jsonb)) into resultado from numerada;
  return resultado;
end;
$$;
create function public.opciones_retos_v2(p_grupo uuid, p_texto text default '', p_fecha date default null,
  p_modo text default 'sugeridos', p_offset integer default 0)
returns jsonb language sql security invoker set search_path = '' as $$
  select futvote_privado.opciones_retos(p_grupo, p_texto, p_fecha, p_modo, p_offset);
$$;
revoke all on function futvote_privado.cupo_retos(uuid,timestamptz) from public, anon, authenticated;
revoke all on function futvote_privado.limitar_retos_semanales() from public, anon, authenticated;
revoke all on function futvote_privado.opciones_retos(uuid,text,date,text,integer) from public, anon;
grant execute on function futvote_privado.opciones_retos(uuid,text,date,text,integer) to authenticated;
revoke all on function public.opciones_retos_v2(uuid,text,date,text,integer) from public, anon;
grant execute on function public.opciones_retos_v2(uuid,text,date,text,integer) to authenticated;
