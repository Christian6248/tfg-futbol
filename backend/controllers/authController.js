const supabase = require('../config/supabaseClient');
const { calcularSesgo } = require('../utils/calculos');
const { validarRegistro } = require('../utils/validaciones');
const { validarCredencialesLogin } = require('../utils/seguridad');
const { crearClienteAuth } = require('../config/supabaseAuthClient');
const { leerPaginado } = require('../services/competiciones');
const { resumirVotosJugadorPerfil } = require('../services/resumenVotosJugadorPerfil');
const { ACCESO, RENOVACION, leerCookies, guardarSesion, borrarSesion } = require('../config/sesiones');

// Los navegadores reciben las credenciales únicamente mediante cookies HttpOnly.
function entregarSesion(req, res, sesion) {
  if (!sesion) return { sesion: false, token: null };
  if (!req.get('origin')) return { token: sesion.access_token };
  guardarSesion(res, sesion);
  return { sesion: true };
}

function responderRegistroExistente(res) {
  return res.status(409).json({ exito: false, campo: 'email',
    mensaje: 'No se pudo crear la cuenta. Si ya tienes una, inicia sesión con ese correo.' });
}

const registrarUsuario = async (req, res) => {
  try {
    const { email, password, nickname, id_equipo_favorito } = req.body;
    const validacion = validarRegistro({ email, password, nickname });
    if (!validacion.valido) return res.status(400).json({ exito: false, mensaje: validacion.mensaje, campo: validacion.campo });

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
    // Auth puede devolver un usuario simulado para un correo ya confirmado.
    if (Array.isArray(authData.user.identities) && authData.user.identities.length === 0) {
      return responderRegistroExistente(res);
    }

    // El perfil se crea mediante el disparador de Auth, incluso si hay confirmación de correo.
    return res.status(201).json({
      exito: true,
      mensaje: 'Usuario registrado correctamente',
      datos: { id: authData.user.id, email: correo, nickname: apodo, id_equipo_favorito: favorito },
      ...entregarSesion(req, res, authData.session)
    });
  } catch (error) {
    if (['user_already_exists', 'email_exists'].includes(error.code)) return responderRegistroExistente(res);
    if (error.status === 429) return res.status(429).json({ exito: false, mensaje: 'Demasiados intentos. Inténtalo más tarde.' });
    if (error.code === 'weak_password') return res.status(400).json({ exito: false, campo: 'password', mensaje: 'Elige una contraseña más segura.' });
    if (error.code === 'email_address_invalid') return res.status(400).json({ exito: false, campo: 'email', mensaje: 'Revisa el correo electrónico.' });
    if (error.status === 400 || error.status === 422) {
      return res.status(400).json({ exito: false, mensaje: 'No se pudo completar el registro con esos datos.' });
    }
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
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
      ...entregarSesion(req, res, data.session)
    });
  } catch (error) {
    return res.status(401).json({ exito: false, mensaje: 'Credenciales incorrectas o error en el login' });
  }
};

const restaurarSesion = async (req, res) => {
  const cookies = leerCookies(req);
  try {
    let token = cookies[ACCESO];
    const verificacion = token ? await supabase.auth.getUser(token) : null;
    if (verificacion?.error && (verificacion.error.status >= 500 || verificacion.error.status === 429 ||
        verificacion.error.name === 'AuthRetryableFetchError')) {
      return res.status(503).json({ exito: false, mensaje: 'No se pudo comprobar la sesión.' });
    }
    let usuario = verificacion?.data?.user;
    if (!usuario && cookies[RENOVACION]) {
      const { data, error } = await crearClienteAuth().auth.refreshSession({ refresh_token: cookies[RENOVACION] });
      if (error || !data?.session) {
        if (error?.status >= 500 || error?.status === 429 || error?.name === 'AuthRetryableFetchError') {
          return res.status(503).json({ exito: false, mensaje: 'No se pudo renovar la sesión.' });
        }
      } else {
        guardarSesion(res, data.session);
        token = data.session.access_token;
        usuario = data.user;
      }
    }
    if (!usuario) {
      borrarSesion(res);
      return res.status(401).json({ exito: false, mensaje: 'La sesión ha caducado.' });
    }
    const { data: perfil, error } = await crearClienteAuth(token).from('usuario')
      .select('nickname,id_equipo_favorito').eq('id_usuario', usuario.id).single();
    if (error) throw error;
    return res.json({ exito: true, sesion: true, datos: { id: usuario.id, email: usuario.email,
      nickname: perfil.nickname, id_equipo_favorito: perfil.id_equipo_favorito } });
  } catch (error) {
    return res.status(503).json({ exito: false, mensaje: 'No se pudo comprobar la sesión.' });
  }
};

const cerrarSesion = async (req, res) => {
  const cookies = leerCookies(req);
  try {
    let token = cookies[ACCESO];
    if (token) {
      const { error } = await crearClienteAuth().auth.admin.signOut(token, 'local');
      if (!error) token = null;
    }
    if (cookies[RENOVACION]) {
      // Si el acceso caducó, renovar para poder revocar la sesión actual.
      if (!token && cookies[ACCESO]) { borrarSesion(res); return res.json({ exito: true }); }
      const { data } = await crearClienteAuth().auth.refreshSession({ refresh_token: cookies[RENOVACION] });
      token = data?.session?.access_token;
    }
    if (token) await crearClienteAuth().auth.admin.signOut(token, 'local');
  } catch { /* La cookie se elimina aunque Auth no esté disponible. */ }
  borrarSesion(res);
  return res.json({ exito: true });
};

const actualizarEquipoFavorito = async (req, res) => {
  try {
    const { id_equipo_favorito } = req.body;
    const id_usuario = req.usuario.id;

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    const client = req.supabase;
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
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

const actualizarNickname = async (req, res) => {
  const nickname = typeof req.body?.nickname === 'string' ? req.body.nickname.trim() : '';
  if (!nickname || nickname.length > 50 || /[\u0000-\u001f\u007f]/.test(nickname)) {
    return res.status(400).json({ exito: false, mensaje: 'El nombre debe tener entre 1 y 50 caracteres.' });
  }
  try {
    const { data, error } = await req.supabase.from('usuario').update({ nickname })
      .eq('id_usuario', req.usuario.id).select('id_usuario,nickname').maybeSingle();
    if (error?.code === '23505') return res.status(409).json({ exito: false, mensaje: 'Ese nombre ya está en uso.' });
    if (error) throw error;
    if (!data) return res.status(404).json({ exito: false, mensaje: 'Perfil no disponible.' });
    return res.json({ exito: true, usuario: data });
  } catch (error) {
    console.error('Error al actualizar el nombre:', error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo guardar el nombre.' });
  }
};

const obtenerEstadisticasUsuario = async (req, res) => {
  try {
    const id_usuario = req.usuario.id;

    if (!id_usuario) {
      return res.status(400).json({ exito: false, mensaje: "ID de usuario requerido." });
    }

    const client = req.supabase;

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
      .not('nota_partido', 'is', null)
      .order('nota_partido', { ascending: false })
      .limit(3);

    const votosUsuario = await leerPaginado(client, 'votacion_jugador',
      'id_voto,nota,participacion(id_equipo,id_jugador,jugador(nombre))', 'id_voto',
      q => q.eq('id_usuario', req.usuario.id));
    const resumen = resumirVotosJugadorPerfil(votosUsuario, usuarioDb?.id_equipo_favorito);

    let sesgo = {
      mediaFavorito: 0,
      mediaResto: 0,
      indice: 0,
      etiqueta: "Analista Neutral"
    };

    if (usuarioDb?.id_equipo_favorito) {
      sesgo = calcularSesgo(resumen.mediaFavorito, resumen.mediaResto);
    }

    const jugadoresFormateados = resumen.jugadores.map(j => ({
      nombre: j.nombre,
      id_equipo: j.id_equipo,
      nota: j.nota_media
    }));

    const equiposFormateados = resumen.equipos.map(e => ({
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
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

module.exports = { 
  registrarUsuario, 
  loginUsuario, 
  restaurarSesion,
  cerrarSesion,
  actualizarEquipoFavorito, 
  actualizarNickname,
  obtenerEstadisticasUsuario 
};
