-- Cada pestaña conserva sus propios resultados y muestra primero los plazos próximos.
create or replace function futvote_privado.panel_retos_v1() returns jsonb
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
  ), ordenados as (
    select *, case when estado = 'pendiente' then 0 when estado = 'resuelto' then 2 else 1 end as bloque,
      row_number() over (
        partition by case when estado = 'pendiente' then 0 when estado = 'resuelto' then 2 else 1 end
        order by case when estado <> 'resuelto' then inicio end asc nulls last, inicio desc, id
      ) as posicion
    from accesibles
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'grupo', t.grupo, 'nombreGrupo', t.grupo_nombre,
    'local', l.nombre, 'visitante', a.nombre, 'inicio', t.inicio, 'cierre', t.inicio + interval '24 hours',
    'estado', t.estado, 'valor', t.valor, 'puntos', t.puntos, 'objetivo', t.objetivo)
    order by t.bloque, t.posicion), '[]'::jsonb) into resultado
  from ordenados t join public.partido p on p.id_partido = t.partido
  join public.equipo l on l.id_equipo = p.id_equipo_local join public.equipo a on a.id_equipo = p.id_equipo_visitante
  where t.posicion <= 50;
  return resultado;
end;
$$;
