-- El índice inverso permite consultar seguidores sin recorrer toda la red.
create index if not exists seguimiento_seguido_seguidor_idx
  on public.seguimiento (id_seguido, id_seguidor);

create function futvote_privado.buscar_invitables_v1(
  p_texto text, p_grupo uuid, p_relacion text, p_offset integer
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); q text := left(btrim(coalesce(p_texto, '')), 80); filas jsonb;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  if p_relacion is null or p_relacion not in ('siguiendo', 'seguidores', 'mutuos', 'comunidad')
    or p_offset is null or p_offset < 0 or p_offset > 1000000 then
    raise exception 'Filtros no válidos' using errcode = '22023'; end if;
  if p_grupo is not null and not exists (
    select 1 from futvote_privado.grupo where id = p_grupo and creador = u
  ) then raise exception 'Solo quien creó el grupo puede hacer esto' using errcode = '42501'; end if;
  if char_length(q) = 1 or (p_relacion = 'comunidad' and char_length(q) < 2) then
    return '{"personas":[],"hayMas":false}'::jsonb; end if;
  with candidatos as (
    select s.id_seguido as id from public.seguimiento s
      where s.id_seguidor = u and p_relacion in ('siguiendo', 'mutuos')
    union
    select s.id_seguidor as id from public.seguimiento s
      where s.id_seguido = u and p_relacion = 'seguidores'
    union
    select v.id_usuario as id from public.usuario v
      where p_relacion = 'comunidad' and strpos(lower(v.nickname), lower(q)) > 0
  ), datos as (
    select v.id_usuario as id, v.nickname as nombre, e.nombre as club, e.logo_url,
      exists (select 1 from public.seguimiento s where s.id_seguidor = u and s.id_seguido = v.id_usuario) as siguiendo,
      exists (select 1 from public.seguimiento s where s.id_seguidor = v.id_usuario and s.id_seguido = u) as seguidor,
      case when exists (select 1 from futvote_privado.miembro m where m.grupo = p_grupo and m.usuario = v.id_usuario) then 'miembro'
        when exists (select 1 from futvote_privado.invitacion i where i.grupo = p_grupo and i.usuario = v.id_usuario) then 'pendiente'
        else 'disponible' end as estado
    from candidatos c join public.usuario v on v.id_usuario = c.id
      left join public.equipo e on e.id_equipo = v.id_equipo_favorito
    where v.id_usuario <> u and v.nickname is not null and (q = '' or strpos(lower(v.nickname), lower(q)) > 0)
  )
  select coalesce(jsonb_agg(to_jsonb(x) order by x.siguiendo desc, x.nombre, x.id), '[]'::jsonb) into filas
  from (select * from datos where p_relacion <> 'mutuos' or seguidor
    order by siguiendo desc, nombre, id limit 21 offset p_offset) x;
  return jsonb_build_object('personas', case when jsonb_array_length(filas) > 20 then filas - 20 else filas end,
    'hayMas', jsonb_array_length(filas) > 20);
end;
$$;

create function public.buscar_invitables_v1(p_texto text, p_grupo uuid, p_relacion text, p_offset integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select futvote_privado.buscar_invitables_v1(p_texto, p_grupo, p_relacion, p_offset);
$$;
revoke all on function futvote_privado.buscar_invitables_v1(text,uuid,text,integer) from public, anon, authenticated;
grant execute on function futvote_privado.buscar_invitables_v1(text,uuid,text,integer) to authenticated;
revoke all on function public.buscar_invitables_v1(text,uuid,text,integer) from public, anon;
grant execute on function public.buscar_invitables_v1(text,uuid,text,integer) to authenticated;
