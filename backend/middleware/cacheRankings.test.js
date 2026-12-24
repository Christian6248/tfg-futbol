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
