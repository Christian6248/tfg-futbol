const { obtenerCatalogo, resolverAmbito, aplicarAmbito, claveRonda, etiquetaRonda } = require('./competiciones');
const { prepararCarga, guardarCarga } = require('./importarCompeticion');
const { prepararDetalles } = require('./importarDetalles');

function baseCatalogo({ migrado = true, sinAsignar = 380 } = {}) {
  return { from(tabla) {
    const consulta = {
      select() { return this; }, order() { return this; }, is() { return this; },
      then(resolve) {
        const datos = !migrado ? { error: { code: 'PGRST205' } } : tabla === 'competicion'
          ? { data: [{ id_competicion: 140, nombre: 'LaLiga' }, { id_competicion: 39, nombre: 'Premier League' }] }
          : tabla === 'competicion_temporada' ? { data: [{ id_competicion: 140, temporada: 2022, sincronizada_en: '2023-06-05' }] }
          : { count: sinAsignar };
        return Promise.resolve(datos).then(resolve);
      }
    };
    return consulta;
  } };
}

it('conserva los datos anteriores y publica el catálogo antes de migrar', async () => {
  const c = await obtenerCatalogo(baseCatalogo({ migrado: false }));
  expect(c.disponible).toBe(false);
  expect(c.competiciones).toHaveLength(13);
  expect(c.predeterminado).toEqual({ competicion: null, temporada: null });
});

it('elige un ámbito con temporada y rechaza filtros incompletos o incompatibles', async () => {
  const db = baseCatalogo();
  expect(await resolverAmbito(db, {})).toMatchObject({ competicion: 140, temporada: 2022, migrado: true });
  expect(await resolverAmbito(db, { ambito: 'legado' })).toMatchObject({ competicion: null, migrado: true });
  await expect(resolverAmbito(db, { competicion: '39' })).rejects.toMatchObject({ estado: 400 });
  await expect(resolverAmbito(db, { ambito: 'legado', competicion: '39', temporada: '2024' })).rejects.toMatchObject({ estado: 400 });
  await expect(resolverAmbito(baseCatalogo({ migrado: false }), { competicion: '39', temporada: '2024' }))
    .rejects.toMatchObject({ estado: 503 });
});

it('no asigna una temporada sin sincronizar como selección predeterminada', async () => {
  const db = { from(tabla) {
    return { select() { return this; }, order() { return this; }, is() { return this; },
      then(resolve) {
        return Promise.resolve(tabla === 'competicion' ? { data: [{ id_competicion: 140, nombre: 'LaLiga' }] }
          : tabla === 'competicion_temporada' ? { data: [
            { id_competicion: 140, temporada: 2025, sincronizada_en: null },
            { id_competicion: 140, temporada: 2024, sincronizada_en: '2025-06-01' },
            { id_competicion: 140, temporada: 2022, sincronizada_en: '2023-06-01' }
          ] } : { count: 380 }).then(resolve);
      } };
  } };
  expect((await obtenerCatalogo(db)).predeterminado).toEqual({ competicion: 140, temporada: 2024 });
});

it('filtra competición y temporada también en relaciones anidadas', () => {
  const q = { eq: jest.fn().mockReturnThis(), is: jest.fn().mockReturnThis() };
  aplicarAmbito(q, { migrado: true, competicion: 39, temporada: 2024 }, 'participacion.partido');
  expect(q.eq.mock.calls).toEqual([['participacion.partido.id_competicion', 39], ['participacion.partido.temporada', 2024]]);
  aplicarAmbito(q, { migrado: true, competicion: null }, 'partido');
  expect(q.is).toHaveBeenCalledWith('partido.id_competicion', null);
});

it('distingue eliminatorias de jornadas con el mismo número', () => {
  expect(claveRonda({ ronda: 'Quarter-finals', jornada: 1 })).toBe('r:Quarter-finals');
  expect(etiquetaRonda({ ronda: 'Regular Season - 38' })).toBe('Jornada 38');
  expect(claveRonda({ jornada: 2 })).toBe('j:2');
});

const liga = { league: { id: 2, name: 'Champions League', type: 'Cup' }, country: { name: 'World' },
  seasons: [{ year: 2024, start: '2024-07-01', end: '2025-06-30', coverage: {} }] };
const partido = { league: { id: 2, season: 2024, round: 'Quarter-finals' },
  fixture: { id: 123, date: '2025-04-10T19:00:00+02:00', status: { short: 'PEN' }, referee: 'Árbitro' },
  teams: { home: { id: 10, name: 'Local' }, away: { id: 20, name: 'Visitante' } },
  goals: { home: 1, away: 1 }, score: { penalty: { home: 5, away: 4 } } };

it('prepara eliminatorias y penaltis sin convertirlos en goles de partido', () => {
  const carga = prepararCarga(liga, 2024, [partido]);
  expect(carga.partidos[0]).toMatchObject({ id_competicion: 2, temporada: 2024, jornada: null,
    ronda: 'Quarter-finals', estado: 2, goles_local: 1, penaltis_local: 5, penaltis_visitante: 4 });
  expect(carga.equipos).toHaveLength(2);
  expect(() => prepararCarga(liga, 2024, [partido, partido])).toThrow('duplicado');
  expect(() => prepararCarga(liga, 2023, [partido])).toThrow('temporada');
  expect(() => prepararCarga(liga, 2024, [{ ...partido, league: { ...partido.league, id: 39 } }])).toThrow();
});

it('rechaza importar sobre identificadores históricos con equipos distintos antes de escribir', async () => {
  const insert = jest.fn();
  const db = { from(tabla) {
    return { select() { return this; }, eq() { return this; }, in() { return this; }, insert,
      maybeSingle: async () => ({ data: { id_competicion: 2 } }),
      then(resolve) { return Promise.resolve({ data: [{ id_partido: 123, id_competicion: null,
        id_equipo_local: 99, id_equipo_visitante: 20 }] }).then(resolve); } };
  } };
  await expect(guardarCarga(db, prepararCarga(liga, 2024, [partido]))).rejects.toThrow('equipos distintos');
  expect(insert).not.toHaveBeenCalled();
});

it('rechaza asignar un partido histórico de otra fecha aunque coincidan los equipos', async () => {
  const db = { from() {
    return { select() { return this; }, eq() { return this; }, in() { return this; },
      maybeSingle: async () => ({ data: { id_competicion: 2 } }),
      then(resolve) { return Promise.resolve({ data: [{ id_partido: 123, id_competicion: null,
        id_equipo_local: 10, id_equipo_visitante: 20, fecha: '2023-04-10T17:00:00' }] }).then(resolve); } };
  } };
  await expect(guardarCarga(db, prepararCarga(liga, 2024, [partido]))).rejects.toThrow('fecha distinta');
});

it('valida goles en propia puerta, penaltis fallados y cobertura de detalles', () => {
  const fixture = { ...partido, lineups: [], events: [
    { type: 'Goal', detail: 'Own Goal', player: { id: 8, name: 'Jugador' }, time: { elapsed: 12 } },
    { type: 'Goal', detail: 'Missed Penalty', player: { id: 9, name: 'Otro' }, time: { elapsed: 40 } }
  ], goals: { home: 1, away: 0 } };
  const datos = prepararDetalles(fixture, { fixtures: { events: true, lineups: true } });
  expect(datos.eventosValidos).toBe(true);
  expect(datos.alineaciones).toBe(false);
  expect(datos.eventos.map(e => e.tipo_evento)).toEqual(['GOL_PROPIA']);
  expect(prepararDetalles(fixture, {}).eventosValidos).toBe(false);
  expect(prepararDetalles({ ...fixture, goals: { home: 2, away: 0 } }, { fixtures: { events: true } }).eventosValidos).toBe(false);
  expect(prepararDetalles({ ...fixture, events: [{ type: 'Goal', detail: 'Normal Goal' }] },
    { fixtures: { events: true } }).eventosValidos).toBe(false);
});
