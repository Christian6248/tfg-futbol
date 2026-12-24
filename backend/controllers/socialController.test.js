const { buscar } = require('./socialController');

function baseDeDatos(usuarios, seguidos, propio) {
  return { from(tabla) {
    let filas = tabla === 'usuario' ? [...usuarios] : tabla === 'seguimiento' ? seguidos.map(id => ({ id_seguido: id, id_seguidor: propio })) : [];
    const consulta = {
      select() { return this; }, order() { return this; },
      eq(campo, valor) { filas = filas.filter(f => f[campo] === valor); return this; },
      neq(campo, valor) { filas = filas.filter(f => f[campo] !== valor); return this; },
      ilike(campo, valor) { filas = filas.filter(f => f[campo].toLowerCase().includes(valor.slice(1, -1).toLowerCase())); return this; },
      in(campo, valores) { filas = filas.filter(f => valores.includes(f[campo])); return this; },
      range(inicio, fin) { return Promise.resolve({ data: filas.slice(inicio, fin + 1), error: null }); },
      limit(n) { return Promise.resolve({ data: filas.slice(0, n), error: null }); },
      maybeSingle() { return Promise.resolve({ data: filas[0] || null, error: null }); }
    };
    return consulta;
  } };
}

test('las sugerencias avanzan hasta encontrar cuentas que aún no se siguen', async () => {
  const usuarios = Array.from({ length: 60 }, (_, i) => ({ id_usuario: String(i), nickname: 'Persona ' + i, id_equipo_favorito: null }));
  const seguidos = usuarios.slice(1, 46).map(p => p.id_usuario);
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  await buscar({ query: {}, usuario: { id: '0' }, supabase: baseDeDatos(usuarios, seguidos, '0') }, res);
  const respuesta = res.json.mock.calls[0][0];
  expect(respuesta.total).toBe(45);
  expect(respuesta.datos).toHaveLength(12);
  expect(respuesta.datos.every(p => !p.siguiendo && !seguidos.includes(p.id_usuario))).toBe(true);
});

test('la búsqueda excluye la cuenta propia y conserva el estado de seguimiento', async () => {
  const usuarios = [{ id_usuario: 'a', nickname: 'Ana', id_equipo_favorito: null },
    { id_usuario: 'b', nickname: 'Ana Norte', id_equipo_favorito: null }];
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };
  await buscar({ query: { q: 'Ana' }, usuario: { id: 'a' }, supabase: baseDeDatos(usuarios, ['b'], 'a') }, res);
  expect(res.json.mock.calls[0][0].datos).toMatchObject([{ id_usuario: 'b', siguiendo: true }]);
});
