function validarCredencialesLogin(email, password) {
  if (typeof email !== 'string' || email.trim() === '') {
    return { valido: false, mensaje: "El correo electrónico es obligatorio." };
  }
  if (typeof password !== 'string' || password.trim() === '') {
    return { valido: false, mensaje: "La contraseña es obligatoria." };
  }
  
  const emailLimpio = email.trim().toLowerCase();
  
  return { 
    valido: true, 
    datos: { email: emailLimpio, password } 
  };
}

module.exports = { validarCredencialesLogin };
