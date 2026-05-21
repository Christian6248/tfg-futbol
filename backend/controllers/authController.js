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

// Exportamos ambas funciones con los nombres que tus rutas esperan
module.exports = { registrarUsuario, loginUsuario };