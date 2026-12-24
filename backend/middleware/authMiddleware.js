const supabase = require('../config/supabaseClient');
const { crearClienteAuth } = require('../config/supabaseAuthClient');
const { ACCESO, leerCookies } = require('../config/sesiones');

const verificarToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const bearer = typeof authHeader === 'string' && /^Bearer [^\s]+$/.test(authHeader) ? authHeader.slice(7) : null;
    const token = bearer || leerCookies(req)[ACCESO];
    if (!token) {
      return res.status(401).json({ exito: false, mensaje: 'Acceso denegado. Token no proporcionado.' });
    }

    const { data, error } = await supabase.auth.getUser(token);
    const user = data?.user;
    
    if (error || !user) {
      return res.status(401).json({ exito: false, mensaje: 'Sesión inválida o expirada.' });
    }

    // Comprobar cada origen evita que un ID válido oculte otro ajeno.
    const identificadores = [req.body, req.params, req.query]
      .filter(origen => origen && Object.prototype.hasOwnProperty.call(origen, 'id_usuario'))
      .map(origen => origen.id_usuario);
    if (identificadores.some(id => id !== user.id)) {
      return res.status(403).json({ exito: false, mensaje: 'Operación no autorizada para este usuario.' });
    }

    req.supabase = crearClienteAuth(token);

    req.usuario = user;
    next();
  } catch (err) {
    console.error('Error en verificarToken:', err);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo verificar la sesión.' });
  }
};

module.exports = verificarToken;
