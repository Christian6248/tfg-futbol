const { limitarPeticiones } = require('./limitarPeticiones');

test('limita por dirección y restablece el permiso al terminar la ventana', () => {
  let tiempo = 0;
  const limitar = limitarPeticiones({ maximo: 2, ventanaMs: 1000, ahora: () => tiempo });
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), set: jest.fn() };
  const next = jest.fn();
  limitar({ ip: 'a' }, res, next);
  limitar({ ip: 'a' }, res, next);
  limitar({ ip: 'a' }, res, next);
  expect(res.status).toHaveBeenCalledWith(429);
  expect(res.set).toHaveBeenCalledWith('Retry-After', '1');
  limitar({ ip: 'b' }, res, next);
  tiempo = 1000;
  limitar({ ip: 'a' }, res, next);
  expect(next).toHaveBeenCalledTimes(4);
});

test('acota la memoria sin desalojar límites activos', () => {
  const limitar = limitarPeticiones({ maximo: 1, ventanaMs: 1000, capacidad: 1, ahora: () => 0 });
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const next = jest.fn();
  limitar({ ip: 'a' }, res, next);
  limitar({ ip: 'b' }, res, next);
  expect(next).toHaveBeenCalledTimes(1);
  expect(res.status).toHaveBeenCalledWith(429);
});
