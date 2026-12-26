import { colorNota, fondoNota, textoNota, superficieNota, ESCALA_NOTAS } from './color-nota';

describe('Escala de notas', () => {
  it('usa el color de la nota en una superficie uniforme', () => {
    expect(superficieNota(9)).toContain('rgb(' + colorNota(9) + ') 32%');
  });
  it('genera 101 colores distintos entre 0 y 10', () => {
    expect(ESCALA_NOTAS.length).toBe(101);
    expect(new Set(ESCALA_NOTAS.map(rgb => rgb.join(','))).size).toBe(101);
    expect(new Set(ESCALA_NOTAS.map((_, i) => fondoNota(i / 10))).size).toBe(101);
  });
  it('distingue enteros y décimas y limita los extremos', () => {
    expect(colorNota(7)).not.toBe(colorNota(8));
    expect(colorNota(8.3)).not.toBe(colorNota(8.2));
    expect(colorNota(8.3)).not.toBe(colorNota(8.4));
    expect(colorNota(-1)).toBe(colorNota(0));
    expect(colorNota(11)).toBe(colorNota(10));
  });
  it('distingue la ausencia de nota del cero y adapta el texto al contraste', () => {
    expect(fondoNota(null)).not.toBe(fondoNota(0));
    for (let i = 0; i <= 100; i++) expect(textoNota(i / 10)).toBe('#10243a');
  });
  it('mantiene una tinta uniforme y un contraste mínimo de 5:1 en todas las décimas', () => {
    const luminancia = (rgb: number[]) => rgb.map(c => {
      const v = c / 255;
      return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
    }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    for (let i = 0; i <= 100; i++) {
      const rgb = fondoNota(i / 10).match(/\d+/g)!.map(Number);
      const fondo = luminancia(rgb), frente = luminancia([16, 36, 58]);
      expect((Math.max(fondo, frente) + .05) / (Math.min(fondo, frente) + .05)).toBeGreaterThanOrEqual(5);
    }
  });
  it('reserva el morado para el 10 y conserva el azul verdoso del 7', () => {
    const hue = ([r, g, b]: number[]) => {
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      if (!d) return 0;
      return 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    };
    expect(hue(ESCALA_NOTAS[72])).toBeGreaterThan(170);
    expect(hue(ESCALA_NOTAS[72])).toBeLessThan(210);
    expect(hue(ESCALA_NOTAS[99])).toBeLessThan(255);
    expect(hue(ESCALA_NOTAS[100])).toBeGreaterThan(265);
    expect(hue(ESCALA_NOTAS[30])).toBeGreaterThan(20);
    expect(hue(ESCALA_NOTAS[30])).toBeLessThan(40);
    expect(hue(ESCALA_NOTAS[40])).toBeGreaterThan(40);
    expect(hue(ESCALA_NOTAS[40])).toBeLessThan(60);
    expect(hue(ESCALA_NOTAS[60])).toBeGreaterThan(105);
    expect(hue(ESCALA_NOTAS[60])).toBeLessThan(150);
  });
});
