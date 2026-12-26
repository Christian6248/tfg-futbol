// PostgreSQL devuelve una fila por partido, sin transferir los votos individuales.
async function obtenerResumenPartidos(db, identificadores) {
  const ids = [...new Set(identificadores.filter(Number.isSafeInteger))];
  const resumen = new Map();
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await db.rpc('medias_partidos_publicas', { p_ids: ids.slice(i, i + 300) });
    if (error) throw error;
    for (const fila of data || []) resumen.set(fila.id_partido, {
      nota_media: Number(fila.nota_media), total_votos: Number(fila.total_votos), suma_notas: Number(fila.suma_notas)
    });
  }
  return resumen;
}

function mediasPorPartido(votos) {
  const grupos = new Map();
  for (const v of votos) {
    if (v.nota_partido == null || !Number.isFinite(Number(v.nota_partido))) continue;
    const grupo = grupos.get(v.id_partido) || { suma: 0, cantidad: 0 };
    grupo.suma += Number(v.nota_partido); grupo.cantidad++;
    grupos.set(v.id_partido, grupo);
  }
  return new Map([...grupos].map(([id, g]) => [id, Number((g.suma / g.cantidad).toFixed(1))]));
}

async function conMediaComunidad(db, entradas) {
  try {
    const resumen = await obtenerResumenPartidos(db, entradas.map(e => e.id_partido));
    return entradas.map(e => ({ ...e, nota_media: resumen.get(e.id_partido)?.nota_media ?? null }));
  } catch (error) {
    console.warn('No se pudieron cargar las medias de los partidos:', error.code || error.message);
    return entradas.map(e => ({ ...e, nota_media: null }));
  }
}

module.exports = { obtenerResumenPartidos, mediasPorPartido, conMediaComunidad };
