const { cacheRankings } = require('./cacheRankings');

test('reutiliza rankings públicos por filtros y caduca sin guardar errores', () => {
  let tiempo = 0;
  const cache = cacheRankings({ duracionMs: 20, ahora: () => tiempo });
  const req = { method: 'GET', path: '/jugadores', query: { competicion: '140' } };
  const res = { statusCode: 200, json: jest.fn() }, next = jest.fn();
  cache(req, res, next);
  res.json({ datos: [1] });
  const segunda = { statusCode: 200, json: jest.fn() };
  cache(req, segunda, next);
  expect(segunda.json).toHaveBeenCalledWith({ datos: [1] });
  tiempo = 21;
  const error = { statusCode: 500, json: jest.fn() };
  cache(req, error, next);
  error.json({ error: true });
  cache(req, { statusCode: 200, json: jest.fn() }, next);
  expect(next).toHaveBeenCalledTimes(3);
});

test('no guarda peticiones de escritura', () => {
  const next = jest.fn();
  const res = { json: jest.fn() };
  cacheRankings()({ method: 'POST' }, res, next);
  expect(next).toHaveBeenCalled();
});

test('comparte una consulta pendiente y elimina el resultado al invalidar', async () => {
  const cache = cacheRankings();
  const req = { method: 'GET', path: '/jugadores', query: {} };
  const primero = { statusCode: 200, json: jest.fn() };
  const segundo = { statusCode: 200, json: jest.fn() };
  const next = jest.fn();
  cache(req, primero, next);
  const espera = cache(req, segundo, next);
  expect(next).toHaveBeenCalledTimes(1);
  primero.json({ datos: [1] });
  await espera;
  expect(segundo.json).toHaveBeenCalledWith({ datos: [1] });
  cache.invalidar();
  cache(req, { statusCode: 200, json: jest.fn() }, next);
  expect(next).toHaveBeenCalledTimes(2);
});

test('una consulta anterior a la invalidación no vuelve a llenar el caché', () => {
  const cache = cacheRankings();
  const req = { method: 'GET', path: '/partidos', query: {} };
  const res = { statusCode: 200, json: jest.fn() };
  const next = jest.fn();
  cache(req, res, next);
  cache.invalidar();
  res.json({ datos: ['anterior'] });
  cache(req, { statusCode: 200, json: jest.fn() }, next);
  expect(next).toHaveBeenCalledTimes(2);
});
