const { createClient } = require('@supabase/supabase-js');
const supabase = require('../config/supabaseClient');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

const verificarToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ exito: false, mensaje: 'Acceso denegado. Token no proporcionado.' });
    }

    const token = authHeader.split(' ')[1];
    const { data, error } = await supabase.auth.getUser(token);
    const user = data?.user;
    
    if (error || !user) {
      return res.status(401).json({ exito: false, mensaje: 'Sesión inválida o expirada.' });
    }

    const idUsuarioPeticion = req.body?.id_usuario || req.params?.id_usuario || req.query?.id_usuario;
    if (idUsuarioPeticion && idUsuarioPeticion !== user.id) {
      return res.status(403).json({ exito: false, mensaje: 'Operación no autorizada para este usuario.' });
    }

    req.supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });

    req.usuario = user;
    next();
  } catch (err) {
    console.error('Error en verificarToken:', err);
    return res.status(500).json({ exito: false, mensaje: `Error interno en la autenticación de sesión: ${err.message}` });
  }
};

module.exports = verificarToken;
