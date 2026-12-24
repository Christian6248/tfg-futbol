jest.mock('../config/supabaseClient', () => ({ auth: { getUser: jest.fn() } }));
jest.mock('../config/supabaseAuthClient', () => ({ crearClienteAuth: jest.fn(() => ({ autenticado: true })) }));
const supabase = require('../config/supabaseClient');
const verificarToken = require('./authMiddleware');

const propio = '11111111-1111-4111-8111-111111111111';
const ajeno = '22222222-2222-4222-8222-222222222222';

beforeEach(() => {
  jest.clearAllMocks();
  supabase.auth.getUser.mockResolvedValue({ data: { user: { id: propio } }, error: null });
});

async function comprobar(peticion) {
  const req = { headers: { authorization: 'Bearer prueba' }, body: {}, params: {}, query: {}, ...peticion };
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  const next = jest.fn();
  await verificarToken(req, res, next);
  return { req, res, next };
}

test.each([
  { body: { id_usuario: propio }, params: { id_usuario: ajeno } },
  { body: { id_usuario: propio }, query: { id_usuario: ajeno } },
  { params: { id_usuario: propio }, query: { id_usuario: [ajeno] } },
  { body: { id_usuario: null } }
])('rechaza identificadores contradictorios %j', async peticion => {
  const { res, next } = await comprobar(peticion);
  expect(res.status).toHaveBeenCalledWith(403);
  expect(next).not.toHaveBeenCalled();
});

test('usa la identidad verificada aunque el cuerpo no incluya un ID', async () => {
  const { req, next } = await comprobar({});
  expect(req.usuario.id).toBe(propio);
  expect(req.supabase.autenticado).toBe(true);
  expect(next).toHaveBeenCalledTimes(1);
});

test('rechaza un token inválido', async () => {
  supabase.auth.getUser.mockResolvedValue({ data: null, error: new Error('inválido') });
  const { res, next } = await comprobar({});
  expect(res.status).toHaveBeenCalledWith(401);
  expect(next).not.toHaveBeenCalled();
});
