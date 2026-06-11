const supabase = require('../config/supabaseClient');

const registrarUsuario = async (req, res) => {
  try {
    const { email, password, nickname, id_equipo_favorito } = req.body; 
    console.log(`-> Petición recibida: POST /api/auth/registro para ${email}`);

    if (!nickname) {
      return res.status(400).json({ exito: false, mensaje: "El nickname es obligatorio." });
    }

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) throw authError;

    const uuidUsuario = authData.user?.id; 

    if (!uuidUsuario) {
      throw new Error("No se pudo obtener el ID del usuario registrado.");
    }

    const { error: dbError } = await supabase
      .from('usuario')
      .insert({
        id_usuario: uuidUsuario,
        email: email,
        nickname: nickname,
        id_equipo_favorito: id_equipo_favorito ? Number(id_equipo_favorito) : null 
      });

    if (dbError) throw dbError;

    res.status(201).json({
      exito: true,
      mensaje: "Usuario registrado correctamente",
      datos: {
        id: uuidUsuario,
        email,
        nickname,
        id_equipo_favorito
      }
    });

  } catch (error) {
    console.error("Error en registro:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

const loginUsuario = async (req, res) => {
  try {
    const { email, password } = req.body; 
    console.log(`-> Petición recibida: POST /api/auth/login para ${email}`);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email,
      password: password,
    });

    if (error) throw error;

    const { data: datosPerfil, error: errorPerfil } = await supabase
      .from('usuario')
      .select('nickname, id_equipo_favorito')
      .eq('id_usuario', data.user.id)
      .single();

    if (errorPerfil) {
      console.warn(`Aviso: No se encontraron metadatos públicos para el usuario ${data.user.id}`);
    }

    res.status(200).json({
      exito: true,
      mensaje: "Login exitoso",
      datos: {
        id: data.user.id,
        email: data.user.email,
        nickname: datosPerfil?.nickname || 'Aficionado',
        id_equipo_favorito: datosPerfil?.id_equipo_favorito || null
      },
      token: data.session.access_token 
    });

  } catch (error) {
    console.error("Error en login:", error.message);
    res.status(401).json({ exito: false, mensaje: "Credenciales incorrectas o error en el login" });
  }
};

const actualizarEquipoFavorito = async (req, res) => {
  try {
    const { id_usuario, id_equipo_favorito } = req.body; 

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    console.log(`-> POST /api/auth/equipo-favorito | Usuario: ${id_usuario} | Equipo: ${id_equipo_favorito}`);

    const { data, error } = await supabase
      .from('usuario')
      .update({ id_equipo_favorito: id_equipo_favorito ? Number(id_equipo_favorito) : null })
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

const obtenerEstadisticasUsuario = async (req, res) => {
  try {
    const { id_usuario } = req.params;

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    console.log(`-> GET /api/auth/stats/${id_usuario} | Consultando vistas optimizadas`);

    // Contadores rápidos
    const { count: totalPartidos } = await supabase
      .from('votacion_partido')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', id_usuario);

    const { count: totalJugadores } = await supabase
      .from('votacion_jugador')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', id_usuario);

    // Datos básicos del usuario
    const { data: usuarioDb } = await supabase
      .from('usuario')
      .select('nickname, email, id_equipo_favorito')
      .eq('id_usuario', id_usuario)
      .single();

    // Top 3 Partidos
    const { data: partidosVotados } = await supabase
      .from('votacion_partido')
      .select('nota_partido, id_partido')
      .eq('id_usuario', id_usuario)
      .order('nota_partido', { ascending: false })
      .limit(3);

    // Top 3 Jugadores filtrados directamente desde la Vista de Supabase
    const { data: topJugadoresDb } = await supabase
      .from('vista_top_jugadores')
      .select('nombre, id_equipo, nota_media')
      .eq('id_usuario', id_usuario)
      .gte('total_votos', 5) // Mínimo 5 partidos votados aplicado en base de datos
      .order('nota_media', { ascending: false })
      .limit(3);

    // Top 3 Equipos calculados desde la Vista de Supabase
    const { data: topEquiposDb } = await supabase
      .from('vista_top_equipos')
      .select('id_equipo, nota_media')
      .eq('id_usuario', id_usuario)
      .order('nota_media', { ascending: false })
      .limit(3);

    // Mapeamos al formato exacto que ya espera tu frontend de Angular
    const jugadoresFormateados = (topJugadoresDb || []).map(j => ({
      nombre: j.nombre,
      id_equipo: j.id_equipo,
      nota: j.nota_media
    }));

    const equiposFormateados = (topEquiposDb || []).map(e => ({
      id_equipo: e.id_equipo,
      media: e.nota_media
    }));

    return res.status(200).json({
      exito: true,
      usuario: usuarioDb,
      estadisticas: {
        partidosVotados: totalPartidos || 0,
        jugadoresVotados: totalJugadores || 0
      },
      rankings: {
        partidos: partidosVotados || [],
        jugadores: jugadoresFormateados,
        equipos: equiposFormateados
      }
    });

  } catch (error) {
    console.error("Error al obtener estadísticas del usuario:", error.message);
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

module.exports = { 
  registrarUsuario, 
  loginUsuario, 
  actualizarEquipoFavorito, 
  obtenerEstadisticasUsuario 
};