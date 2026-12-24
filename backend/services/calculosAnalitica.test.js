const { resumenNotas, resultadoPartido, clasificacionPorJornada, compararVotos } = require('./calculosAnalitica');

describe('resumen de notas', () => {
  test('conserva el cero y descarta las notas ausentes o inválidas', () => {
    const r = resumenNotas([0, 5, 10, null, undefined, -1, 11, 'x']);
    expect(r.cantidad).toBe(3);
    expect(r.media).toBe(5);
    expect(r.minima).toBe(0);
    expect(r.maxima).toBe(10);
    expect(r.desviacion).toBeCloseTo(4.08, 2);
    expect(r.distribucion[0]).toBe(1);
    expect(r.distribucion[10]).toBe(1);
  });
  test('sin votos no inventa una media', () => {
    expect(resumenNotas([null]).media).toBeNull();
    expect(resumenNotas([]).distribucion).toEqual(Array(11).fill(0));
  });
});

describe('resultados y clasificación', () => {
  const partidos = [
    { id_partido: 1, id_equipo_local: 1, id_equipo_visitante: 2, jornada: 1, fecha: '2022-08-01', goles_local: 2, goles_visitante: 0 },
    { id_partido: 2, id_equipo_local: 2, id_equipo_visitante: 1, jornada: 2, fecha: '2022-09-01', goles_local: 1, goles_visitante: 1 }
  ];
  test('invierte los goles cuando el equipo es visitante', () => {
    expect(resultadoPartido(partidos[0], 2)).toMatchObject({ local: false, favor: 0, contra: 2, resultado: 'D', puntos: 0 });
    expect(resultadoPartido({ ...partidos[0], goles_local: null }, 1)).toBeNull();
  });
  test('calcula posiciones tras cada jornada', () => {
    expect(clasificacionPorJornada(partidos, 1, { 1: 'A', 2: 'B' })).toEqual([
      { jornada: 1, totalEquipos: 2, posicion: 1, puntos: 3 },
      { jornada: 2, totalEquipos: 2, posicion: 1, puntos: 4 }
    ]);
  });
  test('rechaza calendarios incompletos o repetidos', () => {
    expect(clasificacionPorJornada(partidos.slice(0, 1), 1, {})).toBeNull();
    expect(clasificacionPorJornada([partidos[0], partidos[0]], 1, {})).toBeNull();
  });
});

describe('comparación personal', () => {
  test('compara solo elementos compartidos y pondera cada elemento por igual', () => {
    const r = compararVotos([{ clave: 1, nota: 8 }, { clave: 2, nota: 4 }, { clave: 3, nota: 10 }],
      [{ clave: 1, nota: 4 }, { clave: 1, nota: 6 }, { clave: 2, nota: 7 }]);
    expect(r).toEqual({ cantidad: 2, tuMedia: 6, comunidad: 6, diferencia: 0 });
  });
  test('sin coincidencias devuelve ausencia de muestra', () => {
    expect(compararVotos([{ clave: 1, nota: 8 }], []).cantidad).toBe(0);
  });
});
