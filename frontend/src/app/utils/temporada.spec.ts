import { formatearTemporada } from './temporada';

describe('formatearTemporada', () => {
  it('muestra el año inicial y las dos cifras del siguiente', () => {
    expect(formatearTemporada(2024)).toBe('2024/25');
    expect(formatearTemporada(1999)).toBe('1999/00');
    expect(formatearTemporada(null)).toBe('Sin temporada asignada');
  });
});
