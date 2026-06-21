function validarPuntuacion(nota) {
  const valor = Number(nota);
  
  if (nota === undefined || nota === null || isNaN(valor)) {
    return { valido: false, mensaje: "La calificación debe ser un número válido." };
  }
  if (valor < 0 || valor > 10) {
    return { valido: false, mensaje: "La puntuación debe estar comprendida entre 0 y 10." };
  }
  
  const notaFormateada = Number(valor.toFixed(1));
  
  return { 
    valido: true, 
    nota: notaFormateada 
  };
}

module.exports = { validarPuntuacion };