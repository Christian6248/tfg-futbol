const { validarPuntuacion } = require('./votos');

describe('Pruebas de Validación de Votos (Sistema de Calificación)', () => {

  test('Debería rechazar una puntuación superior a 10', () => {
    const resultado = validarPuntuacion(11.5);
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('La puntuación debe estar comprendida entre 0 y 10.');
  });

  test('Debería rechazar una puntuación negativa', () => {
    const resultado = validarPuntuacion(-1);
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('La puntuación debe estar comprendida entre 0 y 10.');
  });

  test('Debería rechazar valores que no sean numéricos', () => {
    const resultado = validarPuntuacion('excelente');
    expect(resultado.valido).toBe(false);
    expect(resultado.mensaje).toBe('La calificación debe ser un número válido.');
  });

  test.each([0, 7, 10, '8'])('acepta la nota entera %s', nota => {
    expect(validarPuntuacion(nota)).toEqual({ valido: true, nota: Number(nota) });
  });

  test.each([7.5, '8.1', '', '  ', false, [], Infinity, NaN])('rechaza la nota %s', nota => {
    expect(validarPuntuacion(nota).valido).toBe(false);
  });

});
