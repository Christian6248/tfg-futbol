function validarRegistro(datos) {
  if (typeof datos.email !== 'string' || !datos.email.trim().includes('@')) {
    return { valido: false, mensaje: "El formato del email no es válido." };
  }
  if (typeof datos.password !== 'string' || datos.password.length < 12) {
    return { valido: false, mensaje: "La contraseña debe tener al menos 12 caracteres." };
  }
  if (typeof datos.nickname !== 'string' || datos.nickname.trim() === '') {
    return { valido: false, mensaje: "El nickname es obligatorio." };
  }
  return { valido: true };
}

module.exports = { validarRegistro };
