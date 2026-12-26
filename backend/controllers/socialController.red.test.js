const { resumenRed } = require('./socialController');

test('el resumen cuenta únicamente las relaciones del usuario autenticado', async () => {
  const filtros = [];
  const supabase = { from: jest.fn(() => ({ select: () => ({ eq: (campo, id) => {
    filtros.push([campo, id]);
    return Promise.resolve({ count: campo === 'id_seguido' ? 1200 : 3400, error: null });
  } }) })) };
  const res = { json: jest.fn() };
  await resumenRed({ supabase, usuario: { id: 'usuario-propio' } }, res);
  expect(filtros).toEqual([['id_seguido', 'usuario-propio'], ['id_seguidor', 'usuario-propio']]);
  expect(res.json).toHaveBeenCalledWith({ exito: true, datos: { seguidores: 1200, siguiendo: 3400 } });
});
