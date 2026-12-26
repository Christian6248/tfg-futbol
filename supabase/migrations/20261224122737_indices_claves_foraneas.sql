-- Cubren las claves foráneas señaladas por el analizador de rendimiento.
-- Revisar el bloqueo de escrituras antes de aplicar en una base con tráfico.
create index if not exists evento_partido_id_jugador_idx on public.evento_partido (id_jugador);
create index if not exists partido_id_arbitro_idx on public.partido (id_arbitro);
create index if not exists seguimiento_id_seguido_idx on public.seguimiento (id_seguido);
create index if not exists usuario_id_equipo_favorito_idx on public.usuario (id_equipo_favorito);
