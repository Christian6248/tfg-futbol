import { colorNota, fondoNota, textoNota, degradadoNota, textoSobreNota, ESCALA_NOTAS } from './color-nota';

describe('Escala de notas', () => {
  it('adapta el texto de la tarjeta al aclarado del fondo', () => {
    expect(textoSobreNota(0)).toBe('#ffffff');
    expect(textoSobreNota(0, .9)).toBe('#10243a');
  });
  it('inicia el degradado con el color exacto del círculo', () => {
    expect(degradadoNota(9)).toContain('rgb(' + colorNota(9) + ') 0%');
  });
  it('genera 101 colores distintos entre 0 y 10', () => {
    expect(ESCALA_NOTAS.length).toBe(101);
    expect(new Set(ESCALA_NOTAS.map(rgb => rgb.join(','))).size).toBe(101);
  });
  it('distingue enteros y décimas y limita los extremos', () => {
    expect(colorNota(7)).not.toBe(colorNota(8));
    expect(colorNota(8.3)).not.toBe(colorNota(8.2));
    expect(colorNota(8.3)).not.toBe(colorNota(8.4));
    expect(colorNota(-1)).toBe(colorNota(0));
    expect(colorNota(11)).toBe(colorNota(10));
  });
  it('distingue la ausencia de nota del cero y usa siempre texto blanco', () => {
    expect(fondoNota(null)).not.toBe(fondoNota(0));
    for (let i = 0; i <= 100; i++) expect(textoNota(i / 10)).toBe('#ffffff');
  });
});
