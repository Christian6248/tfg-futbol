const supabase = require('../config/supabaseClient');
const { calcularSesgo } = require('../utils/calculos');
const { validarRegistro } = require('../utils/validaciones');
const { validarCredencialesLogin } = require('../utils/seguridad');

const registrarUsuario = async (req, res) => {
  try {
    const { email, password, nickname, id_equipo_favorito } = req.body; 

    const validacion = validarRegistro({ email, password, nickname });
    if (!validacion.valido) {
      return res.status(400).json({ exito: false, mensaje: validacion.mensaje });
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

    // Obtener sesión con token JWT para el nuevo usuario
    let token = authData.session?.access_token || null;
    if (!token) {
      const { data: loginData } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      token = loginData?.session?.access_token || null;
    }

    res.status(201).json({
      exito: true,
      mensaje: "Usuario registrado correctamente",
      datos: {
        id: uuidUsuario,
        email,
        nickname,
        id_equipo_favorito: id_equipo_favorito ? Number(id_equipo_favorito) : null
      },
      token: token
    });

  } catch (error) {
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

const loginUsuario = async (req, res) => {
  try {
    const { email, password } = req.body; 

    // Aplicamos la validación de seguridad aislada que hemos testeado con Jest
    const validacion = validarCredencialesLogin(email, password);
    if (!validacion.valido) {
      return res.status(400).json({ exito: false, mensaje: validacion.mensaje });
    }

    // Usamos los datos limpios y sanitizados devueltos por la función (email en minúsculas y sin espacios)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: validacion.datos.email,
      password: validacion.datos.password,
    });

    if (error) throw error;

    const { data: datosPerfil, error: errorPerfil } = await supabase
      .from('usuario')
      .select('nickname, id_equipo_favorito')
      .eq('id_usuario', data.user.id)
      .single();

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
    res.status(401).json({ exito: false, mensaje: "Credenciales incorrectas o error en el login" });
  }
};

const actualizarEquipoFavorito = async (req, res) => {
  try {
    const { id_usuario, id_equipo_favorito } = req.body; 

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    const client = req.supabase || supabase;
    const { data, error } = await client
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
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

const obtenerEstadisticasUsuario = async (req, res) => {
  try {
    const { id_usuario } = req.params;

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    const client = req.supabase || supabase;

    const { count: totalPartidos } = await client
      .from('votacion_partido')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', id_usuario)
      .not('nota_partido', 'is', null);

    const { count: totalArbitros } = await client
      .from('votacion_partido')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', id_usuario)
      .not('nota_arbitro', 'is', null);

    const { count: totalJugadores } = await client
      .from('votacion_jugador')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', id_usuario);

    const { data: usuarioDb } = await client
      .from('usuario')
      .select('nickname, email, id_equipo_favorito')
      .eq('id_usuario', id_usuario)
      .single();

    const { data: partidosVotados } = await client
      .from('votacion_partido')
      .select('nota_partido, id_partido')
      .eq('id_usuario', id_usuario)
      .order('nota_partido', { ascending: false })
      .limit(3);

    const { data: topJugadoresDb } = await client
      .from('vista_top_jugadores')
      .select('nombre, id_equipo, nota_media')
      .eq('id_usuario', id_usuario)
      .gte('total_votos', 5) 
      .order('nota_media', { ascending: false })
      .limit(3);

    const { data: topEquiposDb } = await client
      .from('vista_top_equipos')
      .select('id_equipo, nota_media')
      .eq('id_usuario', id_usuario)
      .order('nota_media', { ascending: false })
      .limit(3);

    let sesgo = {
      mediaFavorito: 0,
      mediaResto: 0,
      indice: 0,
      etiqueta: "Analista Neutral"
    };

    if (usuarioDb && usuarioDb.id_equipo_favorito) {
      const { data: votosUsuario } = await client
        .from('votacion_jugador')
        .select('nota, participacion(id_equipo)')
        .eq('id_usuario', id_usuario);

      if (votosUsuario && votosUsuario.length > 0) {
        let sumaFav = 0;
        let cuentaFav = 0;
        let sumaResto = 0;
        let cuentaResto = 0;

        votosUsuario.forEach(v => {
          if (v.participacion) {
            if (v.participacion.id_equipo === usuarioDb.id_equipo_favorito) {
              sumaFav += v.nota;
              cuentaFav++;
            } else {
              sumaResto += v.nota;
              cuentaResto++;
            }
          }
        });

        const mediaFav = cuentaFav > 0 ? Number((sumaFav / cuentaFav).toFixed(1)) : 0;
        const mediaResto = cuentaResto > 0 ? Number((sumaResto / cuentaResto).toFixed(1)) : 0;
        
        sesgo = calcularSesgo(mediaFav, mediaResto);
      }
    }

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
        jugadoresVotados: totalJugadores || 0,
        arbitrosVotados: totalArbitros || 0
      },
      rankings: {
        partidos: partidosVotados || [],
        jugadores: jugadoresFormateados,
        equipos: equiposFormateados
      },
      sesgo: sesgo
    });

  } catch (error) {
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

module.exports = { 
  registrarUsuario, 
  loginUsuario, 
  actualizarEquipoFavorito, 
  obtenerEstadisticasUsuario 
};