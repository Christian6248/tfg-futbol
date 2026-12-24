const { seleccionarHistorial, claveAmbito, idNumerico } = require('./historialCompeticion');

function db() {
  return { from(tabla) {
    return { select() { return this; }, order() { return this; }, is() { return this; },
      then(resolve) {
        return Promise.resolve(tabla === 'competicion'
          ? { data: [{ id_competicion: 140, nombre: 'LaLiga' }, { id_competicion: 2, nombre: 'Champions League' }] }
          : tabla === 'competicion_temporada' ? { data: [] } : { count: 1 }).then(resolve);
      } };
  } };
}

const partidos = [
  { id_competicion: 140, temporada: 2022, jornada: 1, fecha: '2022-08-01' },
  { id_competicion: 140, temporada: 2023, jornada: 1, fecha: '2023-08-01' },
  { id_competicion: 2, temporada: 2023, jornada: 1, fecha: '2024-01-01' },
  { jornada: 1, fecha: '2021-08-01' }
];

it('separa jornadas repetidas por competición y temporada', async () => {
  const h = await seleccionarHistorial(db(), partidos);
  expect(h.ambitos.map(a => a.clave)).toEqual(['2:2023', '140:2023', '140:2022', 'legado']);
  expect(partidos.filter(h.incluye)).toEqual([partidos[2]]);
  const otro = await seleccionarHistorial(db(), partidos, { competicion: '140', temporada: '2022' });
  expect(partidos.filter(otro.incluye)).toEqual([partidos[0]]);
  const legado = await seleccionarHistorial(db(), partidos, { ambito: 'legado' });
  expect(partidos.filter(legado.incluye)).toEqual([partidos[3]]);
});

it('no mezcla datos cuando no hay un historial para el ámbito solicitado', async () => {
  const h = await seleccionarHistorial(db(), partidos, { competicion: '39', temporada: '2024' });
  expect(h.seleccionado).toBeNull();
  expect(partidos.filter(h.incluye)).toEqual([]);
  await expect(seleccionarHistorial(db(), partidos, { competicion: '140' })).rejects.toMatchObject({ estado: 400 });
});

it('valida identificadores y reconoce el historial sin asignar', () => {
  expect(claveAmbito(null, null)).toBe('legado');
  expect(idNumerico('23')).toBe(true);
  expect(idNumerico('23,otra')).toBe(false);
  expect(idNumerico('0')).toBe(false);
});
