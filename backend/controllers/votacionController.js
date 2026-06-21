const supabase = require('../config/supabaseClient');
const { validarPuntuacion } = require('../utils/votos');

// Guardar la votación de un usuario
const enviarVotacion = async (req, res) => {
  try {
    const { id_usuario, id_participacion, nota } = req.body;
    console.log(`-> Petición recibida: POST /api/votaciones del usuario ${id_usuario} para la participación ${id_participacion}`);

    // Validación de seguridad mediante utilidad aislada
    const validacion = validarPuntuacion(nota);
    if (!validacion.valido) {
      return res.status(400).json({ exito: false, mensaje: validacion.mensaje });
    }

    // Insertar o actualizar usando tus columnas reales
    const { data, error } = await supabase
      .from('votacion_jugador')
      .upsert({
        id_usuario,
        id_participacion,
        nota: validacion.nota
      }, { onConflict: 'id_usuario, id_participacion' })
      .select();

    if (error) throw error;

    res.status(201).json({
      exito: true,
      mensaje: "Votación guardada con éxito",
      datos: data
    });

  } catch (error) {
    console.error(" Error al guardar votación:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

const enviarVotacionesMasivas = async (req, res) => {
  try {
    const { id_usuario, votos } = req.body; 
    console.log(`-> Petición recibida: POST /api/votaciones/masiva del usuario ${id_usuario}`);

    if (!id_usuario || !votos || votos.length === 0) {
      return res.status(400).json({ exito: false, mensaje: "Datos de votación insuficientes o vacíos." });
    }

    const filasAInsertar = [];
    for (const v of votos) {
      // Validamos cada una de las notas del bloque masivo
      const validacion = validarPuntuacion(v.nota);
      if (!validacion.valido) {
        return res.status(400).json({ exito: false, mensaje: `Error en voto: ${validacion.mensaje}` });
      }

      filasAInsertar.push({
        id_usuario,
        id_participacion: v.id_participacion,
        nota: validacion.nota
      });
    }

    const { data, error } = await supabase
      .from('votacion_jugador')
      .upsert(filasAInsertar, { onConflict: 'id_usuario, id_participacion' })
      .select();

    if (error) throw error;

    res.status(200).json({
      exito: true,
      mensaje: "¡Todas las votaciones de los jugadores se han guardado con éxito!",
      datos: data
    });

  } catch (error) {
    console.error(" Error al guardar votación masiva de jugadores:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

const obtenerJugadoresPartido = async (req, res) => {
  try {
    const { id_partido } = req.params;
    console.log(`-> Peticion recibida: GET /api/votaciones/partido/${id_partido}`);

    const { data, error } = await supabase
      .from('participacion')
      .select(`
        id_participacion,
        id_partido,
        id_jugador,
        titular,
        posicion_campo,
        jugador (
          id_jugador,
          nombre,
          posicion
        )
      `)
      .eq('id_partido', id_partido);

    if (error) throw error;

    res.status(200).json({
      exito: true,
      datos: data
    });
  } catch (error) {
    console.error(" Error al obtener jugadores del partido:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message});
  }
};

const votarPartido = async (req, res) => {
    try {
        const { id_partido, id_usuario, nota_partido, nota_arbitro } = req.body;
        console.log(`-> Petición recibida: POST /api/votaciones/partido para el partido ${id_partido}`);

        if (!id_partido || !id_usuario) {
            return res.status(400).json({
                exito: false,
                mensaje: "El ID del partido y el ID del usuario son obligatorios."
            });
        }

        // Validamos la nota global del encuentro
        const valPartido = validarPuntuacion(nota_partido);
        // Validamos la nota de la actuación arbitral
        const valArbitro = validarPuntuacion(nota_arbitro);

        if (!valPartido.valido || !valArbitro.valido) {
            return res.status(400).json({
                exito: false,
                mensaje: "Las puntuaciones del partido y del árbitro deben ser números válidos entre 1 y 10."
            });
        }

        const { data, error } = await supabase
            .from('votacion_partido')
            .upsert({
                id_partido: id_partido,
                id_usuario: id_usuario,
                nota_partido: valPartido.nota,
                nota_arbitro: valArbitro.nota
            }, { 
                onConflict: 'id_partido, id_usuario'
            })
            .select();

        if (error) throw error;

        res.status(200).json({
            exito: true,
            mensaje: "¡Votación del partido registrada con éxito!",
            datos: data
        });

    } catch (error) {
        console.error(" Error al guardar la votación del partido:", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error interno al procesar la votación del partido",
            detalle: error.message
        });
    }
};

const obtenerVotosPreviosUsuario = async (req, res) => {
  try {
    const { id_usuario, id_partido } = req.params;
    console.log(`-> Petición recibida: GET /api/votaciones/usuario/${id_usuario}/partido/${id_partido}`);

    if (!id_usuario || !id_partido) {
      return res.status(400).json({
        exito: false,
        mensaje: "El ID del usuario y el ID del partido son obligatorios."
      });
    }

    const { data: votoPartido, error: errorPartido } = await supabase
      .from('votacion_partido')
      .select('nota_partido, nota_arbitro')
      .eq('id_usuario', id_usuario)
      .eq('id_partido', id_partido)
      .maybeSingle();

    if (errorPartido) throw errorPartido;

    const { data: votosJugadores, error: errorJugadores } = await supabase
      .from('votacion_jugador')
      .select(`
        id_participacion,
        nota,
        participacion!inner(id_partido)
      `)
      .eq('id_usuario', id_usuario)
      .eq('participacion.id_partido', id_partido);

    if (errorJugadores) throw errorJugadores;

    const mapaVotosJugadores = {};
    if (votosJugadores) {
      votosJugadores.forEach(v => {
        mapaVotosJugadores[v.id_participacion] = v.nota;
      });
    }

    res.status(200).json({
      exito: true,
      votoGlobal: votoPartido || null,
      votosJugadores: mapaVotosJugadores
    });

  } catch (error) {
    console.error("Error al obtener votos previos del usuario:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

module.exports = { 
  enviarVotacion, 
  enviarVotacionesMasivas,
  obtenerJugadoresPartido, 
  votarPartido,
  obtenerVotosPreviosUsuario
};