const supabase = require('../config/supabaseClient');

/**
 * Helper para paginar y traer TODOS los registros sin el límite de 1000 filas de PostgREST
 */
const fetchAllRows = async (tableName, selectQuery, orderCol = null) => {
  let allRows = [];
  let from = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    let query = supabase
      .from(tableName)
      .select(selectQuery)
      .range(from, from + pageSize - 1);

    if (orderCol) {
      query = query.order(orderCol, { ascending: true });
    }

    const { data, error } = await query;
    if (error) throw error;

    if (!data || data.length === 0) {
      hasMore = false;
    } else {
      allRows = allRows.concat(data);
      if (data.length < pageSize) {
        hasMore = false;
      } else {
        from += pageSize;
      }
    }
  }
  return allRows;
};

/**
 * 1. TOP 20: Mejores Jugadores de la Comunidad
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
    const listaJugadores = await fetchAllRows('jugador', 'id_jugador, nombre, posicion');
    const mapaJugadoresDB = {};
    listaJugadores.forEach(j => mapaJugadoresDB[j.id_jugador] = j);

    // 3. Mapa de PARTICIPACIONES planas sin limites artificiales
    const participaciones = await fetchAllRows('participacion', 'id_participacion, id_partido, id_jugador, posicion_campo, id_equipo');
    const mapaParticipaciones = {};
    participaciones.forEach(p => mapaParticipaciones[p.id_participacion] = p);

    // 4. VOTOS crudos completos
    const votos = await fetchAllRows('votacion_jugador', 'id_participacion, nota');

    const mapeoRanking = {};
    const filtrarEquipo = equipo && equipo !== 'undefined' && equipo !== '' && equipo !== 'Todos';
    const filtrarPosicion = posicion && posicion !== 'undefined' && posicion !== '' && posicion !== 'Todas';

    // 5. Cruce manual basado en el id_equipo real de la participacion
    votos.forEach(v => {
      if (!v.nota || !v.id_participacion) return;

      const part = mapaParticipaciones[v.id_participacion];
      if (!part) return;

      const jug = mapaJugadoresDB[part.id_jugador];
      if (!jug) return;

      const nombreEquipoReal = mapaEquipos[part.id_equipo] || 'Equipo Desconocido';
      
      const posJugador = (part.posicion_campo || jug.posicion || 'Unknown').trim();
      const idJugador = part.id_jugador;

      if (filtrarEquipo) {
        const eqBusqueda = equipo.toLowerCase().trim();
        if (!nombreEquipoReal.toLowerCase().includes(eqBusqueda)) return;
      }

      if (filtrarPosicion) {
        if (posicion.toLowerCase().trim() !== posJugador.toLowerCase().trim()) return;
      }

      if (!mapeoRanking[idJugador]) {
        mapeoRanking[idJugador] = {
          id_jugador: idJugador,
          nombre: jug.nombre,
          posicion: posJugador,
          equipo: nombreEquipoReal,
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapeoRanking[idJugador].sumaNotas += Number(v.nota);
      mapeoRanking[idJugador].totalVotos += 1;
    });

    // Filtro de umbral: Solo entran al ranking jugadores con al menos 3 votos para evitar anomalías estadísticas
    const ranking = Object.values(mapeoRanking)
      .filter(j => j.totalVotos >= 3)
      .map(j => ({
        id_jugador: j.id_jugador,
        nombre: j.nombre,
        posicion: j.posicion,
        equipo: j.equipo,
        notaMedia: parseFloat((j.sumaNotas / j.totalVotos).toFixed(2)),
        votosEmitidos: j.totalVotos
      }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    
    // Obtenemos todos los nombres de los equipos ordenados de la A a la Z
    const equiposParaFiltro = Object.values(mapaEquipos).sort((a, b) => a.localeCompare(b));

    return res.status(200).json({ 
      exito: true, 
      datos: top20,
      equipos: equiposParaFiltro 
    });

  } catch (error) {
    console.error("❌ Error grave en filtro relacional:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

/**
 * 2. TOP 20: Mejores Árbitros de la Comunidad
 */
const getMejoresArbitrosComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/arbitros`);

    const votosPartido = await fetchAllRows('votacion_partido', `
      nota_arbitro,
      partido: id_partido (
        arbitro: id_arbitro ( id_arbitro, nombre )
      )
    `);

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
 * 3. TOP 20: Mejores Partidos (Mayor espectáculo general)
 */
const getMejoresPartidosComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/partidos`);

    const votosPartido = await fetchAllRows('votacion_partido', `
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
 * 4. TOP 20: Mejores Equipos (Calculado según la nota media de sus partidos)
 */
const getMejoresEquiposComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/equipos`);

    const votosPartido = await fetchAllRows('votacion_partido', `
      nota_partido,
      partido: id_partido (
        local: id_equipo_local ( id_equipo, nombre, logo_url ),
        visitante: id_equipo_visitante ( id_equipo, nombre, logo_url )
      )
    `);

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