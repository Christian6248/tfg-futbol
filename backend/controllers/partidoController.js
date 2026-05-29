const supabase = require('../config/supabaseClient');

// Función para obtener todos los partidos con Nombres y Escudos Reales
const obtenerPartidos = async (req, res) => {
    try {
        console.log(" -> Petición recibida: GET /api/partidos | Generando escudos dinámicos");

        // Cargamos los equipos de tu DB (solo id y nombre, ya que no hay logo)
        const { data: listaEquipos, error: errEq } = await supabase
            .from('equipo')
            .select('id_equipo, nombre');
        if (errEq) throw errEq;

        const mapaEquipos = {};
        listaEquipos.forEach(eq => {
            const urlEscudoApi = `https://media.api-sports.io/football/teams/${eq.id_equipo}.png`;

            mapaEquipos[eq.id_equipo] = {
                nombre: eq.nombre,
                logo: urlEscudoApi
            };
        });

        // Pedimos los partidos ordenados por jornada y fecha
        const { data: partidos, error } = await supabase
            .from('partido')
            .select('*')
            .order('jornada', { ascending: true })
            .order('fecha', { ascending: true });

        if (error) throw error;

        // Cruzamos y enriquecemos el JSON para Angular
        const partidosEnriquecidos = partidos.map(p => {
            const equipoLocal = mapaEquipos[p.id_equipo_local] || { nombre: 'Local', logo: '' };
            const equipoVisitante = mapaEquipos[p.id_equipo_visitante] || { nombre: 'Rival', logo: '' };

            return {
                ...p,
                local: {
                    nombre: equipoLocal.nombre,
                    logo: equipoLocal.logo
                },
                visitante: {
                    nombre: equipoVisitante.nombre,
                    logo: equipoVisitante.logo
                }
            };
        });

        // Respuesta estándar e inmune a errores de columnas
        res.status(200).json({
            exito: true,
            total: partidosEnriquecidos.length,
            datos: partidosEnriquecidos
        });

    } catch (error) {
        console.error("❌ Error al obtener los partidos con escudos dinámicos:", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error al obtener los partidos",
            detalle: error.message
        });
    }
}

// Obtener un partido con sus jugadores (alineación)
const obtenerDetallePartido = async (req, res) => {
    try {
        const {id} = req.params; 
        console.log(`-> Peticion recibida: GET /api/partidos/${id}`);

        // Pedimos a Supabase el partido con ese id, incluyendo participaciones relacionadas
        const {data, error} = await supabase
            .from('partido')
            .select(`
                *,
                participacion (
                    id_participacion,
                    titular,
                    posicion_campo,
                    grid,
                    jugador (
                        id_jugador,
                        nombre,
                        posicion
                    )
                )
            `)
            .eq('id_partido', id)
            .single(); 

        if (error) throw error;
        if(!data) return res.status(404).json({
            exito: false,
            mensaje: "Partido no encontrado"
        });

        res.status(200).json({
            exito: true,
            datos: data
        });
    } catch (error) {
        console.error(`Error al obtener el detalle del partido`, error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error al obtener el detalle del partido",
            detalle: error.message
        });
    }
}

// Obtener las estadísticas medias de puntuaciones de un partido
const obtenerEstadisticasMediasPartido = async (req, res) => {
  try {
    const { id_partido } = req.params;

    if (!id_partido) {
      return res.status(400).json({ exito: false, mensaje: "El ID del partido es requerido." });
    }

    console.log(`📊 Calculando medias para el partido: ${id_partido}`);

    const { data: votacionesPartido, error: errGlobal } = await supabase
      .from('votacion_partido')
      .select('nota_partido, nota_arbitro')
      .eq('id_partido', id_partido);

    if (errGlobal) throw errGlobal;

    // Calculamos las medias globales en memoria de forma segura
    let mediaPartidoCalculada = 0;
    let mediaArbitroCalculada = 0;

    if (votacionesPartido && votacionesPartido.length > 0) {
      const sumaPartido = votacionesPartido.reduce((acc, curr) => acc + (curr.nota_partido || 0), 0);
      const sumaArbitro = votacionesPartido.reduce((acc, curr) => acc + (curr.nota_arbitro || 0), 0);
      
      mediaPartidoCalculada = parseFloat((sumaPartido / votacionesPartido.length).toFixed(2));
      mediaArbitroCalculada = parseFloat((sumaArbitro / votacionesPartido.length).toFixed(2));
    }

    const { data: participaciones, error: errPart } = await supabase
      .from('participacion')
      .select(`
        id_participacion,
        titular,
        posicion_campo,
        jugador ( nombre )
      `)
      .eq('id_partido', id_partido);

    if (errPart) throw errPart;

    if (!participaciones || participaciones.length === 0) {
      return res.status(404).json({ exito: false, mensaje: "No hay alineaciones registradas para este encuentro." });
    }

    const idsParticipaciones = participaciones.map(p => p.id_participacion);
    
    const { data: notasJugadores, error: errNotas } = await supabase
      .from('votacion_jugador')
      .select('id_participacion, nota')
      .in('id_participacion', idsParticipaciones);

    if (errNotas) throw errNotas;

    // Agrupamos las notas por participación para sacar la media aritmética exacta
    const estadisticasPlantilla = participaciones.map(p => {
      const votosDeEsteJugador = notasJugadores.filter(n => n.id_participacion === p.id_participacion);
      const totalVotos = votosDeEsteJugador.length;
      
      const sumaNotas = votosDeEsteJugador.reduce((acc, curr) => acc + curr.nota, 0);
      const media = totalVotos > 0 ? parseFloat((sumaNotas / totalVotos).toFixed(2)) : 0;

      return {
        id_participacion: p.id_participacion,
        nombre: p.jugador?.nombre || 'Desconocido',
        posicion: p.posicion_campo || 'Unknown',
        titular: p.titular,
        mediaNota: media,
        totalVotos: totalVotos
      };
    });

    res.status(200).json({
      exito: true,
      id_partido: Number(id_partido),
      mediasGlobales: {
        mediaPartido: mediaPartidoCalculada,
        mediaArbitro: mediaArbitroCalculada
      },
      plantilla: estadisticasPlantilla
    });

  } catch (error) {
    console.error("❌ Error al calcular medias del partido:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

module.exports = {
    obtenerPartidos,
    obtenerDetallePartido,
    obtenerEstadisticasMediasPartido
};