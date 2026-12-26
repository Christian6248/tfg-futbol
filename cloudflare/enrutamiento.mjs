import proxy from './worker.mjs';

const rutasPublicas = new Set([
  '/api/partidos', '/api/equipos',
  '/api/estadisticas-comunidad/jugadores', '/api/estadisticas-comunidad/arbitros',
  '/api/estadisticas-comunidad/partidos', '/api/estadisticas-comunidad/equipos',
  '/api/estadisticas-comunidad/once-ideal'
]);
const filtros = new Set(['ambito', 'competicion', 'temporada', 'posicion', 'equipo', 'jornada', 'ronda']);
const analisisPublico = /^\/api\/analitica\/(?:equipos|jugadores|partidos)\/[1-9]\d*$/;

export function crearEnrutador(obtenerApi, obtenerCache = () => globalThis.caches?.default) {
  return {
    async fetch(request, env, ctx) {
      const url = new URL(request.url);
      if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
      if (env.API_ORIGIN) return proxy.fetch(request, env);
      if (request.method === 'POST' && ['/api/auth/login', '/api/auth/registro'].includes(url.pathname) && env.LIMITE_ACCESO) {
        try {
          const ip = request.headers.get('cf-connecting-ip') || 'local';
          const { success } = await env.LIMITE_ACCESO.limit({ key: ip });
          if (!success) return Response.json({ exito: false, mensaje: 'Demasiados intentos.' },
            { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } });
        } catch {
          return Response.json({ exito: false, mensaje: 'El acceso no está disponible temporalmente.' }, { status: 503 });
        }
      }
      const api = await obtenerApi(env);
      if (!api) return proxy.fetch(request, env);

      const origen = request.headers.get('origin');
      const parametros = [...url.searchParams];
      const cache = obtenerCache();
      const apta = cache && request.method === 'GET' && (rutasPublicas.has(url.pathname) || analisisPublico.test(url.pathname)) &&
        (!origen || origen === url.origin) &&
        parametros.length <= filtros.size && new Set(parametros.map(([k]) => k)).size === parametros.length &&
        parametros.every(([k, v]) => filtros.has(k) && v.length <= 100);
      if (!apta) return api.fetch(request, env, ctx);

      // Estas rutas son públicas. Se eliminan credenciales antes de consultar la API.
      url.searchParams.sort();
      const clave = new Request(url.toString());
      try {
        const guardada = await cache.match(clave);
        if (guardada) return guardada;
      } catch { /* La API sigue disponible si falla el caché. */ }
      const cabeceras = new Headers(request.headers);
      cabeceras.delete('cookie');
      cabeceras.delete('authorization');
      const respuesta = await api.fetch(new Request(request, { headers: cabeceras }), env, ctx);
      if (respuesta.status !== 200 || respuesta.headers.has('set-cookie') ||
          !respuesta.headers.get('content-type')?.includes('application/json')) return respuesta;
      const salida = new Response(respuesta.body, respuesta);
      const segundos = url.pathname === '/api/equipos' ? 120 : 30;
      salida.headers.set('Cache-Control', `public, max-age=${segundos}`);
      if (ctx?.waitUntil) ctx.waitUntil(cache.put(clave, salida.clone()).catch(() => {}));
      return salida;
    }
  };
}
