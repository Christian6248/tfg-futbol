import { rangoPerfil } from './rangos';

describe('rangoPerfil', () => {
  it('requiere los tres mínimos de cada categoría', () => {
    expect(rangoPerfil(0, 0, 0).nombre).toBe('Banquillo');
    expect(rangoPerfil(8, 100, 8).nombre).toBe('Titular Indiscutible');
    expect(rangoPerfil(8, 100, 7).nombre).toBe('Suplente de Lujo');
    expect(rangoPerfil(30, 450, 30).nombre).toBe('Míster de Oro');
  });
});
