const supabase = require('../config/supabaseClient');

// 1. REGISTRAR UN NUEVO USUARIO (Sign Up)
const registrarUsuario = async (req, res) => {
  try {
    const { email, password, nickname } = req.body; // 1º Sacamos los datos que envía el usuario
    console.log(`-> Petición recibida: POST /api/auth/registro para ${email}`);

    // Validación por si se les olvida el nickname
    if (!nickname) {
      return res.status(400).json({ exito: false, mensaje: "El nickname es obligatorio." });
    }

    // Usamos signUp para CREAR la cuenta en Supabase
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) throw authError;

    const uuidUsuario = authData.user?.id; // Este es el ID único que Supabase asigna al usuario

    if(!uuidUsuario) {
      throw new Error("No se pudo obtener el ID del usuario registrado.");
    }

    const {error: dbError} = await supabase
      .from('usuario')
      .insert({
        id_usuario: uuidUsuario,
        email: email,
        nickname: nickname
      });

      if (dbError) throw dbError;


    res.status(201).json({
      exito: true,
      mensaje: "Usuario registrado correctamente",
      datos: {
        id: uuidUsuario,
        email,
        nickname
      }
    });

  } catch (error) {
    console.error("Error en registro:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

// 2. INICIAR SESIÓN / LOGIN (Sign In)
const loginUsuario = async (req, res) => {
  try {
    const { email, password } = req.body; // 1º Sacamos los datos que envía el usuario
    console.log(`-> Petición recibida: POST /api/auth/login para ${email}`);

    // Usamos signInWithPassword para COMPROBAR las credenciales
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password,
    });

    if (error) throw error;

    res.status(200).json({
      exito: true,
      mensaje: "Login exitoso",
      datos: data.user,
      token: data.session.access_token // Esta es la "llave" de sesión
    });

  } catch (error) {
    console.error("Error en login:", error.message);
    res.status(401).json({ exito: false, mensaje: "Credenciales incorrectas o error en el login" });
  }
};

// 3. ACTUALIZAR EL EQUIPO FAVORITO DEL USUARIO
const actualizarEquipoFavorito = async (req, res) => {
  try {
    const { id_usuario, id_equipo_favorito } = req.body; 

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    console.log(`-> POST /api/auth/equipo-favorito | Usuario: ${id_usuario} | Equipo: ${id_equipo_favorito}`);

    // Actualizamos la columna en Supabase
    const { data, error } = await supabase
      .from('usuario')
      .update({ id_equipo_favorito: id_equipo_favorito || null })
      .eq('id_usuario', id_usuario)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      exito: true,
      mensaje: "Equipo favorito actualizado correctamente",
      usuario: data
    });

  } catch (error) {
    console.error("Error al actualizar equipo favorito:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

// Obtener estadísticas de participación del usuario
const obtenerEstadisticasUsuario = async (req, res) => {
    try {
        const { id_usuario } = req.params;

        if (!id_usuario) {
            return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
        }

        console.log(`-> GET /api/auth/stats/${id_usuario} | Calculando participación`);

        // Contar cuántos partidos individuales ha votado
        const { count: totalPartidos, error: errPartidos } = await supabase
            .from('votacion_partido')
            .select('*', { count: 'exact', head: true })
            .eq('id_usuario', id_usuario);

        if (errPartidos) throw errPartidos;

        // Contar cuántas notas ha puesto a jugadores individuales
        const { count: totalJugadores, error: errJugadores } = await supabase
            .from('votacion_jugador')
            .select('*', { count: 'exact', head: true })
            .eq('id_usuario', id_usuario);

        if (errJugadores) throw errJugadores;

        return res.status(200).json({
            exito: true,
            estadisticas: {
                partidosVotados: totalPartidos || 0,
                jugadoresVotados: totalJugadores || 0
            }
        });

    } catch (error) {
        console.error("Error al obtener estadísticas del usuario:", error.message);
        return res.status(500).json({ exito: false, mensaje: error.message });
    }
};

// Exportamos ambas funciones con los nombres que tus rutas esperan
module.exports = { registrarUsuario, loginUsuario, actualizarEquipoFavorito, obtenerEstadisticasUsuario };