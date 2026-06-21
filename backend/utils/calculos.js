function calcularSesgo(mediaFavorito, mediaResto) {
  const diferencia = Number((mediaFavorito - mediaResto).toFixed(1));
  let etiqueta = "Analista Neutral";
  
  if (diferencia >= 2.0) {
    etiqueta = "Ultra Forofo";
  } else if (diferencia >= 1.0) {
    etiqueta = "Subjetivo / Apasionado";
  } else if (diferencia <= -1.0) {
    etiqueta = "Crítico Exigente";
  }
  
  return {
    mediaFavorito,
    mediaResto,
    indice: diferencia,
    etiqueta: etiqueta
  };
}

module.exports = { calcularSesgo };