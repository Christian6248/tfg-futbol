-- El orden se conserva al seguir y dejar de seguir competiciones.
begin;

create table public.usuario_competicion_seguida (
  id_usuario uuid not null references public.usuario(id_usuario) on delete cascade,
  id_competicion integer not null references public.competicion(id_competicion),
  orden integer not null check (orden between 1 and 30),
  primary key (id_usuario, id_competicion),
  unique (id_usuario, orden)
);
create index usuario_competicion_seguida_competicion_idx
  on public.usuario_competicion_seguida(id_competicion);
alter table public.usuario_competicion_seguida enable row level security;
revoke all on public.usuario_competicion_seguida from public, anon, authenticated;
grant select, insert, delete on public.usuario_competicion_seguida to authenticated;
grant all on public.usuario_competicion_seguida to service_role;
create policy preferencias_lectura on public.usuario_competicion_seguida
  for select to authenticated using ((select auth.uid()) = id_usuario);
create policy preferencias_alta on public.usuario_competicion_seguida
  for insert to authenticated with check ((select auth.uid()) = id_usuario);
create policy preferencias_baja on public.usuario_competicion_seguida
  for delete to authenticated using ((select auth.uid()) = id_usuario);

create function public.guardar_competiciones_seguidas(p_ids integer[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_usuario uuid := auth.uid();
begin
  if v_usuario is null then
    raise exception 'Se requiere una sesión.' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) > 30
     or exists (select 1 from unnest(p_ids) as x(id) where id is null or id <= 0)
     or (select count(distinct id) from unnest(p_ids) as x(id)) <> cardinality(p_ids)
     or exists (select 1 from unnest(p_ids) as x(id)
                left join public.competicion c on c.id_competicion = x.id where c.id_competicion is null) then
    raise exception 'Lista de competiciones no válida.' using errcode = '22023';
  end if;
  -- Serializa cambios simultáneos de una misma cuenta.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_usuario::text, 0));
  delete from public.usuario_competicion_seguida where id_usuario = v_usuario;
  insert into public.usuario_competicion_seguida(id_usuario, id_competicion, orden)
    select v_usuario, id, posicion::integer from unnest(p_ids) with ordinality as x(id, posicion);
end;
$$;
revoke all on function public.guardar_competiciones_seguidas(integer[]) from public, anon;
grant execute on function public.guardar_competiciones_seguidas(integer[]) to authenticated;

commit;
