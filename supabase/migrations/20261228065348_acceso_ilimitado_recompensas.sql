-- El acceso se administra desde la base de datos y no modifica los puntos ganados.
create table futvote_privado.acceso_recompensas_ilimitado (
  usuario uuid primary key references public.usuario(id_usuario) on delete cascade
);
alter table futvote_privado.acceso_recompensas_ilimitado enable row level security;
revoke all on table futvote_privado.acceso_recompensas_ilimitado from public, anon, authenticated;

create or replace function futvote_privado.personalizacion_v1(p_accion text, p_datos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := auth.uid();
  total bigint;
  ilimitados boolean;
  t text;
  c text;
  a text;
  preferencias jsonb;
  minimo integer;
begin
  if u is null then raise exception 'Sesión requerida' using errcode = '42501'; end if;
  select exists (select 1 from futvote_privado.acceso_recompensas_ilimitado where usuario = u) into ilimitados;
  select coalesce(sum(puntos), 0) into total from futvote_privado.puntos_recompensa where usuario = u;
  if p_accion = 'guardar' then
    t := p_datos->>'tema'; c := p_datos->>'campo'; a := p_datos->>'adorno';
    minimo := case t when 'claro' then 0 when 'oscuro' then 0 when 'estadio' then 250
      when 'aurora' then 750 when 'matrix' then 1000 when 'arena' then 1250 when 'navidad' then 1500
      when 'granate' then 1750 when 'halloween' then 2000 when 'oceano' then 2250
      when 'pascua' then 2500 when 'lavanda' then 2750 when 'verano' then 3000 when 'retro' then 3500 end;
    if minimo is null or c is null or c not in ('automatico','carbon','azul')
      or a is null or a not in ('ninguno','nieve','telarana','flores','sol') then
      raise exception 'Personalización no válida' using errcode = '22023'; end if;
    if not ilimitados and (total < minimo
      or total < (case c when 'carbon' then 1000 when 'azul' then 1500 else 0 end)
      or total < (case a when 'nieve' then 500 when 'telarana' then 750 when 'flores' then 1000 when 'sol' then 1250 else 0 end)) then
      raise exception 'Personalización bloqueada' using errcode = '42501'; end if;
    insert into futvote_privado.personalizacion(usuario, tema, campo, adorno) values (u, t, c, a)
      on conflict (usuario) do update set tema = excluded.tema, campo = excluded.campo, adorno = excluded.adorno;
  elsif p_accion is distinct from 'obtener' then
    raise exception 'Acción desconocida' using errcode = '22023';
  end if;
  select jsonb_build_object('tema', tema, 'campo', campo, 'adorno', adorno) into preferencias
    from futvote_privado.personalizacion where usuario = u;
  return jsonb_build_object('puntos', total, 'ilimitados', ilimitados, 'preferencias',
    coalesce(preferencias, '{"tema":"claro","campo":"automatico","adorno":"ninguno"}'::jsonb));
end;
$$;
revoke all on function futvote_privado.personalizacion_v1(text,jsonb) from public, anon, authenticated;
grant execute on function futvote_privado.personalizacion_v1(text,jsonb) to authenticated;
