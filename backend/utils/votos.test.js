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

  test('Debería aceptar y redondear correctamente una nota válida', () => {
    const resultado = validarPuntuacion(7.56);
    expect(resultado.valido).toBe(true);
    expect(resultado.nota).toBe(7.6);
  });

});