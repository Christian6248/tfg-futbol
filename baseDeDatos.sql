CREATE TABLE Equipo(
    id_equipo INT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    logo_url VARCHAR(255)
);

CREATE TABLE Jugador(
    id_jugador INT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    posicion VARCHAR(50)
);

CREATE TABLE Arbitro(
    id_arbitro INT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL
);

CREATE TABLE Usuario(
    id_usuario UUID PRIMARY KEY,
    email VARCHAR(100) NOT NULL,
    nickname VARCHAR(50) NOT NULL
);

CREATE TABLE Partido(
    id_partido INT PRIMARY KEY,
    fecha TIMESTAMP NOT NULL,
    estado SMALLINT NOT NULL,
    goles_local SMALLINT,
    goles_visitante SMALLINT,

    id_equipo_local INT,
    id_equipo_visitante INT,
    id_arbitro INT,

    FOREIGN KEY (id_equipo_local) REFERENCES Equipo(id_equipo),
    FOREIGN KEY (id_equipo_visitante) REFERENCES Equipo(id_equipo),
    FOREIGN KEY (id_arbitro) REFERENCES Arbitro(id_arbitro)
);

CREATE TABLE Participacion(
    id_participacion INT PRIMARY KEY,
    titular BOOLEAN NOT NULL,

    id_partido INT,
    id_jugador INT,

    FOREIGN KEY (id_partido) REFERENCES Partido(id_partido),
    FOREIGN KEY (id_jugador) REFERENCES Jugador(id_jugador)
);

CREATE TABLE Votacion_Partido(
    id_voto_partido UUID PRIMARY KEY,
    nota_arbitro SMALLINT,
    nota_partido SMALLINT,

    id_usuario UUID,
    id_partido INT,

    FOREIGN KEY (id_usuario) REFERENCES Usuario(id_usuario),
    FOREIGN KEY (id_partido) REFERENCES Partido(id_partido)
);

CREATE TABLE Votacion_Jugador(
    id_voto UUID PRIMARY KEY,
    nota SMALLINT,

    id_usuario UUID,
    id_participacion INT,

    FOREIGN KEY (id_usuario) REFERENCES Usuario(id_usuario),
    FOREIGN KEY (id_participacion) REFERENCES Participacion(id_participacion)
);

