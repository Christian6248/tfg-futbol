jest.mock('../config/supabaseClient', () => ({ auth: { getUser: jest.fn() } }));
jest.mock('../config/supabaseAuthClient', () => ({ crearClienteAuth: jest.fn() }));
const supabase = require('../config/supabaseClient');
const { crearClienteAuth } = require('../config/supabaseAuthClient');
const { loginUsuario, restaurarSesion, cerrarSesion } = require('./authController');
const { ACCESO, RENOVACION, protegerOrigen } = require('../config/sesiones');
const express = require('express');

const usuario = { id: '11111111-1111-4111-8111-111111111111', email: 'ana@example.test' };
const sesion = { access_token: 'acceso', refresh_token: 'renovacion', expires_in: 60 };
const perfil = { nickname: 'Ana', id_equipo_favorito: 1 };
let servidor, base, cliente;

beforeEach(async () => {
  cliente = {
    auth: {
      signInWithPassword: jest.fn().mockResolvedValue({ data: { user: usuario, session: sesion } }),
      refreshSession: jest.fn().mockResolvedValue({ data: { user: usuario, session: { ...sesion, access_token: 'nuevo', refresh_token: 'rotado' } } }),
      admin: { signOut: jest.fn().mockResolvedValue({ error: null }) }
    },
    from: jest.fn(() => ({ select() { return this; }, eq() { return this; }, single: async () => ({ data: perfil }) }))
  };
  crearClienteAuth.mockReturnValue(cliente);
  supabase.auth.getUser.mockResolvedValue({ data: { user: usuario } });
  const app = express();
  app.use(express.json());
  app.use(protegerOrigen);
  app.post('/login', loginUsuario);
  app.post('/sesion', restaurarSesion);
  app.post('/logout', cerrarSesion);
  await new Promise(resolve => { servidor = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${servidor.address().port}`;
});
afterEach(async () => { await new Promise(resolve => servidor.close(resolve)); });

function enviar(ruta, datos = {}, cookies = '', origin = 'http://localhost:4200') {
  return fetch(base + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json',
    ...(origin ? { Origin: origin } : {}), ...(cookies ? { Cookie: cookies } : {}) }, body: JSON.stringify(datos) });
}

test('el navegador recibe cookies HttpOnly y nunca los tokens en JSON', async () => {
  const respuesta = await enviar('/login', { email: usuario.email, password: 'prueba' });
  expect(respuesta.status).toBe(200);
  const cookies = respuesta.headers.getSetCookie();
  expect(cookies).toHaveLength(2);
  expect(cookies.join(';')).toContain('HttpOnly');
  expect(cookies.join(';')).toContain('SameSite=Lax');
  const cuerpo = await respuesta.json();
  expect(cuerpo.sesion).toBe(true);
  expect(cuerpo.token).toBeUndefined();
  expect(JSON.stringify(cuerpo)).not.toContain('renovacion');
});

test('renueva y rota cookies, bloquea otro origen y revoca al cerrar', async () => {
  const respuesta = await enviar('/sesion', {}, `${RENOVACION}=anterior`);
  expect(respuesta.status).toBe(200);
  expect(respuesta.headers.getSetCookie().join(';')).toContain('rotado');
  expect(cliente.auth.refreshSession).toHaveBeenCalledWith({ refresh_token: 'anterior' });
  const bloqueo = await enviar('/logout', {}, `${ACCESO}=nuevo`, 'https://otro.example');
  expect(bloqueo.status).toBe(403);
  const cierre = await enviar('/logout', {}, `${ACCESO}=nuevo; ${RENOVACION}=rotado`);
  expect(cierre.status).toBe(200);
  expect(cliente.auth.admin.signOut).toHaveBeenCalledWith('nuevo', 'local');
  expect(cierre.headers.getSetCookie().join(';')).toContain('1970');
});

test('las integraciones sin navegador conservan el acceso Bearer', async () => {
  const respuesta = await enviar('/login', { email: usuario.email, password: 'prueba' }, '', '');
  expect((await respuesta.json()).token).toBe('acceso');
  expect(respuesta.headers.getSetCookie()).toHaveLength(0);
});
