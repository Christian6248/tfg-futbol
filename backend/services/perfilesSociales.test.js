const { escaparBusqueda, decorarPerfiles } = require('./perfilesSociales');

test('escapa los caracteres especiales de la búsqueda', () => {
  expect(escaparBusqueda('Ana_50%\\club')).toBe('Ana\\_50\\%\\\\club');
});

test('añade el club y el estado de seguimiento sin exponer otros datos', async () => {
  const consultar = jest.fn().mockResolvedValue({ data: [{ id_equipo: 7, nombre: 'Club', logo_url: null }], error: null });
  const db = { from: jest.fn(() => ({ select: () => ({ in: consultar }) })) };
  const perfiles = [{ id_usuario: 'a', nickname: 'Ana', id_equipo_favorito: 7 },
    { id_usuario: 'b', nickname: 'Beto', id_equipo_favorito: null }];
  const resultado = await decorarPerfiles(db, perfiles, new Set(['a']), 7);
  expect(consultar).toHaveBeenCalledWith('id_equipo', [7]);
  expect(resultado[0]).toMatchObject({ siguiendo: true, mismo_club: true, club: { nombre: 'Club' } });
  expect(resultado[1]).toMatchObject({ siguiendo: false, mismo_club: false, club: null });
});
