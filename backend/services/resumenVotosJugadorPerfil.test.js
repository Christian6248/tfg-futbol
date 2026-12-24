const { resumirVotosJugadorPerfil } = require('./resumenVotosJugadorPerfil');

test('resume notas personales y mantiene el mínimo de cinco para el top de jugadores', () => {
  const participacion = { id_jugador: 1, id_equipo: 10, jugador: { nombre: 'Uno' } };
  const votos = Array.from({ length: 5 }, () => ({ nota: 8, participacion }));
  votos.push({ nota: 0, participacion: { id_jugador: 2, id_equipo: 20, jugador: { nombre: 'Dos' } } });
  const resumen = resumirVotosJugadorPerfil(votos, 10);
  expect(resumen.jugadores).toEqual([{ nombre: 'Uno', id_equipo: 10, nota_media: 8 }]);
  expect(resumen.equipos[1]).toEqual({ id_equipo: 20, nota_media: 0 });
  expect(resumen.mediaFavorito).toBe(8);
  expect(resumen.mediaResto).toBe(0);
});

test('ignora votos sin participación o sin nota', () => {
  expect(resumirVotosJugadorPerfil([{ nota: null }, { nota: 7 }], null).equipos).toEqual([]);
});
