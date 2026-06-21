import { AcortarNombrePipe } from './acortar-nombre.pipe';

describe('AcortarNombrePipe (Formateador de Nombres de Futbolistas)', () => {
  const pipe = new AcortarNombrePipe();

  it('Debería dejar intacto un nombre que no sea compuesto', () => {
    expect(pipe.transform('Gavi')).toBe('Gavi');
  });

  it('Debería abreviar el primer nombre y mantener el apellido completo', () => {
    expect(pipe.transform('Lionel Messi')).toBe('L. Messi');
    expect(pipe.transform('Lamine Yamal')).toBe('L. Yamal');
  });

  it('Debería manejar correctamente strings vacíos o nulos', () => {
    expect(pipe.transform('')).toBe('');
  });
});