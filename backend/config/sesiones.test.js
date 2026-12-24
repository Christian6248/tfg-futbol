const { ACCESO, RENOVACION, leerCookies, guardarSesion, borrarSesion, protegerOrigen } = require('./sesiones');

function respuesta() {
  return { cookie: jest.fn(), clearCookie: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
}
function peticion(method, origin, cookie) {
  return { method, headers: { cookie }, get: () => origin };
}

test('guarda ambas credenciales en cookies protegidas y las elimina con la misma ruta', () => {
  const res = respuesta();
  guardarSesion(res, { access_token: 'acceso', refresh_token: 'renovacion', expires_in: 60 });
  expect(res.cookie).toHaveBeenCalledWith(ACCESO, 'acceso', expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60000 }));
  expect(res.cookie).toHaveBeenCalledWith(RENOVACION, 'renovacion', expect.objectContaining({ httpOnly: true, path: '/' }));
  borrarSesion(res);
  expect(res.clearCookie).toHaveBeenCalledWith(ACCESO, expect.objectContaining({ path: '/' }));
  expect(res.clearCookie).toHaveBeenCalledWith(RENOVACION, expect.objectContaining({ path: '/' }));
});

test('bloquea escrituras desde otros orígenes y cookies sin origen', () => {
  const res = respuesta(), next = jest.fn();
  protegerOrigen(peticion('POST', 'https://otro.example', `${ACCESO}=abc`), res, next);
  protegerOrigen(peticion('POST', undefined, `${RENOVACION}=abc`), res, next);
  expect(res.status).toHaveBeenCalledTimes(2);
  expect(res.status).toHaveBeenCalledWith(403);
  expect(next).not.toHaveBeenCalled();
});

test('permite el origen local y las integraciones sin cookies', () => {
  const res = respuesta(), next = jest.fn();
  protegerOrigen(peticion('POST', 'http://localhost:4200', `${ACCESO}=abc`), res, next);
  protegerOrigen(peticion('POST', undefined, ''), res, next);
  expect(next).toHaveBeenCalledTimes(2);
  expect(leerCookies(peticion('GET', undefined, 'x=uno%20dos; roto=%ZZ')).x).toBe('uno dos');
});
