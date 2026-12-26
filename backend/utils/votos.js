function validarPuntuacion(nota) {
  if ((typeof nota !== 'number' && typeof nota !== 'string') ||
      (typeof nota === 'string' && !nota.trim())) {
    return { valido: false, mensaje: "La calificación debe ser un número válido." };
  }
  const valor = Number(nota);
  
  if (nota === undefined || nota === null || isNaN(valor)) {
    return { valido: false, mensaje: "La calificación debe ser un número válido." };
  }
  if (valor < 0 || valor > 10) {
    return { valido: false, mensaje: "La puntuación debe estar comprendida entre 0 y 10." };
  }
  
  if (!Number.isInteger(valor)) {
    return { valido: false, mensaje: "La puntuación debe ser un número entero entre 0 y 10." };
  }

  return { 
    valido: true, 
    nota: valor
  };
}

module.exports = { validarPuntuacion };
