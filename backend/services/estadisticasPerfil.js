const { calcularSesgo } = require('../utils/calculos');

const media = valores => valores.length ? Number((valores.reduce((a, b) => a + b, 0) / valores.length).toFixed(1)) : null;

// Los promedios se calculan sobre votos individuales, incluidos los ceros.
function resumirEstadisticasPerfil(partidos, jugadores) {
  const notasPartido = partidos.filter(p => p.nota_partido != null);
  const notasArbitro = partidos.filter(p => p.nota_arbitro != null);
  const notasJugador = jugadores.filter(j => j.nota != null);
  const agrupar = (filas, obtener) => {
    const grupos = new Map();
    for (const fila of filas) {
      const entidad = obtener(fila);
      if (!entidad || entidad.id == null) continue;
      const actual = grupos.get(entidad.id) || { ...entidad, suma: 0, votos: 0 };
      actual.suma += Number(fila.nota); actual.votos++;
      grupos.set(entidad.id, actual);
    }
    return [...grupos.values()].map(({ suma, votos, ...e }) => ({ ...e, votos, nota: Number((suma / votos).toFixed(1)) }))
      .sort((a, b) => b.nota - a.nota || b.votos - a.votos || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  };
  const topJugadores = agrupar(notasJugador, j => j.participacion?.jugador && ({
    id: j.participacion.jugador.id_jugador, nombre: j.participacion.jugador.nombre,
    id_equipo: j.participacion.id_equipo, logo_url: j.participacion.equipo?.logo_url || null
  })).slice(0, 3);
  const topClubes = agrupar(notasJugador, j => j.participacion?.equipo && ({
    id: j.participacion.equipo.id_equipo, nombre: j.participacion.equipo.nombre, logo_url: j.participacion.equipo.logo_url
  })).slice(0, 3);
  const topPartidos = [...notasPartido].sort((a, b) => b.nota_partido - a.nota_partido || a.id_partido - b.id_partido)
    .slice(0, 3).map(p => ({ id: p.id_partido, nombre: [p.partido?.local?.nombre, p.partido?.visitante?.nombre].filter(Boolean).join(' – ') || 'Partido',
      nota: Number(p.nota_partido), logo_url: p.partido?.local?.logo_url || null }));
  return {
    partidos: notasPartido.length, jugadores: notasJugador.length, arbitros: notasArbitro.length,
    mediaPartidos: media(notasPartido.map(p => Number(p.nota_partido))),
    mediaJugadores: media(notasJugador.map(j => Number(j.nota))),
    mediaArbitros: media(notasArbitro.map(p => Number(p.nota_arbitro))),
    topPartidos, topJugadores, topClubes
  };
}

async function estadisticasPerfil(db, id) {
  const [resumen, partidos] = await Promise.all([
    db.rpc('resumen_perfil_publico_v1', { p_usuario: id }),
    db.rpc('top_partidos_perfil_v2', { p_usuario: id })
  ]);
  const { data, error } = resumen;
  if (error) throw error;
  if (partidos.error) throw partidos.error;
  if (!data) throw new Error('Perfil no disponible.');
  const { favoritos, resto, mediaFavorito, mediaResto, ...estadisticas } = data;
  // Sin muestras de ambos grupos el índice puede resultar engañoso.
  const sesgo = favoritos >= 5 && resto >= 5 && mediaFavorito != null && mediaResto != null
    ? { ...calcularSesgo(Number(mediaFavorito), Number(mediaResto)), votosFavorito: favoritos, votosResto: resto }
    : null;
  return { ...estadisticas, topPartidos: partidos.data || [], sesgo };
}

module.exports = { estadisticasPerfil, resumirEstadisticasPerfil };
