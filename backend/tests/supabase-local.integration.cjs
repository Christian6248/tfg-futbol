const assert = require('node:assert/strict');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { createClient } = require('@supabase/supabase-js');

const url = new URL(process.env.SUPABASE_URL || 'http://invalid');
assert.equal(url.protocol, 'http:');
assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname) && url.port === '54321',
  'La prueba solo puede ejecutarse contra Supabase local en el puerto 54321.');
assert.ok(process.env.SUPABASE_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY, 'Faltan claves locales.');
const correoUrl = new URL(process.env.MAILPIT_URL || 'http://127.0.0.1:54324');
assert.ok(['127.0.0.1', 'localhost'].includes(correoUrl.hostname) && correoUrl.port === '54324', 'El buzón debe ser local.');

const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
async function confirmarCorreo(email) {
  for (let intento = 0; intento < 40; intento++) {
    const listado = await (await fetch(correoUrl.origin + '/api/v1/messages')).json();
    const mensaje = listado.messages?.find(m => m.To?.some(destino => destino.Address === email));
    if (mensaje) {
      const detalle = await (await fetch(correoUrl.origin + '/api/v1/message/' + mensaje.ID)).json();
      const contenido = (detalle.Text || '') + '\n' + (detalle.HTML || '');
      const enlace = contenido.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/);
      assert.ok(enlace, 'El mensaje no contiene un enlace de confirmación.');
      const destino = new URL(enlace[0].replace(/&amp;/g, '&'));
      assert.equal(destino.origin, url.origin, 'El enlace de confirmación debe ser local.');
      const confirmacion = await fetch(destino, { redirect: 'manual' });
      assert.ok([200, 302, 303].includes(confirmacion.status), 'No se pudo confirmar el correo.');
      return;
    }
    await esperar(250);
  }
  throw new Error('No llegó el correo de confirmación al buzón local.');
}
const puertoLibre = () => new Promise((resolve, reject) => {
  const servidor = net.createServer();
  servidor.once('error', reject);
  servidor.listen(0, '127.0.0.1', () => {
    const puerto = servidor.address().port;
    servidor.close(error => error ? reject(error) : resolve(puerto));
  });
});

async function comprobar() {
  const puerto = await puertoLibre();
  const entorno = { ...process.env, PORT: String(puerto), NODE_ENV: 'test', COOKIE_SECURE: 'false',
    FRONTEND_ORIGINS: 'http://localhost:4200' };
  delete entorno.SUPABASE_SERVICE_ROLE_KEY;
  const servidor = spawn(process.execPath, ['server.js'], { cwd: __dirname + '/..', env: entorno, stdio: 'ignore' });
  const base = `http://127.0.0.1:${puerto}`;
  const clave = process.env.SUPABASE_KEY;
  const admin = createClient(url.href, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const usuarios = [];
  async function peticion(ruta, { metodo = 'GET', token, datos, directa = false } = {}) {
    const respuesta = await fetch((directa ? url.origin : base) + ruta, {
      method: metodo,
      headers: { ...(directa ? { apikey: clave } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(datos !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      ...(datos !== undefined ? { body: JSON.stringify(datos) } : {})
    });
    const texto = await respuesta.text();
    let cuerpo;
    try { cuerpo = JSON.parse(texto); } catch { cuerpo = texto; }
    return { estado: respuesta.status, cuerpo };
  }
  async function exigir(ruta, opciones, estado) {
    const r = await peticion(ruta, opciones);
    const mensaje = r.cuerpo?.mensaje || r.cuerpo?.message || '';
    assert.equal(r.estado, estado, `${ruta} devolvió ${r.estado} ${mensaje}`);
    return r.cuerpo;
  }
  try {
    let listo = false;
    for (let i = 0; i < 80; i++) {
      if (servidor.exitCode !== null) throw new Error('El backend local terminó antes de iniciar.');
      try { listo = (await fetch(base)).ok; } catch {}
      if (listo) break;
      await esperar(250);
    }
    assert.ok(listo, 'El backend local no inició a tiempo.');
    await exigir('/api/partidos/1/medias', {}, 200);
    await exigir('/rest/v1/equipo?select=nombre', { directa: true }, 200);
    const escrituraAnonima = await peticion('/rest/v1/equipo', { directa: true, metodo: 'POST', datos: { id_equipo: 99, nombre: 'No permitido' } });
    assert.ok([401, 403].includes(escrituraAnonima.estado), 'Un visitante pudo escribir en el catálogo.');
    const correoAnonimo = await peticion('/rest/v1/usuario?select=email', { directa: true });
    assert.ok([401, 403].includes(correoAnonimo.estado), 'Un visitante pudo consultar correos.');
    const registroDebil = await peticion('/auth/v1/signup', { directa: true, metodo: 'POST',
      datos: { email: 'debil-' + randomUUID() + '@example.test', password: 'corta' } });
    const idDebil = registroDebil.cuerpo?.user?.id || registroDebil.cuerpo?.id;
    if (idDebil) usuarios.push(idDebil);
    assert.ok(registroDebil.estado >= 400, 'Supabase local aceptó una contraseña demasiado corta.');

    for (const nombre of ['Ana', 'Bea']) {
      const email = `${nombre.toLowerCase()}-${randomUUID()}@example.test`;
      const password = 'Prueba-local-123!';
      const registro = await exigir('/api/auth/registro', { metodo: 'POST', datos: { email, password, nickname: nombre, id_equipo_favorito: 1 } }, 201);
      usuarios.push(registro.datos.id);
      assert.equal(registro.token, null, 'La prueba requiere confirmar el correo antes de iniciar sesión.');
      const sinConfirmar = await peticion('/api/auth/login', { metodo: 'POST', datos: { email, password } });
      assert.equal(sinConfirmar.estado, 401, 'Se permitió entrar antes de confirmar el correo.');
      await confirmarCorreo(email);
      const login = await exigir('/api/auth/login', { metodo: 'POST', datos: { email, password } }, 200);
      assert.equal(login.datos.id, registro.datos.id);
      assert.equal(login.datos.id_equipo_favorito, 1);
      usuarios[usuarios.length - 1] = { id: registro.datos.id, token: login.token };
      if (nombre === 'Ana') {
        const navegador = (ruta, cookies = '', origen = 'http://localhost:4200', datos = {}) =>
          fetch(base + ruta, { method: 'POST', headers: { Origin: origen, 'Content-Type': 'application/json',
            ...(cookies ? { Cookie: cookies } : {}) }, body: JSON.stringify(datos) });
        const extraer = respuesta => respuesta.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
        const acceso = await navegador('/api/auth/login', '', 'http://localhost:4200', { email, password });
        assert.equal(acceso.status, 200);
        const cabeceras = acceso.headers.getSetCookie();
        assert.equal(cabeceras.length, 2);
        assert.ok(cabeceras.every(c => c.includes('HttpOnly') && c.includes('SameSite=Lax')));
        assert.equal((await acceso.json()).token, undefined);
        const cookies = extraer(acceso);
        assert.equal((await navegador('/api/auth/sesion', cookies)).status, 200);
        const soloRenovacion = cookies.split('; ').find(c => c.startsWith('futvote_refresh='));
        assert.ok(soloRenovacion);
        const renovacion = await navegador('/api/auth/sesion', soloRenovacion);
        assert.equal(renovacion.status, 200);
        assert.equal(renovacion.headers.getSetCookie().length, 2);
        const nuevas = extraer(renovacion);
        assert.equal((await navegador('/api/auth/logout', nuevas, 'https://otro.example')).status, 403);
        const cierre = await navegador('/api/auth/logout', nuevas);
        assert.equal(cierre.status, 200);
        assert.ok(cierre.headers.getSetCookie().every(c => c.includes('1970')));
      }
    }
    const [ana, bea] = usuarios;
    const correoAutenticado = await peticion('/rest/v1/usuario?select=email', { directa: true, token: ana.token });
    assert.equal(correoAutenticado.estado, 403, 'Un usuario pudo consultar correos.');
    const otroVoto = await peticion('/rest/v1/votacion_jugador', { directa: true, token: ana.token,
      metodo: 'POST', datos: { id_usuario: bea.id, id_participacion: 1, nota: 8 } });
    assert.ok([401, 403].includes(otroVoto.estado), 'Se aceptó un voto a nombre de otra persona.');
    await exigir('/api/votaciones', { metodo: 'POST', token: ana.token, datos: { id_usuario: ana.id, id_participacion: 1, nota: 9 } }, 201);
    await exigir('/api/votaciones/partido', { metodo: 'POST', token: ana.token, datos: { id_usuario: ana.id, id_partido: 1, nota_partido: 8, nota_arbitro: 7 } }, 200);
    await exigir('/api/social/seguir/' + ana.id, { metodo: 'POST', token: bea.token }, 200);
    const feed = await exigir('/api/social/feed?seguidos=true', { token: bea.token }, 200);
    assert.ok(feed.datos.some(v => v.id_usuario === ana.id && v.nota_partido === 8), 'La actividad no aparece en el feed.');
    const entrada = feed.datos.find(v => v.id_usuario === ana.id);
    await exigir('/api/social/valoracion/' + entrada.id, { token: bea.token }, 200);
    const intento = await peticion('/api/votaciones', { metodo: 'POST', token: bea.token,
      datos: { id_usuario: ana.id, id_participacion: 2, nota: 10 } });
    assert.equal(intento.estado, 403, 'El backend aceptó votar como otra persona.');
    await exigir('/api/auth/stats/' + ana.id, { token: ana.token }, 200);
    console.log('Correcto. Auth, catálogo, votos, seguimiento, feed y permisos comprobados en Supabase local.');
  } finally {
    servidor.kill();
    const ids = usuarios.map(u => typeof u === 'string' ? u : u.id);
    if (ids.length) {
      for (const [tabla, campo] of [['seguimiento', 'id_seguidor'], ['votacion_jugador', 'id_usuario'], ['votacion_partido', 'id_usuario'], ['usuario', 'id_usuario']]) {
        const { error } = await admin.from(tabla).delete().in(campo, ids);
        if (error) console.warn(`No se pudo limpiar ${tabla}: ${error.message}`);
      }
      for (const id of ids) {
        const { error } = await admin.auth.admin.deleteUser(id);
        if (error) console.warn(`No se pudo limpiar una cuenta local: ${error.message}`);
      }
    }
  }
}

comprobar().catch(error => { console.error(error.message); process.exitCode = 1; });
