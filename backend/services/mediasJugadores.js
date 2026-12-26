// Una fila por participación. Se conservan suma y recuento para medias ponderadas.
async function obtenerResumenJugadores(db, identificadores) {
  const ids = [...new Set(identificadores.filter(Number.isSafeInteger))];
  const resumen = new Map();
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await db.from('resumen_votos_jugador')
      .select('id_participacion,suma_notas,total_votos').in('id_participacion', ids.slice(i, i + 300));
    if (error) throw error;
    for (const fila of data || []) if (Number(fila.total_votos) > 0) resumen.set(fila.id_participacion, {
      suma: Number(fila.suma_notas), count: Number(fila.total_votos)
    });
  }
  return resumen;
}

module.exports = { obtenerResumenJugadores };
