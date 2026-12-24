const { seleccionarPendientes } = require('../scripts/descargar-historico.cjs');

function carga(competicion, temporada, ids, cobertura = true) {
  return { liga: { id: competicion }, datosTemporada: { year: temporada,
    coverage: { fixtures: { lineups: cobertura } } }, partidos: ids.map(id => ({
    id_partido: id, id_competicion: competicion, temporada, estado: 2, goles_local: 1, goles_visitante: 0
  })) };
}

test('completa dos muestras por competición y temporada sin repetir partidos', () => {
  const cargas = [carga(10, 2022, [1, 2, 3]), carga(10, 2023, [4, 5, 6]),
    carga(20, 2022, [7, 8], false)];
  const detalles = [{ fixture: { id: 1 }, league: { id: 10, season: 2022 } }];
  expect(seleccionarPendientes(cargas, detalles).map(p => p.id)).toEqual([2, 4, 5]);
  expect(seleccionarPendientes(cargas, detalles, Infinity).map(p => p.id)).toEqual([2, 4, 3, 5, 6]);
});

test('prioriza encuentros finalizados con goles', () => {
  const c = carga(10, 2022, [1, 2, 3]);
  c.partidos[0].goles_local = 0;
  c.partidos[1].estado = 0;
  expect(seleccionarPendientes([c], [], 1).map(p => p.id)).toEqual([3]);
});
