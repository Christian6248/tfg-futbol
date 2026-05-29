const supabase = require('../config/supabaseClient');

/**
 *  1. TOP 20: Mejores Jugadores de la Comunidad
 * Soporta filtros opcionales por URL: ?posicion=Attacker&equipo=Osasuna
 */
const getMejoresJugadoresComunidad = async (req, res) => {
  try {
    const { posicion, equipo } = req.query;
    console.log(`-> GET /api/estadisticas-comunidad/jugadores | Filtros: posicion=${posicion || 'Todas'}, equipo=${equipo || 'Todos'}`);

    // 1. Diccionario de EQUIPOS (id_equipo -> nombre)
    const { data: listaEquipos, error: errEq } = await supabase.from('equipo').select('id_equipo, nombre');
    if (errEq) throw errEq;
    const mapaEquipos = {};
    listaEquipos.forEach(eq => mapaEquipos[eq.id_equipo] = eq.nombre);

    // 2. Diccionario de JUGADORES (id_jugador -> { nombre, posicion })
    const { data: listaJugadores, error: errJug } = await supabase
      .from('jugador')
      .select('id_jugador, nombre, posicion')
      .range(0, 2000);
    if (errJug) throw errJug;
    const mapaJugadoresDB = {};
    listaJugadores.forEach(j => mapaJugadoresDB[j.id_jugador] = j);

    // 3. Diccionario de PARTIDOS (id_partido -> { id_equipo_local, id_equipo_visitante })
    const { data: listaPartidos, error: errPartidos } = await supabase
      .from('partido')
      .select('id_partido, id_equipo_local, id_equipo_visitante')
      .range(0, 1000);
    if (errPartidos) throw errPartidos;
    const mapaPartidosDB = {};
    listaPartidos.forEach(p => mapaPartidosDB[p.id_partido] = p);

    // 4. Mapa de PARTICIPACIONES planas (Últimas 1.000 para sincronía con el seed)
    const { data: participaciones, error: errPart } = await supabase
      .from('participacion')
      .select('id_participacion, id_partido, id_jugador, posicion_campo')
      .order('id_participacion', { ascending: false })
      .limit(1000);
    if (errPart) throw errPart;
    const mapaParticipaciones = {};
    participaciones.forEach(p => mapaParticipaciones[p.id_participacion] = p);

    // 5. VOTOS crudos (Últimos 1.000)
    const { data: votos, error: errVotos } = await supabase
      .from('votacion_jugador')
      .select('id_participacion, nota')
      .order('id_participacion', { ascending: false })
      .limit(1000);
    if (errVotos) throw errVotos;

    const mapeoRanking = {};
    const filtrarEquipo = equipo && equipo !== 'undefined' && equipo !== '' && equipo !== 'Todos';
    const filtrarPosicion = posicion && posicion !== 'undefined' && posicion !== '' && posicion !== 'Todas';

    // 6. Cruce manual basado en el partido jugado
    votos.forEach(v => {
      if (!v.nota || !v.id_participacion) return;

      const part = mapaParticipaciones[v.id_participacion];
      if (!part) return;

      const jug = mapaJugadoresDB[part.id_jugador];
      const partInfo = mapaPartidosDB[part.id_partido];
      if (!jug || !partInfo) return;

      // Determinamos los nombres de los equipos del partido que jugó
      const nomLocal = mapaEquipos[partInfo.id_equipo_local] || 'Equipo Local';
      const nomVisitante = mapaEquipos[partInfo.id_equipo_visitante] || 'Equipo Visitante';
      
      const posJugador = (part.posicion_campo || jug.posicion || 'Unknown').trim();
      const idJugador = part.id_jugador;

      //  Filtro por Equipo: Comprobamos si el equipo buscado es el local o el visitante de ese partido
      if (filtrarEquipo) {
        const eqBusqueda = equipo.toLowerCase().trim();
        if (nomLocal.toLowerCase().trim() !== eqBusqueda && nomVisitante.toLowerCase().trim() !== eqBusqueda) return;
      }

      //  Filtro por Posición
      if (filtrarPosicion) {
        if (posicion.toLowerCase().trim() !== posJugador.toLowerCase().trim()) return;
      }

      if (!mapeoRanking[idJugador]) {
        mapeoRanking[idJugador] = {
          id_jugador: idJugador,
          nombre: jug.nombre,
          posicion: posJugador,
          equipo: nomLocal, // Le asignamos el equipo del partido de la votación
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapeoRanking[idJugador].sumaNotas += Number(v.nota);
      mapeoRanking[idJugador].totalVotos += 1;
    });

    const ranking = Object.values(mapeoRanking).map(j => ({
      id_jugador: j.id_jugador,
      nombre: j.nombre,
      posicion: j.posicion,
      equipo: j.equipo,
      notaMedia: j.totalVotos > 0 ? parseFloat((j.sumaNotas / j.totalVotos).toFixed(2)) : 0,
      votosEmitidos: j.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });

  } catch (error) {
    console.error("❌ Error grave en filtro relacional:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

/**
 *  2. TOP 20: Mejores Árbitros de la Comunidad
 */
const getMejoresArbitrosComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/arbitros`);

    const { data: votosPartido, error: errVotos } = await supabase
      .from('votacion_partido')
      .select(`
        nota_arbitro,
        partido: id_partido (
          arbitro: id_arbitro ( id_arbitro, nombre )
        )
      `);

    if (errVotos) throw errVotos;

    const mapaArbitros = {};

    votosPartido.forEach(v => {
      const arb = v.partido?.arbitro;
      if (!arb || !v.nota_arbitro) return;

      const idArbitro = arb.id_arbitro;

      if (!mapaArbitros[idArbitro]) {
        mapaArbitros[idArbitro] = {
          id_arbitro: idArbitro,
          nombre: arb.nombre,
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapaArbitros[idArbitro].sumaNotas += v.nota_arbitro;
      mapaArbitros[idArbitro].totalVotos += 1;
    });

    const ranking = Object.values(mapaArbitros).map(a => ({
      id_arbitro: a.id_arbitro,
      nombre: a.nombre,
      notaMedia: a.totalVotos > 0 ? parseFloat((a.sumaNotas / a.totalVotos).toFixed(2)) : 0,
      votosEmitidos: a.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });
  } catch (error) {
    console.error(" Error en ranking árbitros:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

/**
 *  3. TOP 20: Mejores Partidos (Mayor espectáculo general)
 */
const getMejoresPartidosComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/partidos`);

    const { data: votosPartido, error: errVotos } = await supabase
      .from('votacion_partido')
      .select(`
        nota_partido,
        partido: id_partido (
          id_partido,
          jornada,
          goles_local,
          goles_visitante,
          local: id_equipo_local ( nombre ),
          visitante: id_equipo_visitante ( nombre )
        )
      `);

    if (errVotos) throw errVotos;

    const mapaPartidos = {};

    votosPartido.forEach(v => {
      const part = v.partido;
      if (!part || !v.nota_partido) return;

      const idPartido = part.id_partido;

      if (!mapaPartidos[idPartido]) {
        mapaPartidos[idPartido] = {
          id_partido: idPartido,
          jornada: part.jornada,
          equipo_local: part.local?.nombre || 'Local',
          equipo_visitante: part.visitante?.nombre || 'Visitante',
          resultado: `${part.goles_local} - ${part.goles_visitante}`,
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapaPartidos[idPartido].sumaNotas += v.nota_partido;
      mapaPartidos[idPartido].totalVotos += 1;
    });

    const ranking = Object.values(mapaPartidos).map(p => ({
      id_partido: p.id_partido,
      jornada: p.jornada,
      partido: `${p.equipo_local} vs ${p.equipo_visitante}`,
      resultado: p.resultado,
      notaMedia: p.totalVotos > 0 ? parseFloat((p.sumaNotas / p.totalVotos).toFixed(2)) : 0,
      votosEmitidos: p.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });
  } catch (error) {
    console.error(" Error en ranking partidos:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

/**
 *  4. TOP 20: Mejores Equipos (Calculado según la nota media de sus partidos)
 */
const getMejoresEquiposComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/equipos`);

    const { data: votosPartido, error: errVotos } = await supabase
      .from('votacion_partido')
      .select(`
        nota_partido,
        partido: id_partido (
          local: id_equipo_local ( id_equipo, nombre, logo_url ),
          visitante: id_equipo_visitante ( id_equipo, nombre, logo_url )
        )
      `);

    if (errVotos) throw errVotos;

    const mapaEquipos = {};

    votosPartido.forEach(v => {
      const part = v.partido;
      if (!part || !v.nota_partido) return;

      [part.local, part.visitante].forEach(eq => {
        if (!eq) return;
        const idEquipo = eq.id_equipo;

        if (!mapaEquipos[idEquipo]) {
          mapaEquipos[idEquipo] = {
            id_equipo: idEquipo,
            nombre: eq.nombre,
            logo_url: eq.logo_url,
            sumaNotas: 0,
            totalVotos: 0
          };
        }

        mapaEquipos[idEquipo].sumaNotas += v.nota_partido;
        mapaEquipos[idEquipo].totalVotos += 1;
      });
    });

    const ranking = Object.values(mapaEquipos).map(e => ({
      id_equipo: e.id_equipo,
      nombre: e.nombre,
      logo_url: e.logo_url,
      notaMedia: e.totalVotos > 0 ? parseFloat((e.sumaNotas / e.totalVotos).toFixed(2)) : 0,
      votosEmitidos: e.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });
  } catch (error) {
    console.error(" Error en ranking equipos:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

module.exports = {
  getMejoresJugadoresComunidad,
  getMejoresArbitrosComunidad,
  getMejoresPartidosComunidad,
  getMejoresEquiposComunidad
};