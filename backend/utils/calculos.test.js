const { calcularSesgo } = require('./calculos');

describe('Pruebas del Algoritmo Antifraude (Filtro de Subjetividad)', () => {
  
  test('Debería clasificar como Ultra Forofo si la desviación es muy alta', () => {
    const resultado = calcularSesgo(9.5, 6.0);
    expect(resultado.etiqueta).toBe('Ultra Forofo');
    expect(resultado.indice).toBe(3.5);
  });

  test('Debería clasificar como Analista Neutral si la diferencia es inferior a 1 punto', () => {
    const resultado = calcularSesgo(7.2, 7.0);
    expect(resultado.etiqueta).toBe('Analista Neutral');
    expect(resultado.indice).toBe(0.2);
  });

  test('Debería clasificar como Crítico Exigente si puntúa peor a su propio club', () => {
    const resultado = calcularSesgo(5.0, 7.0);
    expect(resultado.etiqueta).toBe('Crítico Exigente');
    expect(resultado.indice).toBe(-2.0);
  });

});