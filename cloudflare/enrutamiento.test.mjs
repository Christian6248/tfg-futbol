import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEnrutador } from './enrutamiento.mjs';

const origen = 'https://futvote.example';

test('almacena solo rankings públicos y elimina las credenciales de su consulta', async () => {
  const guardadas = new Map(), tareas = [];
  const cache = {
    async match(req) { return guardadas.get(req.url)?.clone(); },
    async put(req, res) { guardadas.set(req.url, res); }
  };
  let consultas = 0;
  const api = { async fetch(req) {
    consultas++;
    assert.equal(req.headers.get('cookie'), null);
    assert.equal(req.headers.get('authorization'), null);
    return Response.json({ exito: true, datos: [1] });
  } };
  const worker = crearEnrutador(async () => api, () => cache);
  const ctx = { waitUntil: p => tareas.push(p) };
  const primera = await worker.fetch(new Request(origen + '/api/estadisticas-comunidad/jugadores?temporada=2022&competicion=140',
    { headers: { cookie: 'sesion=abc', authorization: 'Bearer abc' } }), {}, ctx);
  assert.equal(primera.status, 200);
  await Promise.all(tareas);
  const segunda = await worker.fetch(new Request(origen + '/api/estadisticas-comunidad/jugadores?competicion=140&temporada=2022'), {}, ctx);
  assert.deepEqual(await segunda.json(), { exito: true, datos: [1] });
  assert.equal(consultas, 1);
});

test('no almacena rutas privadas, errores ni respuestas con cookies', async () => {
  let escrituras = 0;
  const cache = { async match() {}, async put() { escrituras++; } };
  const api = { async fetch(req) {
    if (new URL(req.url).pathname.endsWith('/equipos')) return Response.json({}, { headers: { 'set-cookie': 'a=b' } });
    return Response.json({}, { status: 503 });
  } };
  const worker = crearEnrutador(async () => api, () => cache);
  const ctx = { waitUntil() { throw new Error('No debe almacenar'); } };
  for (const ruta of ['/api/social/perfil', '/api/estadisticas-comunidad/jugadores', '/api/estadisticas-comunidad/equipos']) {
    await worker.fetch(new Request(origen + ruta), {}, ctx);
  }
  assert.equal(escrituras, 0);
});

test('limita los intentos de acceso antes de invocar la API', async () => {
  const worker = crearEnrutador(async () => { throw new Error('No debe invocar la API'); }, () => null);
  const respuesta = await worker.fetch(new Request(origen + '/api/auth/login', { method: 'POST' }), {
    LIMITE_ACCESO: { async limit() { return { success: false }; } }
  });
  assert.equal(respuesta.status, 429);
});

test('reutiliza el catálogo y los partidos públicos sin guardar datos sociales', async () => {
  const guardadas = new Map(), tareas = [];
  const cache = { async match(req) { return guardadas.get(req.url)?.clone(); },
    async put(req, res) { guardadas.set(req.url, res); } };
  let consultas = 0;
  const api = { async fetch(req) {
    consultas++;
    assert.equal(req.headers.get('cookie'), null);
    return Response.json({ exito: true });
  } };
  const worker = crearEnrutador(async () => api, () => cache);
  const ctx = { waitUntil: p => tareas.push(p) };
  for (const ruta of ['/api/equipos', '/api/partidos?temporada=2024&competicion=140', '/api/analitica/equipos/541?competicion=140']) {
    const r = await worker.fetch(new Request(origen + ruta, { headers: { cookie: 'sesion=abc' } }), {}, ctx);
    assert.match(r.headers.get('cache-control'), /public/);
    await Promise.all(tareas);
    await worker.fetch(new Request(origen + ruta), {}, ctx);
  }
  assert.equal(consultas, 3);
});
