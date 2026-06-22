-- Esquema de producción de FutVote (10 tablas) ordenado para su ejecución directa

CREATE TABLE public.equipo (
  id_equipo integer NOT NULL,
  nombre character varying NOT NULL,
  logo_url character varying,
  CONSTRAINT equipo_pkey PRIMARY KEY (id_equipo)
);

CREATE TABLE public.jugador (
  id_jugador integer NOT NULL,
  nombre character varying NOT NULL,
  posicion character varying,
  CONSTRAINT jugador_pkey PRIMARY KEY (id_jugador)
);

CREATE TABLE public.arbitro (
  id_arbitro integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  nombre character varying NOT NULL,
  CONSTRAINT arbitro_pkey PRIMARY KEY (id_arbitro)
);

CREATE TABLE public.usuario (
  id_usuario uuid NOT NULL,
  email character varying NOT NULL,
  nickname character varying NOT NULL,
  id_equipo_favorito integer,
  CONSTRAINT usuario_pkey PRIMARY KEY (id_usuario),
  CONSTRAINT usuario_id_equipo_favorito_fkey FOREIGN KEY (id_equipo_favorito) REFERENCES public.equipo(id_equipo)
);

CREATE TABLE public.partido (
  id_partido integer NOT NULL,
  fecha timestamp without time zone NOT NULL,
  estado smallint NOT NULL,
  goles_local smallint,
  goles_visitante smallint,
  id_equipo_local integer,
  id_equipo_visitante integer,
  id_arbitro integer,
  jornada integer,
  CONSTRAINT partido_pkey PRIMARY KEY (id_partido),
  CONSTRAINT partido_id_equipo_local_fkey FOREIGN KEY (id_equipo_local) REFERENCES public.equipo(id_equipo),
  CONSTRAINT partido_id_equipo_visitante_fkey FOREIGN KEY (id_equipo_visitante) REFERENCES public.equipo(id_equipo),
  CONSTRAINT partido_id_arbitro_fkey FOREIGN KEY (id_arbitro) REFERENCES public.arbitro(id_arbitro)
);

CREATE TABLE public.participacion (
  id_participacion integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  titular boolean NOT NULL,
  id_partido integer,
  id_jugador integer,
  posicion_campo character varying,
  grid character varying,
  id_equipo integer,
  CONSTRAINT participacion_pkey PRIMARY KEY (id_participacion),
  CONSTRAINT participacion_id_partido_fkey FOREIGN KEY (id_partido) REFERENCES public.partido(id_partido),
  CONSTRAINT participacion_id_jugador_fkey FOREIGN KEY (id_jugador) REFERENCES public.jugador(id_jugador),
  CONSTRAINT participacion_id_equipo_fkey FOREIGN KEY (id_equipo) REFERENCES public.equipo(id_equipo)
);

CREATE TABLE public.votacion_partido (
  id_voto_partido uuid NOT NULL DEFAULT gen_random_uuid(),
  nota_arbitro smallint,
  nota_partido smallint,
  id_usuario uuid,
  id_partido integer,
  CONSTRAINT votacion_partido_pkey PRIMARY KEY (id_voto_partido),
  CONSTRAINT votacion_partido_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuario(id_usuario),
  CONSTRAINT votacion_partido_id_partido_fkey FOREIGN KEY (id_partido) REFERENCES public.partido(id_partido)
);

CREATE TABLE public.votacion_jugador (
  id_voto uuid NOT NULL DEFAULT gen_random_uuid(),
  nota smallint,
  id_usuario uuid,
  id_participacion integer,
  CONSTRAINT votacion_jugador_pkey PRIMARY KEY (id_voto),
  CONSTRAINT votacion_jugador_id_participacion_fkey FOREIGN KEY (id_participacion) REFERENCES public.participacion(id_participacion),
  CONSTRAINT votacion_jugador_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuario(id_usuario)
);

CREATE TABLE public.evento (
  id_evento bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  id_partido integer,
  id_jugador integer,
  tipo character varying,
  detalle character varying,
  minuto smallint,
  CONSTRAINT evento_pkey PRIMARY KEY (id_evento),
  CONSTRAINT evento_id_partido_fkey FOREIGN KEY (id_partido) REFERENCES public.partido(id_partido),
  CONSTRAINT evento_id_jugador_fkey FOREIGN KEY (id_jugador) REFERENCES public.jugador(id_jugador)
);

CREATE TABLE public.evento_partido (
  id_evento uuid NOT NULL DEFAULT gen_random_uuid(),
  id_partido integer,
  id_jugador integer,
  tipo_evento character varying NOT NULL,
  minuto integer NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT evento_partido_pkey PRIMARY KEY (id_evento),
  CONSTRAINT evento_partido_id_partido_fkey FOREIGN KEY (id_partido) REFERENCES public.partido(id_partido),
  CONSTRAINT evento_partido_id_jugador_fkey FOREIGN KEY (id_jugador) REFERENCES public.jugador(id_jugador)
);
