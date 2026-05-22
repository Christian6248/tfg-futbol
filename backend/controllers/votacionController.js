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

module.exports = { enviarVotacion, obtenerJugadoresPartido };