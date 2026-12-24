import { claveRonda, etiquetaRonda, opcionesRondas, ultimaRonda } from './rondas';

describe('Rondas de competición', () => {
  it('separa las fases que comparten número', () => {
    const partidos = [
      { ronda: 'Group Stage - 1', jornada: 1, fecha: '2024-09-01', estado: 2 },
      { ronda: 'Quarter-finals', jornada: 1, fecha: '2025-04-01', estado: 2 }
    ];
    expect(opcionesRondas(partidos).map(o => o.valor)).toEqual(['r:Group Stage - 1', 'r:Quarter-finals']);
    expect(ultimaRonda(partidos)).toBe('r:Quarter-finals');
    expect(claveRonda({ jornada: 38 })).toBe('j:38');
    expect(etiquetaRonda({ ronda: 'Regular Season - 38' })).toBe('Jornada 38');
  });
});
