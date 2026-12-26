function respuestaApiNoDisponible() {
  return Response.json(
    { exito: false, mensaje: 'La API de FutVote no está disponible.' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api' && !url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    let destino;
    try {
      destino = new URL(env.API_ORIGIN);
    } catch {
      return respuestaApiNoDisponible();
    }
    // Solo se permite un servidor HTTPS fijo, sin rutas ni credenciales.
    if (destino.protocol !== 'https:' || destino.username || destino.password ||
        destino.pathname !== '/' || destino.search || destino.hash || destino.origin === url.origin) {
      return respuestaApiNoDisponible();
    }
    destino.pathname = url.pathname;
    destino.search = url.search;

    const cabeceras = new Headers(request.headers);
    cabeceras.delete('host');
    const solicitud = new Request(destino, request);
    const reenviada = new Request(solicitud, { headers: cabeceras, redirect: 'manual' });
    try {
      return await fetch(reenviada);
    } catch {
      return respuestaApiNoDisponible();
    }
  }
};
