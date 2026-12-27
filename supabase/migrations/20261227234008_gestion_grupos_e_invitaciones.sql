alter table futvote_privado.invitacion add column creada_en timestamptz not null default now();
create table futvote_privado.enlace_grupo (
  grupo uuid primary key references futvote_privado.grupo(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  caduca_en timestamptz not null
);
alter table futvote_privado.enlace_grupo enable row level security;

-- La función privada comprueba la identidad y el papel en cada operación.
create function futvote_privado.gestionar_grupos_v2(p_accion text, p_datos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); g uuid; destino uuid; token_n uuid; propietario uuid;
  resultado jsonb; q text; ids uuid[] := '{}'; elemento text; caduca timestamptz;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  if p_accion = 'listar' then
    resultado := public.pronosticos_v1('listar', '{}'::jsonb);
    return resultado || jsonb_build_object('invitaciones', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre, 'creador', v.nickname)
        order by i.creada_en desc)
      from futvote_privado.invitacion i join futvote_privado.grupo a on a.id = i.grupo
      join public.usuario v on v.id_usuario = a.creador where i.usuario = u
    ), '[]'::jsonb));
  elsif p_accion = 'buscar' then
    q := left(btrim(coalesce(p_datos->>'texto', '')), 80);
    if p_datos->>'grupo' is not null then
      begin g := (p_datos->>'grupo')::uuid; exception when invalid_text_representation then
        raise exception 'Grupo no válido' using errcode = '22023'; end;
      if not exists (select 1 from futvote_privado.grupo where id = g and creador = u) then
        raise exception 'Solo quien creó el grupo puede hacer esto' using errcode = '42501'; end if;
    end if;
    select coalesce(jsonb_agg(to_jsonb(x) order by x.siguiendo desc, x.nombre), '[]'::jsonb) into resultado from (
      select v.id_usuario as id, v.nickname as nombre, e.nombre as club, e.logo_url,
        exists (select 1 from public.seguimiento s where s.id_seguidor = u and s.id_seguido = v.id_usuario) as siguiendo,
        case when exists (select 1 from futvote_privado.miembro m where m.grupo = g and m.usuario = v.id_usuario) then 'miembro'
          when exists (select 1 from futvote_privado.invitacion i where i.grupo = g and i.usuario = v.id_usuario) then 'pendiente'
          else 'disponible' end as estado
      from public.usuario v left join public.equipo e on e.id_equipo = v.id_equipo_favorito
      where v.id_usuario <> u and v.nickname is not null and (
        (char_length(q) >= 2 and strpos(lower(v.nickname), lower(q)) > 0)
        or (q = '' and exists (select 1 from public.seguimiento s
          where (s.id_seguidor = u and s.id_seguido = v.id_usuario)
             or (s.id_seguido = u and s.id_seguidor = v.id_usuario)))
      )
      order by siguiendo desc, v.nickname limit 30
    ) x;
    return resultado;
  elsif p_accion in ('enlace_ver', 'enlace_unirse') then
    begin token_n := (p_datos->>'token')::uuid; exception when invalid_text_representation then
      raise exception 'Enlace no válido o caducado' using errcode = '22023'; end;
    select e.grupo, e.caduca_en into g, caduca from futvote_privado.enlace_grupo e
      where e.token = token_n and e.caduca_en > now();
    if g is null then raise exception 'Enlace no válido o caducado' using errcode = '22023'; end if;
    if p_accion = 'enlace_ver' then
      select jsonb_build_object('grupo', a.id, 'nombre', a.nombre, 'creador', v.nickname, 'caduca_en', caduca,
        'miembro', exists (select 1 from futvote_privado.miembro m where m.grupo = g and m.usuario = u))
      into resultado from futvote_privado.grupo a join public.usuario v on v.id_usuario = a.creador where a.id = g;
      return resultado;
    end if;
    -- El grupo se bloquea antes de volver a comprobar el enlace, igual que al revocarlo.
    perform 1 from futvote_privado.grupo where id = g for update;
    select e.grupo into g from futvote_privado.enlace_grupo e
      where e.token = token_n and e.caduca_en > now();
    if g is null then raise exception 'Enlace no válido o caducado' using errcode = '22023'; end if;
    insert into futvote_privado.miembro(grupo, usuario) values (g, u) on conflict do nothing;
    delete from futvote_privado.invitacion where grupo = g and usuario = u;
    return jsonb_build_object('id', g);
  elsif p_accion = 'crear' then
    resultado := public.pronosticos_v1('crear', p_datos);
    g := (resultado->>'id')::uuid;
  elsif p_accion = 'responder' then
    return public.pronosticos_v1('responder', p_datos);
  else
    begin g := (p_datos->>'grupo')::uuid; exception when invalid_text_representation then
      raise exception 'Grupo no válido' using errcode = '22023'; end;
    select creador into propietario from futvote_privado.grupo where id = g for update;
    if propietario is null or not exists (select 1 from futvote_privado.miembro where grupo = g and usuario = u) then
      raise exception 'No perteneces a este grupo' using errcode = '42501'; end if;
    if p_accion = 'detalle' then
      resultado := public.pronosticos_v1('detalle', p_datos);
      if propietario = u then
        return resultado || jsonb_build_object(
          'pendientes', coalesce((select jsonb_agg(jsonb_build_object('id', i.usuario, 'nombre', v.nickname,
            'creada_en', i.creada_en) order by i.creada_en desc)
            from futvote_privado.invitacion i join public.usuario v on v.id_usuario = i.usuario where i.grupo = g), '[]'::jsonb),
          'enlace', (select jsonb_build_object('token', token, 'caduca_en', caduca_en)
            from futvote_privado.enlace_grupo where grupo = g and caduca_en > now()));
      end if;
      return resultado || '{"pendientes":[],"enlace":null}'::jsonb;
    end if;
    if p_accion = 'salir' then
      if propietario = u then raise exception 'Transfiere la propiedad o elimina el grupo antes de salir' using errcode = '22023'; end if;
      delete from futvote_privado.pronostico n using futvote_privado.reto t
        where n.reto = t.id and t.grupo = g and t.inicio > now() and n.usuario = u;
      delete from futvote_privado.miembro where grupo = g and usuario = u;
      return '{"ok":true}'::jsonb;
    end if;
    if propietario <> u then raise exception 'Solo quien creó el grupo puede hacer esto' using errcode = '42501'; end if;
    if p_accion = 'revocar' then
      begin destino := (p_datos->>'usuario')::uuid; exception when invalid_text_representation then
        raise exception 'Persona no válida' using errcode = '22023'; end;
      delete from futvote_privado.invitacion where grupo = g and usuario = destino;
      return '{"ok":true}'::jsonb;
    elsif p_accion = 'enlace_crear' then
      insert into futvote_privado.enlace_grupo(grupo, caduca_en) values (g, now() + interval '7 days')
        on conflict (grupo) do update set token = gen_random_uuid(), caduca_en = excluded.caduca_en;
      return '{"ok":true}'::jsonb;
    elsif p_accion = 'enlace_revocar' then
      delete from futvote_privado.enlace_grupo where grupo = g;
      return '{"ok":true}'::jsonb;
    elsif p_accion in ('expulsar', 'transferir') then
      begin destino := (p_datos->>'usuario')::uuid; exception when invalid_text_representation then
        raise exception 'Persona no válida' using errcode = '22023'; end;
      if destino = u or not exists (select 1 from futvote_privado.miembro where grupo = g and usuario = destino) then
        raise exception 'Persona no válida' using errcode = '22023'; end if;
      if p_accion = 'transferir' then
        update futvote_privado.grupo set creador = destino where id = g;
        delete from futvote_privado.enlace_grupo where grupo = g;
      else
        delete from futvote_privado.pronostico n using futvote_privado.reto t
          where n.reto = t.id and t.grupo = g and t.inicio > now() and n.usuario = destino;
        delete from futvote_privado.miembro where grupo = g and usuario = destino;
        delete from futvote_privado.invitacion where grupo = g and usuario = destino;
        delete from futvote_privado.enlace_grupo where grupo = g;
      end if;
      return '{"ok":true}'::jsonb;
    elsif p_accion = 'eliminar' then
      if p_datos->>'confirmacion' is distinct from (select nombre from futvote_privado.grupo where id = g) then
        raise exception 'El nombre de confirmación no coincide' using errcode = '22023'; end if;
      delete from futvote_privado.grupo where id = g;
      return '{"ok":true}'::jsonb;
    elsif p_accion = 'crear_reto' then
      if exists (select 1 from futvote_privado.reto t where t.grupo = g and t.partido::text = p_datos->>'partido') then
        raise exception 'Este partido ya tiene un reto en el grupo' using errcode = '22023'; end if;
      return public.pronosticos_v1('crear_reto', p_datos);
    elsif p_accion <> 'invitar' then
      raise exception 'Acción desconocida' using errcode = '22023';
    end if;
  end if;
  -- Crear e invitar usan el identificador elegido, nunca un nombre ambiguo.
  if p_datos ? 'usuarios' then
    if jsonb_typeof(p_datos->'usuarios') <> 'array' or jsonb_array_length(p_datos->'usuarios') > 20 then
      raise exception 'Selecciona hasta 20 personas' using errcode = '22023'; end if;
    for elemento in select jsonb_array_elements_text(p_datos->'usuarios') loop
      begin destino := elemento::uuid; exception when invalid_text_representation then
        raise exception 'Persona no válida' using errcode = '22023'; end;
      if destino = u or not exists (select 1 from public.usuario where id_usuario = destino) then
        raise exception 'Persona no válida' using errcode = '22023'; end if;
      if not (destino = any(ids)) then ids := array_append(ids, destino); end if;
    end loop;
  end if;
  if p_accion not in ('crear', 'invitar') then raise exception 'Acción desconocida' using errcode = '22023'; end if;
  insert into futvote_privado.invitacion(grupo, usuario)
    select g, x from unnest(ids) x where not exists (
      select 1 from futvote_privado.miembro m where m.grupo = g and m.usuario = x
    ) on conflict do nothing;
  return jsonb_build_object('id', g);
end;
$$;
create function public.grupos_v2(p_accion text, p_datos jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select futvote_privado.gestionar_grupos_v2(p_accion, p_datos);
$$;
revoke all on function futvote_privado.gestionar_grupos_v2(text,jsonb) from public, anon, authenticated;
grant usage on schema futvote_privado to authenticated;
grant execute on function futvote_privado.gestionar_grupos_v2(text,jsonb) to authenticated;
revoke all on function public.grupos_v2(text,jsonb) from public, anon;
grant execute on function public.grupos_v2(text,jsonb) to authenticated;
