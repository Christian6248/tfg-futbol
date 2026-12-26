const { resumirEstadisticasPerfil, estadisticasPerfil } = require('./estadisticasPerfil');
const { mediasPorPartido } = require('./mediaPartidos');

test('resume notas personales, incluidos los ceros y los jugadores repetidos', () => {
  const equipo = { id_equipo: 4, nombre: 'Club', logo_url: 'logo' };
  const jugador = { id_jugador: 9, nombre: 'Jugador' };
  const votos = [0, 8, 10].map(nota => ({ nota, participacion: { id_equipo: 4, jugador, equipo } }));
  const resumen = resumirEstadisticasPerfil([
    { id_partido: 2, nota_partido: 0, nota_arbitro: 7, partido: { local: { nombre: 'A' }, visitante: { nombre: 'B' } } },
    { id_partido: 3, nota_partido: 8, nota_arbitro: null }
  ], votos);
  expect(resumen).toMatchObject({ partidos: 2, jugadores: 3, arbitros: 1, mediaPartidos: 4,
    mediaJugadores: 6, mediaArbitros: 7 });
  expect(resumen.topJugadores[0]).toMatchObject({ id: 9, nota: 6, votos: 3 });
  expect(resumen.topClubes[0]).toMatchObject({ id: 4, nota: 6 });
  expect(resumen.topPartidos.map(p => p.id)).toEqual([3, 2]);
});

test('distingue la ausencia de notas de un cero y conserva la media comunitaria', () => {
  expect(resumirEstadisticasPerfil([], []).mediaPartidos).toBeNull();
  const medias = mediasPorPartido([{ id_partido: 1, nota_partido: 0 }, { id_partido: 1, nota_partido: 9 },
    { id_partido: 2, nota_partido: null }]);
  expect(medias.get(1)).toBe(4.5);
  expect(medias.has(2)).toBe(false);
});

test('publica el sesgo solo cuando hay muestras de ambos grupos', async () => {
  const rpc = jest.fn().mockResolvedValue({ data: { partidos: 3, favoritos: 5, resto: 6, mediaFavorito: 8, mediaResto: 6 } });
  const resultado = await estadisticasPerfil({ rpc }, 'usuario');
  expect(rpc).toHaveBeenCalledWith('resumen_perfil_publico_v1', { p_usuario: 'usuario' });
  expect(resultado.sesgo).toMatchObject({ indice: 2, etiqueta: 'Ultra Forofo', votosFavorito: 5, votosResto: 6 });
  rpc.mockResolvedValue({ data: { favoritos: 5, resto: 0, mediaFavorito: 8, mediaResto: null } });
  expect((await estadisticasPerfil({ rpc }, 'usuario')).sesgo).toBeNull();
});
