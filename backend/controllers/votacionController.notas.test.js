jest.mock('../config/supabaseClient', () => ({}));

const { enviarVotacion, votarPartido } = require('./votacionController');

function respuesta() {
  return { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
}

function clienteConVoto(anterior) {
  const consulta = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    maybeSingle: jest.fn().mockResolvedValue({ data: anterior, error: null }),
    upsert: jest.fn().mockReturnThis()
  };
  consulta.select.mockImplementation(function () {
    return consulta.upsert.mock.calls.length ? Promise.resolve({ data: [], error: null }) : this;
  });
  return { consulta, from: jest.fn().mockReturnValue(consulta) };
}

describe('Notas individuales', () => {
  test('rechaza una décima de jugador antes de acceder a la base de datos', async () => {
    const cliente = clienteConVoto(null);
    const res = respuesta();
    await enviarVotacion({ usuario: { id: 'u' }, supabase: cliente,
      body: { id_participacion: 1, nota: 7.5 } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(cliente.from).not.toHaveBeenCalled();
  });

  test('rechaza una décima nueva de partido o árbitro', async () => {
    const cliente = clienteConVoto({ nota_partido: 7.2, nota_arbitro: 8 });
    const res = respuesta();
    await votarPartido({ usuario: { id: 'u' }, supabase: cliente,
      body: { id_partido: 1, nota_partido: 7.5, nota_arbitro: 8 } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(cliente.consulta.upsert).not.toHaveBeenCalled();
  });

  test('conserva una nota antigua sin cambios al editar el otro campo', async () => {
    const cliente = clienteConVoto({ nota_partido: 7.2, nota_arbitro: 8 });
    const res = respuesta();
    await votarPartido({ usuario: { id: 'u' }, supabase: cliente,
      body: { id_partido: 1, nota_partido: 7.2, nota_arbitro: 9 } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(cliente.consulta.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ nota_partido: 7.2, nota_arbitro: 9 }), expect.anything());
  });
});
