const { validarRegistro } = require('./validaciones');

describe('Pruebas de Validación de Registro de Usuarios', () => {

  test('Debería rechazar un email sin el símbolo arroba', () => {
    const datos = { email: 'christian.gmail.com', password: '123456', nickname: 'Chris' };
    const resultado = validarRegistro(datos);
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('El formato del email no es válido.');
  });

  test('Debería rechazar una contraseña demasiado corta', () => {
    const datos = { email: 'chris@example.com', password: '123', nickname: 'Chris' };
    const resultado = validarRegistro(datos);
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('La contraseña debe tener al menos 12 caracteres.');
  });

  test('Debería aceptar los datos si cumplen todas las reglas', () => {
    const datos = { email: 'chris@example.com', password: 'passwordSeguro', nickname: 'Chris99' };
    const resultado = validarRegistro(datos);
    expect(resultado.valido).toBe(true);
  });

});
