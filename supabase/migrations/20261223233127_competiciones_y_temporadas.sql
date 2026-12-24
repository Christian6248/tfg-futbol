-- Catálogo de competiciones de API-Football. Los partidos existentes quedan sin
-- asignar hasta contrastar sus identificadores con el proveedor.
create table public.competicion (
  id_competicion integer primary key check (id_competicion > 0),
  nombre text not null,
  pais text not null,
  categoria text not null check (categoria in ('liga', 'copa_clubes', 'selecciones', 'otra'))
);

create table public.competicion_temporada (
  id_competicion integer not null references public.competicion(id_competicion),
  temporada integer not null check (temporada between 1900 and 9999),
  fecha_inicio date,
  fecha_fin date,
  cobertura jsonb,
  sincronizada_en timestamptz,
  primary key (id_competicion, temporada),
  check (fecha_inicio is null or fecha_fin is null or fecha_fin >= fecha_inicio)
);

alter table public.partido
  add column id_competicion integer,
  add column temporada integer,
  add column ronda text,
  add column estado_proveedor text,
  add column penaltis_local smallint check (penaltis_local >= 0),
  add column penaltis_visitante smallint check (penaltis_visitante >= 0),
  add column detalles_sincronizados_en timestamptz,
  add column estado_detalles jsonb,
  add constraint partido_competicion_temporada_completa
    check ((id_competicion is null) = (temporada is null)),
  add constraint partido_competicion_temporada_fkey
    foreign key (id_competicion, temporada)
    references public.competicion_temporada(id_competicion, temporada);

create index partido_competicion_temporada_ronda_idx
  on public.partido(id_competicion, temporada, ronda);
create index partido_local_idx on public.partido(id_equipo_local);
create index partido_visitante_idx on public.partido(id_equipo_visitante);
create index participacion_jugador_partido_idx on public.participacion(id_jugador, id_partido);
create index participacion_equipo_partido_idx on public.participacion(id_equipo, id_partido);
create index evento_partido_partido_idx on public.evento_partido(id_partido);
create index evento_partido_tipo_partido_idx on public.evento_partido(tipo_evento, id_partido);
create index votacion_jugador_participacion_idx on public.votacion_jugador(id_participacion);

alter table public.competicion enable row level security;
alter table public.competicion_temporada enable row level security;
revoke all on public.competicion, public.competicion_temporada from public, anon, authenticated;
grant select on public.competicion, public.competicion_temporada to anon, authenticated;
grant all on public.competicion, public.competicion_temporada to service_role;
create policy competicion_lectura on public.competicion for select to anon, authenticated using (true);
create policy competicion_temporada_lectura on public.competicion_temporada
  for select to anon, authenticated using (true);

insert into public.competicion (id_competicion, nombre, pais, categoria) values
  (140, 'LaLiga', 'España', 'liga'),
  (39, 'Premier League', 'Inglaterra', 'liga'),
  (135, 'Serie A', 'Italia', 'liga'),
  (78, 'Bundesliga', 'Alemania', 'liga'),
  (61, 'Ligue 1', 'Francia', 'liga'),
  (2, 'Champions League', 'Internacional', 'copa_clubes'),
  (3, 'Europa League', 'Internacional', 'copa_clubes'),
  (848, 'Conference League', 'Internacional', 'copa_clubes'),
  (13, 'Copa Libertadores', 'Internacional', 'copa_clubes'),
  (1, 'Mundial', 'Internacional', 'selecciones'),
  (4, 'Eurocopa', 'Europa', 'selecciones'),
  (5, 'Liga de Naciones UEFA', 'Europa', 'selecciones'),
  (9, 'Copa América', 'América', 'selecciones');
