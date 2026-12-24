const { validarCredencialesLogin } = require('./seguridad');

describe('Pruebas de Validación de Inicio de Sesión (Login)', () => {

  test('Debería rechazar la petición si el email viene vacío', () => {
    const resultado = validarCredencialesLogin('', 'password123');
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('El correo electrónico es obligatorio.');
  });

  test('Debería rechazar la petición si la contraseña viene vacía', () => {
    const resultado = validarCredencialesLogin('chris@example.com', '');
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('La contraseña es obligatoria.');
  });

  test('Debería limpiar los espacios en blanco y convertir el email a minúsculas si es válido', () => {
    const resultado = validarCredencialesLogin('  CHRIS@example.com  ', 'MiPasswordSeguro');
    expect(resultado.valido).toBe(true);
    expect(resultado.datos.email).toBe('chris@example.com');
  });

});
