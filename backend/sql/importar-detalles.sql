do $futvote$
declare
  carga jsonb := __CARGA__;
  partido jsonb;
  id integer;
  hay_alineacion boolean;
  hay_eventos boolean;
  importar_alineacion boolean;
  importar_eventos boolean;
begin
  for partido in select value from jsonb_array_elements(carga) loop
    id := (partido->>'id_partido')::integer;
    if not exists (select 1 from public.partido p where p.id_partido = id
      and p.id_competicion = (partido->>'id_competicion')::integer
      and p.temporada = (partido->>'temporada')::integer) then
      raise exception 'El partido % no pertenece a la competición y temporada esperadas', id;
    end if;
    -- Conserva el resultado original cuando se vuelve a aplicar un lote.
    if exists (select 1 from public.partido p where p.id_partido = id
      and p.detalles_sincronizados_en is not null) then
      continue;
    end if;
    select exists(select 1 from public.participacion p where p.id_partido = id) into hay_alineacion;
    select exists(select 1 from public.evento_partido e where e.id_partido = id) into hay_eventos;
    importar_alineacion := not hay_alineacion and (partido->>'alineaciones')::boolean;
    importar_eventos := not hay_eventos and (partido->>'eventosValidos')::boolean;

    if importar_alineacion or importar_eventos then
      insert into public.jugador (id_jugador, nombre, posicion)
      select id_jugador, nombre, posicion from jsonb_to_recordset(partido->'jugadores')
        as j(id_jugador integer, nombre text, posicion text)
      on conflict (id_jugador) do nothing;
    end if;
    if importar_alineacion then
      insert into public.participacion (id_partido, id_jugador, id_equipo, titular, posicion_campo, grid)
      select id, id_jugador, id_equipo, titular, posicion_campo, grid
      from jsonb_to_recordset(partido->'participaciones')
        as p(id_jugador integer, id_equipo integer, titular boolean, posicion_campo text, grid text);
    end if;
    if importar_eventos then
      insert into public.evento_partido (id_partido, id_jugador, tipo_evento, minuto)
      select id, id_jugador, tipo_evento, minuto from jsonb_to_recordset(partido->'eventos')
        as e(id_jugador integer, tipo_evento text, minuto integer);
    end if;
    update public.partido set detalles_sincronizados_en = now(), estado_detalles = jsonb_build_object(
      'alineaciones', case when hay_alineacion then 'existente' when importar_alineacion then 'importado' else 'sin_datos' end,
      'eventos', case when hay_eventos then 'existente' when importar_eventos then 'importado' else 'sin_datos' end)
    where id_partido = id;
  end loop;
end;
$futvote$;
