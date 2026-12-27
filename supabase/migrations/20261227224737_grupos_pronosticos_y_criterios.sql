-- Los grupos y el historial solo son accesibles mediante funciones autorizadas.
create schema if not exists futvote_privado;
revoke all on schema futvote_privado from public, anon, authenticated;

create table futvote_privado.grupo (
  id uuid primary key default gen_random_uuid(),
  creador uuid not null references public.usuario(id_usuario) on delete cascade,
  nombre text not null check (char_length(nombre) between 2 and 60),
  creado_en timestamptz not null default now()
);
create table futvote_privado.miembro (
  grupo uuid not null references futvote_privado.grupo(id) on delete cascade,
  usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  primary key (grupo, usuario)
);
create index on futvote_privado.miembro (usuario, grupo);
create table futvote_privado.invitacion (
  grupo uuid not null references futvote_privado.grupo(id) on delete cascade,
  usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  primary key (grupo, usuario)
);
create table futvote_privado.reto (
  id uuid primary key default gen_random_uuid(),
  grupo uuid not null references futvote_privado.grupo(id) on delete cascade,
  partido integer not null references public.partido(id_partido),
  inicio timestamptz not null,
  objetivo numeric(4,1),
  votos integer,
  resuelto_en timestamptz,
  unique (grupo, partido)
);
create index on futvote_privado.reto (inicio) where resuelto_en is null;
create table futvote_privado.pronostico (
  reto uuid not null references futvote_privado.reto(id) on delete cascade,
  usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  valor numeric(3,1) not null check (valor between 0 and 10),
  distancia numeric(3,1),
  puntos integer,
  ganador boolean not null default false,
  primary key (reto, usuario)
);
create table futvote_privado.historial_nota (
  id bigint generated always as identity primary key,
  partido integer not null references public.partido(id_partido) on delete cascade,
  usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  nota smallint,
  instante timestamptz not null default clock_timestamp()
);
create index on futvote_privado.historial_nota (partido, usuario, instante desc, id desc);
alter table futvote_privado.grupo enable row level security;
alter table futvote_privado.miembro enable row level security;
alter table futvote_privado.invitacion enable row level security;
alter table futvote_privado.reto enable row level security;
alter table futvote_privado.pronostico enable row level security;
alter table futvote_privado.historial_nota enable row level security;

create function futvote_privado.registrar_nota() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.id_usuario = new.id_usuario and old.id_partido = new.id_partido
     and old.nota_partido is not distinct from new.nota_partido then return new; end if;
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and
      (old.id_usuario <> new.id_usuario or old.id_partido <> new.id_partido)) then
    if exists (select 1 from public.usuario where id_usuario = old.id_usuario)
       and exists (select 1 from public.partido where id_partido = old.id_partido) then
      insert into futvote_privado.historial_nota(partido, usuario, nota)
        values (old.id_partido, old.id_usuario, null);
    end if;
  end if;
  if tg_op <> 'DELETE' then
    insert into futvote_privado.historial_nota(partido, usuario, nota)
      values (new.id_partido, new.id_usuario, new.nota_partido);
    return new;
  end if;
  return old;
end;
$$;
create trigger registrar_historial_pronosticos after insert or update or delete on public.votacion_partido
  for each row execute function futvote_privado.registrar_nota();

-- Conserva el estado inicial de votos de partidos que aún pueden tener un cierre futuro.
insert into futvote_privado.historial_nota(partido, usuario, nota)
select v.id_partido, v.id_usuario, v.nota_partido from public.votacion_partido v
join public.partido p on p.id_partido = v.id_partido
where p.id_competicion is not null and (p.fecha at time zone 'UTC') + interval '24 hours' > now();

create function futvote_privado.resolver_retos() returns void
language plpgsql security definer set search_path = '' as $$
declare r record; media numeric; cantidad integer; mejor numeric;
begin
  for r in select * from futvote_privado.reto
    where resuelto_en is null and inicio + interval '24 hours' <= now()
    for update skip locked
  loop
    select round(avg(v.nota)::numeric, 1), count(v.nota)::integer into media, cantidad
    from (
      select distinct on (usuario) nota from futvote_privado.historial_nota
      where partido = r.partido and instante <= r.inicio + interval '24 hours'
      order by usuario, instante desc, id desc
    ) v;
    update futvote_privado.reto set objetivo = media, votos = cantidad, resuelto_en = now() where id = r.id;
    if media is not null then
      update futvote_privado.pronostico set distancia = abs(valor - media),
        puntos = greatest(0, 100 - round(abs(valor - media) * 20)::integer) where reto = r.id;
      select min(distancia) into mejor from futvote_privado.pronostico where reto = r.id;
      update futvote_privado.pronostico set ganador = (distancia = mejor) where reto = r.id;
    end if;
  end loop;
end;
$$;

create function public.pronosticos_v1(p_accion text, p_datos jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); g uuid; r uuid; destino uuid; partido_id integer;
  fecha_inicio timestamptz; valor_n numeric; nombre_n text; resultado jsonb;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  perform futvote_privado.resolver_retos();
  if p_accion = 'partidos' then
    select coalesce(jsonb_agg(to_jsonb(x) order by x.inicio), '[]'::jsonb) into resultado from (
      select p.id_partido, p.fecha at time zone 'UTC' as inicio, l.nombre as local, v.nombre as visitante
      from public.partido p join public.equipo l on l.id_equipo = p.id_equipo_local
      join public.equipo v on v.id_equipo = p.id_equipo_visitante
      where p.id_competicion is not null and p.estado = 0 and p.fecha > (now() at time zone 'UTC')
      order by p.fecha limit 50
    ) x;
    return resultado;
  elsif p_accion = 'listar' then
    select jsonb_build_object(
      'grupos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre,
        'creador', a.creador, 'miembros', (select count(*) from futvote_privado.miembro m where m.grupo = a.id),
        'puntos', coalesce((select sum(n.puntos) from futvote_privado.pronostico n
          join futvote_privado.reto t on t.id = n.reto where t.grupo = a.id and n.usuario = u), 0))
        order by a.creado_en desc) from futvote_privado.grupo a
        join futvote_privado.miembro m on m.grupo = a.id and m.usuario = u), '[]'::jsonb),
      'invitaciones', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nombre', a.nombre))
        from futvote_privado.invitacion i join futvote_privado.grupo a on a.id = i.grupo
        where i.usuario = u), '[]'::jsonb)
    ) into resultado;
    return resultado;
  elsif p_accion = 'crear' then
    nombre_n := btrim(coalesce(p_datos->>'nombre', ''));
    if char_length(nombre_n) not between 2 and 60 then raise exception 'El nombre debe tener entre 2 y 60 caracteres' using errcode = '22023'; end if;
    insert into futvote_privado.grupo(creador, nombre) values (u, nombre_n) returning id into g;
    insert into futvote_privado.miembro values (g, u);
    return jsonb_build_object('id', g);
  end if;
  begin g := (p_datos->>'grupo')::uuid; exception when invalid_text_representation then
    raise exception 'Grupo no válido' using errcode = '22023'; end;
  if g is null then raise exception 'Grupo requerido' using errcode = '22023'; end if;
  if p_accion = 'responder' then
    if not exists (select 1 from futvote_privado.invitacion where grupo = g and usuario = u) then
      raise exception 'Invitación no disponible' using errcode = '42501'; end if;
    if p_datos->>'aceptar' = 'true' then
      insert into futvote_privado.miembro values (g, u) on conflict do nothing;
    end if;
    delete from futvote_privado.invitacion where grupo = g and usuario = u;
    return '{"ok":true}'::jsonb;
  end if;
  if not exists (select 1 from futvote_privado.miembro where grupo = g and usuario = u) then
    raise exception 'No perteneces a este grupo' using errcode = '42501'; end if;
  if p_accion = 'detalle' then
    select jsonb_build_object('id', a.id, 'nombre', a.nombre, 'creador', a.creador,
      'miembros', coalesce((select jsonb_agg(jsonb_build_object('id', m.usuario, 'nombre', v.nickname,
        'puntos', coalesce((select sum(n.puntos) from futvote_privado.pronostico n
          join futvote_privado.reto t on t.id = n.reto where t.grupo = g and n.usuario = m.usuario), 0))
        order by v.nickname) from futvote_privado.miembro m join public.usuario v on v.id_usuario = m.usuario
        where m.grupo = g), '[]'::jsonb),
      'retos', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'partido', t.partido,
        'inicio', t.inicio, 'cierre', t.inicio + interval '24 hours', 'objetivo', t.objetivo,
        'votos', t.votos, 'resuelto', t.resuelto_en is not null, 'local', l.nombre, 'visitante', v.nombre,
        'pronosticos', coalesce((select jsonb_agg(jsonb_build_object('usuario', n.usuario, 'nombre', us.nickname,
          'valor', n.valor, 'puntos', n.puntos, 'ganador', n.ganador))
          from futvote_privado.pronostico n join public.usuario us on us.id_usuario = n.usuario
          where n.reto = t.id and (n.usuario = u or t.inicio <= now())), '[]'::jsonb))
        order by t.inicio desc) from futvote_privado.reto t join public.partido p on p.id_partido = t.partido
        join public.equipo l on l.id_equipo = p.id_equipo_local
        join public.equipo v on v.id_equipo = p.id_equipo_visitante where t.grupo = g), '[]'::jsonb)
    ) into resultado from futvote_privado.grupo a where a.id = g;
    return resultado;
  elsif p_accion = 'invitar' or p_accion = 'crear_reto' then
    if not exists (select 1 from futvote_privado.grupo where id = g and creador = u) then
      raise exception 'Solo quien creó el grupo puede hacer esto' using errcode = '42501'; end if;
    if p_accion = 'invitar' then
      select id_usuario into destino from public.usuario where lower(nickname) = lower(btrim(p_datos->>'nombre')) limit 1;
      if destino is null or destino = u then raise exception 'Usuario no disponible' using errcode = '22023'; end if;
      if exists (select 1 from futvote_privado.miembro where grupo = g and usuario = destino) then
        raise exception 'Esta persona ya pertenece al grupo' using errcode = '22023'; end if;
      insert into futvote_privado.invitacion values (g, destino) on conflict do nothing;
    else
      begin partido_id := (p_datos->>'partido')::integer; exception when invalid_text_representation or numeric_value_out_of_range then
        raise exception 'Partido no válido' using errcode = '22023'; end;
      select fecha at time zone 'UTC' into fecha_inicio from public.partido
        where id_partido = partido_id and id_competicion is not null and estado = 0;
      if fecha_inicio is null or fecha_inicio <= now() then raise exception 'El partido ya no está disponible' using errcode = '22023'; end if;
      insert into futvote_privado.reto(grupo, partido, inicio) values (g, partido_id, fecha_inicio)
        on conflict (grupo, partido) do nothing;
    end if;
    return '{"ok":true}'::jsonb;
  elsif p_accion = 'pronosticar' then
    begin r := (p_datos->>'reto')::uuid; valor_n := (p_datos->>'valor')::numeric;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'Pronóstico no válido' using errcode = '22023'; end;
    if valor_n is null or valor_n not between 0 and 10 or valor_n <> round(valor_n, 1) then
      raise exception 'La predicción debe estar entre 0 y 10 con un decimal como máximo' using errcode = '22023'; end if;
    select inicio into fecha_inicio from futvote_privado.reto where id = r and grupo = g for update;
    if fecha_inicio is null or fecha_inicio <= clock_timestamp() then raise exception 'El plazo del pronóstico ha terminado' using errcode = '22023'; end if;
    insert into futvote_privado.pronostico(reto, usuario, valor) values (r, u, valor_n)
      on conflict (reto, usuario) do update set valor = excluded.valor;
    return '{"ok":true}'::jsonb;
  end if;
  raise exception 'Acción desconocida' using errcode = '22023';
end;
$$;

create function public.comparar_criterios_v1(p_otro uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := auth.uid(); resultado jsonb;
begin
  if u is null or u = p_otro or not (
    (exists (select 1 from public.seguimiento where id_seguidor = u and id_seguido = p_otro)
      and exists (select 1 from public.seguimiento where id_seguidor = p_otro and id_seguido = u))
    or exists (select 1 from futvote_privado.miembro a join futvote_privado.miembro b on a.grupo = b.grupo
      where a.usuario = u and b.usuario = p_otro)
  ) then raise exception 'La comparación requiere seguimiento mutuo o un grupo compartido' using errcode = '42501'; end if;
  with diferencias as (
    select 'partidos' as tipo, abs(a.nota_partido - b.nota_partido)::numeric as d
      from public.votacion_partido a join public.votacion_partido b using (id_partido)
      where a.id_usuario = u and b.id_usuario = p_otro and a.nota_partido is not null and b.nota_partido is not null
    union all
    select 'arbitros', abs(a.nota_arbitro - b.nota_arbitro)::numeric
      from public.votacion_partido a join public.votacion_partido b using (id_partido)
      where a.id_usuario = u and b.id_usuario = p_otro and a.nota_arbitro is not null and b.nota_arbitro is not null
    union all
    select 'jugadores', abs(a.nota - b.nota)::numeric
      from public.votacion_jugador a join public.votacion_jugador b using (id_participacion)
      where a.id_usuario = u and b.id_usuario = p_otro and a.nota is not null and b.nota is not null
  ), resumen as (
    select tipo, count(*) as cantidad, sum(d) as suma, round(avg(d), 2) as media from diferencias group by tipo
  )
  select jsonb_build_object('cantidad', count(*), 'suma', coalesce(sum(d), 0), 'media', round(avg(d), 2),
    'categorias', coalesce((select jsonb_agg(to_jsonb(s)) from resumen s), '[]'::jsonb))
    into resultado from diferencias;
  return resultado;
end;
$$;

revoke all on function public.pronosticos_v1(text,jsonb) from public, anon;
revoke all on function public.comparar_criterios_v1(uuid) from public, anon;
grant execute on function public.pronosticos_v1(text,jsonb) to authenticated;
grant execute on function public.comparar_criterios_v1(uuid) to authenticated;
revoke all on all functions in schema futvote_privado from public, anon, authenticated;

-- El cierre se ejecuta cada minuto y usa el instante exacto de las 24 horas.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('futvote-resolver-pronosticos', '* * * * *', 'select futvote_privado.resolver_retos()');
