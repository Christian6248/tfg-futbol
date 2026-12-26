const supabase = require('../config/supabaseClient');
const { validarPuntuacion } = require('../utils/votos');

// Guardar la votación de un usuario
const enviarVotacion = async (req, res) => {
  try {
    const { id_participacion, nota } = req.body;
    const id_usuario = req.usuario.id;
    console.log(`-> Petición recibida: POST /api/votaciones del usuario ${id_usuario} para la participación ${id_participacion}`);

    const validacion = validarPuntuacion(nota);
    if (!validacion.valido) {
      return res.status(400).json({ exito: false, mensaje: validacion.mensaje });
    }

    const client = req.supabase || supabase;
    const { data, error } = await client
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
    res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

const enviarVotacionesMasivas = async (req, res) => {
  try {
    const { votos } = req.body;
    const id_usuario = req.usuario.id;
    console.log(`-> Petición recibida: POST /api/votaciones/masiva del usuario ${id_usuario}`);

    if (!id_usuario || !votos || votos.length === 0) {
      return res.status(400).json({ exito: false, mensaje: "Datos de votación insuficientes o vacíos." });
    }

    const filasAInsertar = [];
    for (const v of votos) {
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

    const client = req.supabase || supabase;
    const { data, error } = await client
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
    res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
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
    res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.'});
  }
};

const votarPartido = async (req, res) => {
    try {
        const { id_partido, nota_partido, nota_arbitro, id_participacion_mvp } = req.body;
        const id_usuario = req.usuario.id;
        console.log(`-> Petición recibida: POST /api/votaciones/partido para el partido ${id_partido}`);

        if (!id_partido || !id_usuario) {
            return res.status(400).json({
                exito: false,
                mensaje: "El ID del partido y el ID del usuario son obligatorios."
            });
        }

        const client = req.supabase || supabase;
        let valPartido = nota_partido == null ? { valido: true, nota: null } : validarPuntuacion(nota_partido);
        let valArbitro = nota_arbitro == null ? { valido: true, nota: null } : validarPuntuacion(nota_arbitro);
        // Conserva votos antiguos con decimales cuando solo se modifica otro campo.
        const esDecimalAnterior = nota => typeof nota === 'number' && Number.isFinite(nota) &&
            nota >= 0 && nota <= 10 && !Number.isInteger(nota);
        if ((!valPartido.valido || !valArbitro.valido) &&
            (valPartido.valido || esDecimalAnterior(nota_partido)) &&
            (valArbitro.valido || esDecimalAnterior(nota_arbitro))) {
            const { data: anterior, error } = await client.from('votacion_partido')
                .select('nota_partido, nota_arbitro').eq('id_partido', id_partido)
                .eq('id_usuario', id_usuario).maybeSingle();
            if (error) throw error;
            if (!valPartido.valido && anterior?.nota_partido != null && Number(anterior.nota_partido) === nota_partido) {
                valPartido = { valido: true, nota: nota_partido };
            }
            if (!valArbitro.valido && anterior?.nota_arbitro != null && Number(anterior.nota_arbitro) === nota_arbitro) {
                valArbitro = { valido: true, nota: nota_arbitro };
            }
        }
        if (!valPartido.valido || !valArbitro.valido) {
            return res.status(400).json({
                exito: false,
                mensaje: "Las puntuaciones del partido y del árbitro deben ser números enteros entre 0 y 10."
            });
        }

        if (id_participacion_mvp != null) {
            if (!Number.isSafeInteger(id_participacion_mvp) || id_participacion_mvp <= 0) {
                return res.status(400).json({ exito: false, mensaje: 'MVP no válido.' });
            }
            const { data: participacion, error: errorMvp } = await client.from('participacion')
                .select('id_equipo, id_partido, partido!inner(id_equipo_local, id_equipo_visitante)')
                .eq('id_participacion', id_participacion_mvp).eq('id_partido', id_partido).maybeSingle();
            if (errorMvp) throw errorMvp;
            if (!participacion || ![participacion.partido.id_equipo_local, participacion.partido.id_equipo_visitante].includes(participacion.id_equipo)) {
                return res.status(400).json({ exito: false, mensaje: 'El MVP debe pertenecer a uno de los dos equipos del partido.' });
            }
        }
        const { data, error } = await client
            .from('votacion_partido')
            .upsert({
                id_partido: id_partido,
                id_usuario: id_usuario,
                nota_partido: valPartido.nota,
                nota_arbitro: valArbitro.nota,
                ...(id_participacion_mvp != null ? { id_participacion_mvp } : {})
            }, { 
                onConflict: 'id_partido, id_usuario'
            })
            .select();

        if (error?.code === 'PGRST204' && id_participacion_mvp != null) {
            return res.status(409).json({ exito: false, mensaje: 'La base de datos aún no tiene habilitado el guardado del MVP.' });
        }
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
            mensaje: "Error interno al procesar la votación del partido"
        });
    }
};

const obtenerVotosPreviosUsuario = async (req, res) => {
  try {
    const { id_partido } = req.params;
    const id_usuario = req.usuario.id;
    console.log(`-> Petición recibida: GET /api/votaciones/usuario/${id_usuario}/partido/${id_partido}`);

    if (!id_usuario || !id_partido) {
      return res.status(400).json({
        exito: false,
        mensaje: "El ID del usuario y el ID del partido son obligatorios."
      });
    }

    const client = req.supabase || supabase;
    const { data: votoPartido, error: errorPartido } = await client
      .from('votacion_partido')
      .select('*')
      .eq('id_usuario', id_usuario)
      .eq('id_partido', id_partido)
      .maybeSingle();

    if (errorPartido) throw errorPartido;

    const { data: votosJugadores, error: errorJugadores } = await client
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
    res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

module.exports = { 
  enviarVotacion, 
  enviarVotacionesMasivas,
  obtenerJugadoresPartido, 
  votarPartido,
  obtenerVotosPreviosUsuario
};
