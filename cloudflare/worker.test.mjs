import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const origen = 'https://tfg-futbol.example.workers.dev';

test('sirve los archivos mediante la vinculación de recursos', async () => {
  const respuesta = await worker.fetch(new Request(origen + '/app/partidos'), {
    ASSETS: { fetch: request => new Response(new URL(request.url).pathname) }
  });
  assert.equal(await respuesta.text(), '/app/partidos');
});

test('rechaza la API sin servidor HTTPS válido o con un bucle', async () => {
  for (const API_ORIGIN of [undefined, 'http://api.example', origen, 'https://api.example/ruta',
    'https://usuario:clave@api.example']) {
    const respuesta = await worker.fetch(new Request(origen + '/api/partidos'), { API_ORIGIN });
    assert.equal(respuesta.status, 503);
    assert.equal(respuesta.headers.get('cache-control'), 'no-store');
  }
});

test('reenvía ruta, consulta, cuerpo y sesión al servidor configurado', async t => {
  t.mock.method(globalThis, 'fetch', async request => {
    assert.equal(request.url, 'https://api.example/api/votaciones?pagina=2');
    assert.equal(request.method, 'POST');
    assert.equal(request.redirect, 'manual');
    assert.equal(request.headers.get('cookie'), '__Host-futvote_access=abc');
    assert.equal(request.headers.get('origin'), origen);
    assert.equal(await request.text(), '{"nota":8}');
    return new Response('{"ok":true}', { headers: { 'Set-Cookie': '__Host-futvote_access=xyz; Secure; HttpOnly; Path=/' } });
  });
  const respuesta = await worker.fetch(new Request(origen + '/api/votaciones?pagina=2', {
    method: 'POST', headers: { cookie: '__Host-futvote_access=abc', origin: origen }, body: '{"nota":8}'
  }), { API_ORIGIN: 'https://api.example' });
  assert.equal(respuesta.status, 200);
  assert.match(respuesta.headers.get('set-cookie'), /__Host-futvote_access=xyz/);
});

test('devuelve 503 si el servidor no responde', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('red'); });
  const respuesta = await worker.fetch(new Request(origen + '/api/partidos'), { API_ORIGIN: 'https://api.example' });
  assert.equal(respuesta.status, 503);
});
