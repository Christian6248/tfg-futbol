-- Esquema de prueba sin datos personales. Solo para Supabase local.
set search_path = public, pg_catalog;

create table public."arbitro" (
  "id_arbitro" integer not null,
  "nombre" character varying(100) not null
);

create table public."equipo" (
  "id_equipo" integer not null,
  "nombre" character varying(100) not null,
  "logo_url" character varying(255)
);

create table public."evento_partido" (
  "id_evento" uuid not null default gen_random_uuid(),
  "id_partido" integer,
  "id_jugador" integer,
  "tipo_evento" character varying(30) not null,
  "minuto" integer not null,
  "created_at" timestamp with time zone default now()
);

create table public."jugador" (
  "id_jugador" integer not null,
  "nombre" character varying(100) not null,
  "posicion" character varying(50)
);

create table public."participacion" (
  "id_participacion" integer not null,
  "titular" boolean not null,
  "id_partido" integer,
  "id_jugador" integer,
  "posicion_campo" character varying(50),
  "grid" character varying(10),
  "id_equipo" integer
);

create table public."partido" (
  "id_partido" integer not null,
  "fecha" timestamp without time zone not null,
  "estado" smallint not null,
  "goles_local" smallint,
  "goles_visitante" smallint,
  "id_equipo_local" integer,
  "id_equipo_visitante" integer,
  "id_arbitro" integer,
  "jornada" integer
);

create table public."usuario" (
  "id_usuario" uuid not null,
  "email" character varying(100) not null,
  "nickname" character varying(50) not null,
  "id_equipo_favorito" integer
);

create table public."votacion_jugador" (
  "id_voto" uuid not null default gen_random_uuid(),
  "nota" smallint,
  "id_usuario" uuid,
  "id_participacion" integer,
  "updated_at" timestamp with time zone default now()
);

create table public."votacion_partido" (
  "id_voto_partido" uuid not null default gen_random_uuid(),
  "nota_arbitro" smallint,
  "nota_partido" smallint,
  "id_usuario" uuid,
  "id_partido" integer,
  "updated_at" timestamp with time zone default now()
);

alter table public."arbitro" add constraint "arbitro_pkey" PRIMARY KEY (id_arbitro);
alter table public."equipo" add constraint "equipo_pkey" PRIMARY KEY (id_equipo);
alter table public."evento_partido" add constraint "evento_partido_pkey" PRIMARY KEY (id_evento);
alter table public."jugador" add constraint "jugador_pkey" PRIMARY KEY (id_jugador);
alter table public."participacion" add constraint "participacion_pkey" PRIMARY KEY (id_participacion);
alter table public."partido" add constraint "partido_pkey" PRIMARY KEY (id_partido);
alter table public."usuario" add constraint "usuario_pkey" PRIMARY KEY (id_usuario);
alter table public."votacion_jugador" add constraint "votacion_jugador_pkey" PRIMARY KEY (id_voto);
alter table public."votacion_partido" add constraint "votacion_partido_pkey" PRIMARY KEY (id_voto_partido);
alter table public."participacion" add constraint "unq_participacion" UNIQUE (id_partido, id_jugador);
alter table public."votacion_jugador" add constraint "usuario_participacion_unico" UNIQUE (id_usuario, id_participacion);
alter table public."votacion_partido" add constraint "unique_partido_usuario" UNIQUE (id_partido, id_usuario);
alter table public."evento_partido" add constraint "evento_partido_id_jugador_fkey" FOREIGN KEY (id_jugador) REFERENCES jugador(id_jugador) ON DELETE CASCADE;
alter table public."evento_partido" add constraint "evento_partido_id_partido_fkey" FOREIGN KEY (id_partido) REFERENCES partido(id_partido) ON DELETE CASCADE;
alter table public."participacion" add constraint "participacion_id_equipo_fkey" FOREIGN KEY (id_equipo) REFERENCES equipo(id_equipo);
alter table public."participacion" add constraint "participacion_id_jugador_fkey" FOREIGN KEY (id_jugador) REFERENCES jugador(id_jugador);
alter table public."participacion" add constraint "participacion_id_partido_fkey" FOREIGN KEY (id_partido) REFERENCES partido(id_partido);
alter table public."partido" add constraint "partido_id_arbitro_fkey" FOREIGN KEY (id_arbitro) REFERENCES arbitro(id_arbitro);
alter table public."partido" add constraint "partido_id_equipo_local_fkey" FOREIGN KEY (id_equipo_local) REFERENCES equipo(id_equipo);
alter table public."partido" add constraint "partido_id_equipo_visitante_fkey" FOREIGN KEY (id_equipo_visitante) REFERENCES equipo(id_equipo);
alter table public."usuario" add constraint "usuario_id_equipo_favorito_fkey" FOREIGN KEY (id_equipo_favorito) REFERENCES equipo(id_equipo);
alter table public."votacion_jugador" add constraint "votacion_jugador_id_participacion_fkey" FOREIGN KEY (id_participacion) REFERENCES participacion(id_participacion);
alter table public."votacion_jugador" add constraint "votacion_jugador_id_usuario_fkey" FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario);
alter table public."votacion_partido" add constraint "votacion_partido_id_partido_fkey" FOREIGN KEY (id_partido) REFERENCES partido(id_partido);
alter table public."votacion_partido" add constraint "votacion_partido_id_usuario_fkey" FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario);

create view public."vista_top_equipos" as
SELECT vj.id_usuario,
    p.id_equipo,
    round(avg(vj.nota), 1) AS nota_media
   FROM votacion_jugador vj
     JOIN participacion p ON vj.id_participacion = p.id_participacion
  GROUP BY vj.id_usuario, p.id_equipo;

create view public."vista_top_jugadores" as
SELECT vj.id_usuario,
    p.id_jugador,
    j.nombre,
    p.id_equipo,
    round(avg(vj.nota), 1) AS nota_media,
    count(*) AS total_votos
   FROM votacion_jugador vj
     JOIN participacion p ON vj.id_participacion = p.id_participacion
     JOIN jugador j ON p.id_jugador = j.id_jugador
  GROUP BY vj.id_usuario, p.id_jugador, j.nombre, p.id_equipo;

-- Permisos anteriores a la migración de seguridad para comprobar su efecto.
grant all on public."arbitro", public."equipo", public."evento_partido", public."jugador", public."participacion", public."partido", public."usuario", public."votacion_jugador", public."votacion_partido" to anon, authenticated, service_role;
grant all on public.vista_top_equipos, public.vista_top_jugadores to anon, authenticated, service_role;

-- Catálogo ficticio mínimo para probar partidos y votaciones.
insert into public.equipo (id_equipo,nombre) values (1,'Atlético Prueba'),(2,'Unión Prueba');
insert into public.arbitro (id_arbitro,nombre) values (1,'Árbitro de prueba');
insert into public.jugador (id_jugador,nombre,posicion) values (1,'Jugador local','F'),(2,'Jugador visitante','G');
insert into public.partido (id_partido,fecha,estado,goles_local,goles_visitante,id_equipo_local,id_equipo_visitante,id_arbitro,jornada)
values (1,'2023-05-01 18:00',2,1,0,1,2,1,1);
insert into public.participacion (id_participacion,titular,id_partido,id_jugador,posicion_campo,grid,id_equipo)
values (1,true,1,1,'F','1:1',1),(2,true,1,2,'G','1:1',2);

