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
    const datos = { email: 'chris@example.com', password: 'Bruma violeta sobre naranjos', nickname: 'Chris99' };
    const resultado = validarRegistro(datos);
    expect(resultado.valido).toBe(true);
  });

  test.each(['password123456', 'futbol123456', '123456789012', 'AnaAnaAnaAna'])(
    'rechaza una contraseña larga pero previsible', password => {
      expect(validarRegistro({ email: 'ana@example.test', nickname: 'Ana', password }).valido).toBe(false);
    }
  );

  test('rechaza correos incompletos y contraseñas excesivamente largas', () => {
    expect(validarRegistro({ email: 'ana@', nickname: 'Ana', password: 'Bruma violeta sobre naranjos' }).valido).toBe(false);
    expect(validarRegistro({ email: 'ana@example.test', nickname: 'Ana', password: 'x'.repeat(129) }).valido).toBe(false);
  });

});
