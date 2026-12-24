// Resume únicamente los votos de la cuenta solicitada por el servidor.
function resumirVotosJugadorPerfil(votos, favorito) {
  const jugadores = new Map(), equipos = new Map();
  let sumaFavorito = 0, cantidadFavorito = 0, sumaResto = 0, cantidadResto = 0;
  const acumular = (mapa, id, datos, nota) => {
    if (id == null) return;
    const grupo = mapa.get(id) || { ...datos, suma: 0, total: 0 };
    grupo.suma += nota;
    grupo.total++;
    mapa.set(id, grupo);
  };
  for (const voto of votos) {
    if (voto.nota == null || !voto.participacion) continue;
    const nota = Number(voto.nota), p = voto.participacion;
    if (!Number.isFinite(nota)) continue;
    acumular(jugadores, p.id_jugador, { nombre: p.jugador?.nombre, id_equipo: p.id_equipo }, nota);
    acumular(equipos, p.id_equipo, { id_equipo: p.id_equipo }, nota);
    if (favorito != null && p.id_equipo === favorito) { sumaFavorito += nota; cantidadFavorito++; }
    else { sumaResto += nota; cantidadResto++; }
  }
  const ordenar = (mapa, minimo) => [...mapa.values()].filter(g => g.total >= minimo)
    .map(({ suma, total, ...datos }) => ({ ...datos, nota_media: Number((suma / total).toFixed(1)) }))
    .sort((a, b) => b.nota_media - a.nota_media).slice(0, 3);
  return {
    jugadores: ordenar(jugadores, 5), equipos: ordenar(equipos, 1),
    mediaFavorito: cantidadFavorito ? Number((sumaFavorito / cantidadFavorito).toFixed(1)) : 0,
    mediaResto: cantidadResto ? Number((sumaResto / cantidadResto).toFixed(1)) : 0
  };
}

module.exports = { resumirVotosJugadorPerfil };
