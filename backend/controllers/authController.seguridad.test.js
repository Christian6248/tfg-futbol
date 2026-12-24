jest.mock('../config/supabaseClient', () => ({ rpc: jest.fn(), from: jest.fn() }));
jest.mock('../config/supabaseAuthClient', () => ({ crearClienteAuth: jest.fn() }));

const supabase = require('../config/supabaseClient');
const { crearClienteAuth } = require('../config/supabaseAuthClient');
const { registrarUsuario, loginUsuario } = require('./authController');

const respuesta = () => {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  return res;
};

beforeEach(() => jest.resetAllMocks());

test('no crea cuentas antes de aplicar la migración de seguridad', async () => {
  supabase.rpc.mockResolvedValue({ data: null, error: { message: 'Función ausente' } });
  const res = respuesta();
  await registrarUsuario({ body: { email: 'a@example.test', password: 'abcdef123456', nickname: 'Ana' } }, res);
  expect(res.status).toHaveBeenCalledWith(503);
  expect(crearClienteAuth).not.toHaveBeenCalled();
});

test('registra el perfil mediante Auth y admite la confirmación de correo', async () => {
  supabase.rpc.mockResolvedValue({ data: 1, error: null });
  const signUp = jest.fn().mockResolvedValue({ data: { user: { id: 'usuario' }, session: null }, error: null });
  crearClienteAuth.mockReturnValue({ auth: { signUp } });
  const res = respuesta();
  await registrarUsuario({ body: { email: ' A@example.test ', password: 'abcdef123456', nickname: ' Ana ' } }, res);
  expect(signUp).toHaveBeenCalledWith({ email: 'a@example.test', password: 'abcdef123456',
    options: { data: { nickname: 'Ana', id_equipo_favorito: null } } });
  expect(res.status).toHaveBeenCalledWith(201);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ token: null }));
  expect(supabase.from).not.toHaveBeenCalled();
});

test('lee el perfil de login con el token de esa sesión', async () => {
  const signInWithPassword = jest.fn().mockResolvedValue({
    data: { user: { id: 'usuario', email: 'a@example.test' }, session: { access_token: 'token' } }, error: null
  });
  const single = jest.fn().mockResolvedValue({ data: { nickname: 'Ana', id_equipo_favorito: 1 }, error: null });
  const eq = jest.fn().mockReturnValue({ single });
  const select = jest.fn().mockReturnValue({ eq });
  crearClienteAuth.mockReturnValueOnce({ auth: { signInWithPassword } })
    .mockReturnValueOnce({ from: jest.fn().mockReturnValue({ select }) });
  const res = respuesta();
  await loginUsuario({ body: { email: 'a@example.test', password: 'abcdef' }, get: () => undefined }, res);
  expect(crearClienteAuth).toHaveBeenLastCalledWith('token');
  expect(res.status).toHaveBeenCalledWith(200);
});
