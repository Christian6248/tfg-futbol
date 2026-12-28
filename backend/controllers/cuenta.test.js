jest.mock('../config/supabaseClient', () => ({}));
jest.mock('../config/supabaseAuthClient', () => ({ crearClienteAuth: jest.fn() }));
const { crearClienteAuth } = require('../config/supabaseAuthClient');
const { obtenerCuenta, actualizarCredenciales } = require('./authController');

const usuario = { id: 'cuenta', email: 'ana@example.test' };
const respuesta = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });
const peticion = body => ({ body, usuario, headers: {}, get: () => 'https://futvote.test' });
beforeEach(() => jest.resetAllMocks());

test('la cuenta consulta únicamente el perfil autenticado', async () => {
  const single = jest.fn().mockResolvedValue({ data: { nickname: 'Ana', id_equipo_favorito: 1 } });
  const eq = jest.fn().mockReturnValue({ single });
  const select = jest.fn().mockReturnValue({ eq });
  const req = { usuario, supabase: { from: jest.fn().mockReturnValue({ select }) } };
  const res = respuesta();
  await obtenerCuenta(req, res);
  expect(eq).toHaveBeenCalledWith('id_usuario', usuario.id);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ cuenta: expect.objectContaining({ email: usuario.email }) }));
});

test('rechaza el cambio si la contraseña actual es incorrecta', async () => {
  const updateUser = jest.fn();
  crearClienteAuth.mockReturnValue({ auth: {
    signInWithPassword: jest.fn().mockResolvedValue({ data: {}, error: { status: 400 } }), updateUser
  } });
  const res = respuesta();
  await actualizarCredenciales(peticion({ tipo: 'email', actual: 'incorrecta', nuevo: 'otra@example.test' }), res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(updateUser).not.toHaveBeenCalled();
});

test('indica la confirmación pendiente del correo y entrega la sesión renovada', async () => {
  const sesion = { access_token: 'nuevo', refresh_token: 'renovacion', expires_in: 3600 };
  const updateUser = jest.fn().mockResolvedValue({ data: { user: usuario }, error: null });
  const signOut = jest.fn().mockResolvedValue({});
  crearClienteAuth.mockReturnValueOnce({ auth: {
    signInWithPassword: jest.fn().mockResolvedValue({ data: { user: usuario, session: sesion } }),
    updateUser, getSession: jest.fn().mockResolvedValue({ data: { session: sesion } })
  } }).mockReturnValue({ auth: { admin: { signOut } } });
  const res = { ...respuesta(), cookie: jest.fn() };
  await actualizarCredenciales({ ...peticion({ tipo: 'email', actual: 'actual', nuevo: 'otra@example.test' }),
    headers: { authorization: 'Bearer anterior' } }, res);
  expect(updateUser).toHaveBeenCalledWith({ email: 'otra@example.test' });
  expect(signOut).toHaveBeenCalledWith('anterior', 'local');
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ emailPendiente: true, sesion: true }));
});
