jest.mock('../config/supabaseClient', () => ({}));
const { votarPartido } = require('./votacionController');

function respuesta() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
}
function cliente(participacion) {
  const consulta = { select: jest.fn(), eq: jest.fn(), maybeSingle: jest.fn() };
  consulta.select.mockReturnValue(consulta);
  consulta.eq.mockReturnValue(consulta);
  consulta.maybeSingle.mockResolvedValue({ data: participacion, error: null });
  const escritura = { upsert: jest.fn(), select: jest.fn() };
  escritura.upsert.mockReturnValue(escritura);
  escritura.select.mockResolvedValue({ data: [], error: null });
  return { from: jest.fn(tabla => tabla === 'participacion' ? consulta : escritura), escritura };
}
const voto = { id_partido: 7, id_usuario: 'usuario', nota_partido: 8, nota_arbitro: 7, id_participacion_mvp: 12 };
const usuario = { id: 'usuario' };

test('guarda un único MVP de uno de los equipos', async () => {
  const supabase = cliente({ id_equipo: 1, id_partido: 7, partido: { id_equipo_local: 1, id_equipo_visitante: 2 } });
  const res = respuesta();
  await votarPartido({ body: voto, usuario, supabase }, res);
  expect(res.status).toHaveBeenCalledWith(200);
  expect(supabase.escritura.upsert).toHaveBeenCalledWith(expect.objectContaining({ id_participacion_mvp: 12 }), expect.anything());
});

test('rechaza un MVP ajeno a los equipos', async () => {
  const supabase = cliente({ id_equipo: 3, id_partido: 7, partido: { id_equipo_local: 1, id_equipo_visitante: 2 } });
  const res = respuesta();
  await votarPartido({ body: voto, usuario, supabase }, res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(supabase.escritura.upsert).not.toHaveBeenCalled();
});

test('rechaza una participación inexistente en el partido', async () => {
  const res = respuesta();
  await votarPartido({ body: voto, usuario, supabase: cliente(null) }, res);
  expect(res.status).toHaveBeenCalledWith(400);
});

test('permite valorar solo al árbitro sin inventar una nota de partido', async () => {
  const supabase = cliente(null);
  const res = respuesta();
  await votarPartido({ body: { id_partido: 7, nota_partido: null, nota_arbitro: 8 }, usuario, supabase }, res);
  expect(res.status).toHaveBeenCalledWith(200);
  expect(supabase.escritura.upsert).toHaveBeenCalledWith(
    expect.objectContaining({ id_usuario: usuario.id, nota_partido: null, nota_arbitro: 8 }), expect.anything());
});
