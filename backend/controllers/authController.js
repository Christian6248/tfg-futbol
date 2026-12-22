const supabase = require('../config/supabaseClient');
const { calcularSesgo } = require('../utils/calculos');
const { validarRegistro } = require('../utils/validaciones');
const { validarCredencialesLogin } = require('../utils/seguridad');
const { crearClienteAuth } = require('../config/supabaseAuthClient');

const registrarUsuario = async (req, res) => {
  try {
    const { email, password, nickname, id_equipo_favorito } = req.body;
    const validacion = validarRegistro({ email, password, nickname });
    if (!validacion.valido) return res.status(400).json({ exito: false, mensaje: validacion.mensaje });

    const { data: version, error: errorSeguridad } = await supabase.rpc('seguridad_accesos_version');
    if (errorSeguridad || version !== 1) {
      return res.status(503).json({ exito: false, mensaje: 'El registro está pendiente de actualizarse. Inténtalo más tarde.' });
    }

    const correo = email.trim().toLowerCase();
    const apodo = nickname.trim();
    const favorito = id_equipo_favorito == null || id_equipo_favorito === '' ? null : Number(id_equipo_favorito);
    if (apodo.length > 50 || (favorito != null && (!Number.isSafeInteger(favorito) || favorito < 1))) {
      return res.status(400).json({ exito: false, mensaje: 'Datos del perfil no válidos.' });
    }
    if (favorito != null) {
      const { data: equipo, error } = await supabase.from('equipo').select('id_equipo').eq('id_equipo', favorito).maybeSingle();
      if (error) throw error;
      if (!equipo) return res.status(400).json({ exito: false, mensaje: 'El equipo favorito no existe.' });
    }

    const cliente = crearClienteAuth();
    const { data: authData, error: authError } = await cliente.auth.signUp({
      email: correo,
      password,
      options: { data: { nickname: apodo, id_equipo_favorito: favorito } }
    });
    if (authError) throw authError;
    if (!authData.user?.id) throw new Error('No se pudo obtener el ID del usuario registrado.');

    // El perfil se crea mediante el disparador de Auth, incluso si hay confirmación de correo.
    return res.status(201).json({
      exito: true,
      mensaje: 'Usuario registrado correctamente',
      datos: { id: authData.user.id, email: correo, nickname: apodo, id_equipo_favorito: favorito },
      token: authData.session?.access_token || null
    });
  } catch (error) {
    return res.status(500).json({ exito: false, mensaje: error.message });
  }
};

const loginUsuario = async (req, res) => {
  try {
    const { email, password } = req.body;
    const validacion = validarCredencialesLogin(email, password);
    if (!validacion.valido) return res.status(400).json({ exito: false, mensaje: validacion.mensaje });

    const cliente = crearClienteAuth();
    const { data, error } = await cliente.auth.signInWithPassword(validacion.datos);
    if (error) throw error;

    const { data: datosPerfil, error: errorPerfil } = await crearClienteAuth(data.session.access_token)
      .from('usuario').select('nickname, id_equipo_favorito')
      .eq('id_usuario', data.user.id).single();
    if (errorPerfil) throw errorPerfil;

    return res.status(200).json({
      exito: true,
      mensaje: 'Login exitoso',
      datos: {
        id: data.user.id, email: data.user.email, nickname: datosPerfil.nickname,
        id_equipo_favorito: datosPerfil.id_equipo_favorito || null
      },
      token: data.session.access_token
    });
  } catch (error) {
    return res.status(401).json({ exito: false, mensaje: 'Credenciales incorrectas o error en el login' });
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
      .select('id_usuario, nickname, id_equipo_favorito')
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
      .select('nickname, id_equipo_favorito')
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
      usuario: usuarioDb ? { ...usuarioDb, email: req.usuario?.email } : null,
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
