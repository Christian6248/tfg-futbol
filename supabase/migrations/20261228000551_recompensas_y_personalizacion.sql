-- Las recompensas se conservan aunque se elimine un grupo.
create table futvote_privado.pronostico_recompensa (
  usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  partido integer not null,
  origen uuid not null,
  valor numeric(3,1) not null check (valor between 0 and 10),
  primary key (usuario, partido)
);
create table futvote_privado.puntos_recompensa (
  usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  partido integer not null,
  puntos integer not null check (puntos between 0 and 100),
  primary key (usuario, partido)
);
create table futvote_privado.personalizacion (
  usuario uuid primary key references public.usuario(id_usuario) on delete cascade,
  tema text not null default 'claro',
  campo text not null default 'automatico',
  adorno text not null default 'ninguno'
);
alter table futvote_privado.pronostico_recompensa enable row level security;
alter table futvote_privado.puntos_recompensa enable row level security;
alter table futvote_privado.personalizacion enable row level security;

-- Para la recompensa cuenta el primer pronóstico del partido. Sus ediciones siguen contando.
insert into futvote_privado.pronostico_recompensa(usuario, partido, origen, valor)
select distinct on (n.usuario, t.partido) n.usuario, t.partido, n.reto, n.valor
from futvote_privado.pronostico n join futvote_privado.reto t on t.id = n.reto
order by n.usuario, t.partido, t.resuelto_en nulls last, t.id;
insert into futvote_privado.puntos_recompensa(usuario, partido, puntos)
select p.usuario, p.partido, n.puntos
from futvote_privado.pronostico_recompensa p
join futvote_privado.pronostico n on n.reto = p.origen and n.usuario = p.usuario
where n.puntos is not null;

create function futvote_privado.registrar_pronostico_recompensa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into futvote_privado.pronostico_recompensa(usuario, partido, origen, valor)
    select new.usuario, t.partido, new.reto, new.valor from futvote_privado.reto t where t.id = new.reto
    on conflict (usuario, partido) do update set valor = excluded.valor
      where futvote_privado.pronostico_recompensa.origen = excluded.origen;
  return new;
end;
$$;
create trigger registrar_pronostico_recompensa after insert or update of valor on futvote_privado.pronostico
  for each row execute function futvote_privado.registrar_pronostico_recompensa();

create function futvote_privado.otorgar_puntos_recompensa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.resuelto_en is null and new.resuelto_en is not null and new.objetivo is not null then
    insert into futvote_privado.puntos_recompensa(usuario, partido, puntos)
      select n.usuario, new.partido, greatest(0, 100 - round(abs(p.valor - new.objetivo) * 20)::integer)
      from futvote_privado.pronostico n join futvote_privado.pronostico_recompensa p
        on p.usuario = n.usuario and p.partido = new.partido
      where n.reto = new.id
      on conflict (usuario, partido) do nothing;
  end if;
  return new;
end;
$$;
create trigger otorgar_puntos_recompensa after update of resuelto_en on futvote_privado.reto
  for each row execute function futvote_privado.otorgar_puntos_recompensa();

create function futvote_privado.personalizacion_v1(p_accion text, p_datos jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); total bigint; t text; c text; a text; preferencias jsonb;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  select coalesce(sum(puntos), 0) into total from futvote_privado.puntos_recompensa where usuario = u;
  if p_accion = 'guardar' then
    t := p_datos->>'tema'; c := p_datos->>'campo'; a := p_datos->>'adorno';
    if t is null or t not in ('claro','oscuro','matrix','navidad','halloween','pascua','verano')
      or c is null or c not in ('automatico','carbon','azul')
      or a is null or a not in ('ninguno','nieve','telarana','flores','sol') then
      raise exception 'Personalización no válida' using errcode = '22023'; end if;
    if total < (case t when 'matrix' then 1000 when 'navidad' then 1500 when 'halloween' then 2000
      when 'pascua' then 2500 when 'verano' then 3000 else 0 end)
      or total < (case c when 'carbon' then 1000 when 'azul' then 1500 else 0 end)
      or total < (case a when 'nieve' then 500 when 'telarana' then 750 when 'flores' then 1000 when 'sol' then 1250 else 0 end) then
      raise exception 'Personalización bloqueada' using errcode = '42501'; end if;
    insert into futvote_privado.personalizacion(usuario, tema, campo, adorno) values (u, t, c, a)
      on conflict (usuario) do update set tema = excluded.tema, campo = excluded.campo, adorno = excluded.adorno;
  elsif p_accion is distinct from 'obtener' then
    raise exception 'Acción desconocida' using errcode = '22023';
  end if;
  select jsonb_build_object('tema', tema, 'campo', campo, 'adorno', adorno) into preferencias
    from futvote_privado.personalizacion where usuario = u;
  return jsonb_build_object('puntos', total, 'preferencias',
    coalesce(preferencias, '{"tema":"claro","campo":"automatico","adorno":"ninguno"}'::jsonb));
end;
$$;
create function public.personalizacion_v1(p_accion text, p_datos jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select futvote_privado.personalizacion_v1(p_accion, p_datos);
$$;
revoke all on function futvote_privado.registrar_pronostico_recompensa() from public, anon, authenticated;
revoke all on function futvote_privado.otorgar_puntos_recompensa() from public, anon, authenticated;
revoke all on function futvote_privado.personalizacion_v1(text,jsonb) from public, anon, authenticated;
grant execute on function futvote_privado.personalizacion_v1(text,jsonb) to authenticated;
revoke all on function public.personalizacion_v1(text,jsonb) from public, anon;
grant execute on function public.personalizacion_v1(text,jsonb) to authenticated;
