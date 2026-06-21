function validarRegistro(datos) {
  if (!datos.email || !datos.email.includes('@')) {
    return { valido: false, mensaje: "El formato del email no es válido." };
  }
  if (!datos.password || datos.password.length < 6) {
    return { valido: false, mensaje: "La contraseña debe tener al menos 6 caracteres." };
  }
  if (!datos.nickname || datos.nickname.trim() === '') {
    return { valido: false, mensaje: "El nickname es obligatorio." };
  }
  return { valido: true };
}

module.exports = { validarRegistro };