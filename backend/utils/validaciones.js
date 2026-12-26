const { puntuacionPassword } = require('./fuerzaPassword');

function validarRegistro(datos) {
  if (typeof datos.email !== 'string' || datos.email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email.trim())) {
    return { valido: false, mensaje: "El formato del email no es válido." };
  }
  if (typeof datos.password !== 'string' || datos.password.length < 12) {
    return { valido: false, campo: 'password', mensaje: "La contraseña debe tener al menos 12 caracteres." };
  }
  if (datos.password.length > 128) {
    return { valido: false, campo: 'password', mensaje: "La contraseña no puede superar 128 caracteres." };
  }
  if (typeof datos.nickname !== 'string' || datos.nickname.trim() === '') {
    return { valido: false, mensaje: "El nickname es obligatorio." };
  }
  if (datos.nickname.trim().length > 50 || /[\u0000-\u001f\u007f]/.test(datos.nickname)) {
    return { valido: false, mensaje: "El nombre debe tener como máximo 50 caracteres válidos." };
  }
  if (puntuacionPassword(datos.password, datos) < 2) {
    return { valido: false, campo: 'password', mensaje: "La contraseña es demasiado previsible. Prueba con varias palabras poco relacionadas." };
  }
  return { valido: true };
}

module.exports = { validarRegistro };
