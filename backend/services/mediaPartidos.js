const { leerPaginado } = require('./competiciones');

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
  const ids = [...new Set(entradas.map(e => e.id_partido).filter(Boolean))];
  const votos = [];
  try {
    for (let i = 0; i < ids.length; i += 100) {
      const lote = ids.slice(i, i + 100);
      votos.push(...await leerPaginado(db, 'votacion_partido', 'id_voto_partido,id_partido,nota_partido',
        'id_voto_partido', q => q.in('id_partido', lote).not('nota_partido', 'is', null)));
    }
    const medias = mediasPorPartido(votos);
    return entradas.map(e => ({ ...e, nota_media: medias.get(e.id_partido) ?? null }));
  } catch (error) {
    console.warn('No se pudieron cargar las medias de los partidos:', error.message);
    return entradas.map(e => ({ ...e, nota_media: null }));
  }
}

module.exports = { mediasPorPartido, conMediaComunidad };
