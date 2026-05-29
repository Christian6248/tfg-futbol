const supabase = require('../config/supabaseClient');

// Guardar la votación de un usuario
const enviarVotacion = async (req, res) => {
  try {
    // Extraemos las columnas reales que tienes en tu base de datos
    const { id_usuario, id_participacion, nota } = req.body;
    console.log(`-> Petición recibida: POST /api/votaciones del usuario ${id_usuario} para la participación ${id_participacion}`);

    // 1. Validación de seguridad
    if (nota < 1 || nota > 10) {
      return res.status(400).json({ 
        exito: false, 
        mensaje: "La puntuación debe ser un número entre 1 y 10." 
      });
    }

    // 2. Insertar o actualizar usando tus columnas reales
    const { data, error } = await supabase
      .from('votacion_jugador')
      .upsert({
        id_usuario,
        id_participacion,
        nota
      }, { onConflict: 'id_usuario, id_participacion' }) // Evita que un mismo usuario vote dos veces a la misma participación
      .select();

    if (error) throw error;

    res.status(201).json({
      exito: true,
      mensaje: "Votación guardada con éxito",
      datos: data
    });

  } catch (error) {
    console.error("❌ Error al guardar votación:", error.message);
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
      const notaNum = parseFloat(v.nota);
      if (notaNum < 1 || notaNum > 10) {
        return res.status(400).json({ exito: false, mensaje: "Todas las puntuaciones deben estar entre 1 y 10." });
      }
      filasAInsertar.push({
        id_usuario,
        id_participacion: v.id_participacion,
        nota: notaNum
      });
    }

    // Insertamos o actualizamos en bloque masivo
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
    console.error("❌ Error al guardar votación masiva de jugadores:", error.message);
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

        // Validaciones básicas de los datos de entrada
        if (!id_partido || !id_usuario) {
            return res.status(400).json({
                exito: false,
                mensaje: "El ID del partido y el ID del usuario son obligatorios."
            });
        }

        // Insertamos o actualizamos en la tabla 'votacion_partido'
        const { data, error } = await supabase
            .from('votacion_partido')
            .upsert({
                id_partido: id_partido,
                id_usuario: id_usuario,
                nota_partido: nota_partido, // Nota global del encuentro
                nota_arbitro: nota_arbitro  // Nota de la actuación arbitral
            }, { 
                onConflict: 'id_partido, id_usuario' // Evita duplicados si el mismo usuario vota el mismo partido
            })
            .select();

        if (error) throw error;

        res.status(200).json({
            exito: true,
            mensaje: "¡Votación del partido registrada con éxito!",
            datos: data
        });

    } catch (error) {
        console.error("❌ Error al guardar la votación del partido:", error.message);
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

    // Obtener la votación global (partido y árbitro) si existe
    const { data: votoPartido, error: errorPartido } = await supabase
      .from('votacion_partido')
      .select('nota_partido, nota_arbitro')
      .eq('id_usuario', id_usuario)
      .eq('id_partido', id_partido)
      .maybeSingle(); // No da error si no hay registros, devuelve null

    if (errorPartido) throw errorPartido;

    // Obtener las votaciones de los jugadores cruzando con las participaciones del partido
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

    // Convertimos el array de votos a un mapa indexado { id_participacion: nota } para que Angular lo lea al vuelo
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