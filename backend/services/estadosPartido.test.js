const { conEstadosPartido } = require('./estadosPartido');

test('carga estados en una sola consulta y conserva el estado cero', async () => {
  const consultar = jest.fn().mockResolvedValue({ data: [{ id_partido: 5, estado: 0 }, { id_partido: 8, estado: 1 }] });
  const cliente = { from: jest.fn().mockReturnValue({ select: () => ({ in: consultar }) }) };
  const resultado = await conEstadosPartido(cliente, [{ id_partido: 5 }, { id_partido: 5 }, { id_partido: 8 }]);
  expect(consultar).toHaveBeenCalledWith('id_partido', [5, 8]);
  expect(resultado.map(e => e.estado)).toEqual([0, 0, 1]);
});

test('mantiene la actividad si el estado no está disponible', async () => {
  const entradas = [{ id_partido: 1 }];
  const aviso = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const cliente = { from: () => { throw new Error('sin conexión'); } };
  expect(await conEstadosPartido(cliente, entradas)).toEqual(entradas);
  aviso.mockRestore();
});
