// Prueba HTTP local con el cliente real de Supabase y un servicio de Auth simulado.
// No utiliza cuentas ni conexiones de la base compartida.
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');

const usuario = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'ana@example.test', aud: 'authenticated', role: 'authenticated',
  app_metadata: {}, user_metadata: {}, created_at: '2024-01-01T00:00:00Z'
};
const codificar = valor => Buffer.from(JSON.stringify(valor)).toString('base64url');
const caducidad = Math.floor(Date.now() / 1000) + 3600;
const token = numero => codificar({ alg: 'HS256', typ: 'JWT' }) + '.' +
  codificar({ sub: usuario.id, role: 'authenticated', exp: caducidad, n: numero }) + '.firma';
const sesion = numero => ({
  access_token: token(numero), refresh_token: 'renovacion-' + numero,
  token_type: 'bearer', expires_in: 3600, user: usuario
});
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
const escuchar = servidor => new Promise((resolve, reject) => {
  servidor.once('error', reject);
  servidor.listen(0, '127.0.0.1', () => resolve(servidor.address().port));
});
const cerrar = servidor => new Promise(resolve => servidor.close(resolve));

async function puertoLibre() {
  const servidor = net.createServer();
  const puerto = await escuchar(servidor);
  await cerrar(servidor);
  return puerto;
}

async function comprobar() {
  let accesoCaducado = false;
  const llamadas = { renovaciones: 0, cierres: 0, registros: [] };
  const supabase = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let texto = '';
    for await (const parte of req) texto += parte;
    const datos = texto ? JSON.parse(texto) : {};
    const responder = (estado, cuerpo) => {
      res.writeHead(estado, { 'Content-Type': 'application/json' });
      res.end(cuerpo === undefined ? undefined : JSON.stringify(cuerpo));
    };
    if (url.pathname === '/rest/v1/rpc/seguridad_accesos_version') return responder(200, 1);
    if (url.pathname === '/rest/v1/equipo') {
      return responder(200, url.searchParams.get('id_equipo') === 'eq.1' ? { id_equipo: 1 } : null);
    }
    if (url.pathname === '/auth/v1/signup') {
      llamadas.registros.push(datos);
      if (datos.email === 'existente@example.test') {
        return responder(422, { code: 'user_already_exists', error_code: 'user_already_exists', message: 'User already registered' });
      }
      if (datos.email === 'simulado@example.test') return responder(200, { ...usuario, identities: [] });
      if (datos.email === 'confirmar@example.test') return responder(200, { ...usuario, identities: [{ id: 'identidad' }] });
      return responder(200, sesion(1));
    }
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
      if (datos.email !== usuario.email || datos.password !== 'Prueba-local-123!') {
        return responder(400, { message: 'Credenciales incorrectas' });
      }
      return responder(200, sesion(1));
    }
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'refresh_token') {
      if (datos.refresh_token !== 'renovacion-1') return responder(400, { message: 'Renovación inválida' });
      llamadas.renovaciones++;
      return responder(200, sesion(2));
    }
    if (url.pathname === '/auth/v1/user') {
      if (accesoCaducado && req.headers.authorization === 'Bearer ' + token(1)) {
        return responder(401, { message: 'Token caducado' });
      }
      return responder(200, usuario);
    }
    if (url.pathname === '/auth/v1/logout') {
      llamadas.cierres++;
      return responder(204);
    }
    if (url.pathname === '/rest/v1/usuario') {
      return responder(200, { nickname: 'Ana', id_equipo_favorito: 1 });
    }
    return responder(404, { message: 'Ruta no simulada' });
  });
  const puertoSupabase = await escuchar(supabase);
  let servidor;
  try {
    const puerto = await puertoLibre();
    const entorno = { ...process.env, PORT: String(puerto), HOST: '127.0.0.1',
      NODE_ENV: 'test', COOKIE_SECURE: 'false', FRONTEND_ORIGINS: 'http://localhost:4200',
      SUPABASE_URL: 'http://127.0.0.1:' + puertoSupabase,
      SUPABASE_KEY: 'sb_publishable_prueba_local' };
    delete entorno.SUPABASE_SERVICE_ROLE_KEY;
    servidor = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: entorno, stdio: 'ignore' });
    const base = 'http://127.0.0.1:' + puerto;
    let listo = false;
    for (let i = 0; i < 80; i++) {
      if (servidor.exitCode !== null) throw new Error('El servidor terminó antes de iniciar.');
      try { listo = (await fetch(base)).ok; } catch {}
      if (listo) break;
      await esperar(250);
    }
    assert.ok(listo, 'El servidor no inició a tiempo.');
    const jsonInvalido = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{'
    });
    assert.equal(jsonInvalido.status, 400);
    assert.deepEqual(await jsonInvalido.json(), { exito: false, mensaje: 'El contenido JSON no es válido.' });
    const grande = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dato: 'x'.repeat(110000) })
    });
    assert.equal(grande.status, 413);
    assert.equal((await grande.json()).mensaje, 'La solicitud es demasiado grande.');
    const enviar = (ruta, cuerpo = {}, cookie = '', origin = 'http://localhost:4200') => fetch(base + ruta, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(cuerpo)
    });
    const cookies = respuesta => respuesta.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
    const registro = email => ({ email, password: 'Nubes de cobre giran 582!', nickname: 'Aficionada', id_equipo_favorito: 1 });
    const creada = await enviar('/api/auth/registro', registro('nueva@example.test'));
    assert.equal(creada.status, 201);
    assert.equal((await creada.json()).sesion, true);
    assert.equal(creada.headers.getSetCookie().length, 2);
    assert.equal(llamadas.registros[0].data.id_equipo_favorito, 1);
    const confirmar = await enviar('/api/auth/registro', registro('confirmar@example.test'));
    assert.equal(confirmar.status, 201);
    assert.equal((await confirmar.json()).sesion, false);
    assert.equal(confirmar.headers.getSetCookie().length, 0);
    for (const email of ['existente@example.test', 'simulado@example.test']) {
      const duplicada = await enviar('/api/auth/registro', registro(email));
      assert.equal(duplicada.status, 409);
      assert.equal((await duplicada.json()).campo, 'email');
      assert.equal(duplicada.headers.getSetCookie().length, 0);
    }
    const antes = llamadas.registros.length;
    const invalida = await enviar('/api/auth/registro', { ...registro('nueva@example.test'), id_equipo_favorito: -1 });
    assert.equal(invalida.status, 400);
    assert.equal(llamadas.registros.length, antes);
    const login = await enviar('/api/auth/login', { email: usuario.email, password: 'Prueba-local-123!' });
    assert.equal(login.status, 200);
    const cabeceras = login.headers.getSetCookie();
    assert.equal(cabeceras.length, 2);
    assert.ok(cabeceras.every(c => c.includes('HttpOnly') && c.includes('SameSite=Lax')));
    const datosLogin = await login.json();
    assert.equal(datosLogin.datos.id, usuario.id);
    assert.equal(datosLogin.token, undefined);
    const inicial = cookies(login);
    const restaurada = await enviar('/api/auth/sesion', {}, inicial);
    assert.equal(restaurada.status, 200);
    accesoCaducado = true;
    const renovada = await enviar('/api/auth/sesion', {}, inicial);
    assert.equal(renovada.status, 200);
    assert.equal(llamadas.renovaciones, 1);
    const rotada = cookies(renovada);
    assert.ok(rotada.includes('renovacion-2'));
    const bloqueada = await enviar('/api/auth/logout', {}, rotada, 'https://otro.example');
    assert.equal(bloqueada.status, 403);
    const cierre = await enviar('/api/auth/logout', {}, rotada);
    assert.equal(cierre.status, 200);
    assert.equal(llamadas.cierres, 1);
    assert.ok(cierre.headers.getSetCookie().every(c => c.includes('1970')));
    console.log('Correcto. Registro, confirmación, duplicados, inicio, sesiones y cierre comprobados por HTTP con Auth simulado.');
  } finally {
    if (servidor) servidor.kill();
    await cerrar(supabase);
  }
}

comprobar().catch(error => { console.error(error.message); process.exitCode = 1; });
