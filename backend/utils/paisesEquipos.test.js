const { nombrePais } = require('./paisesEquipos');
const { asignarPaisesEquipos } = require('../services/importarCompeticion');

test('traduce países y federaciones sin asignar un país a competiciones internacionales', () => {
  expect(nombrePais('Spain')).toBe('España');
  expect(nombrePais('England')).toBe('Inglaterra');
  expect(nombrePais('Scotland')).toBe('Escocia');
  expect(nombrePais('World')).toBeNull();
  expect(nombrePais(null)).toBeNull();
});

test('asigna únicamente el país indicado por el proveedor a cada equipo', () => {
  const carga = { equipos: [{ id_equipo: 1 }, { id_equipo: 2 }, { id_equipo: 3 }] };
  asignarPaisesEquipos(carga, [{ team: { id: 1, country: 'Spain' } }, { team: { id: 2, country: 'World' } }]);
  expect(carga.equipos).toEqual([{ id_equipo: 1, pais: 'España' }, { id_equipo: 2 }, { id_equipo: 3 }]);
});
