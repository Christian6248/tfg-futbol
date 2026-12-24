const ORIGENES = new Set((process.env.FRONTEND_ORIGINS || 'http://localhost:4200,http://127.0.0.1:4200')
  .split(',').map(origen => origen.trim()).filter(Boolean));
const SEGURA = process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true';
const ACCESO = (SEGURA ? '__Host-' : '') + 'futvote_access';
const RENOVACION = (SEGURA ? '__Host-' : '') + 'futvote_refresh';
const DURACION_RENOVACION = 30 * 24 * 60 * 60 * 1000;

function leerCookies(req) {
  const cookies = {};
  for (const parte of (req.headers.cookie || '').split(';')) {
    const indice = parte.indexOf('=');
    if (indice < 0) continue;
    const nombre = parte.slice(0, indice).trim();
    try { cookies[nombre] = decodeURIComponent(parte.slice(indice + 1).trim()); } catch { /* Cookie inválida. */ }
  }
  return cookies;
}

function opcionesCookie(path) {
  return { httpOnly: true, secure: SEGURA,
    sameSite: 'lax', path };
}

function guardarSesion(res, sesion) {
  res.cookie(ACCESO, sesion.access_token, { ...opcionesCookie('/'), maxAge: (sesion.expires_in || 3600) * 1000 });
  res.cookie(RENOVACION, sesion.refresh_token, { ...opcionesCookie('/'), maxAge: DURACION_RENOVACION });
}

function borrarSesion(res) {
  res.clearCookie(ACCESO, opcionesCookie('/'));
  res.clearCookie(RENOVACION, opcionesCookie('/'));
}

// Los navegadores deben presentar un origen permitido para cualquier escritura.
// Las integraciones sin cookies pueden seguir usando tokens Bearer.
function protegerOrigen(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origen = req.get('origin');
  const cookies = leerCookies(req);
  const usaCookies = Boolean(cookies[ACCESO] || cookies[RENOVACION]);
  if ((origen && !ORIGENES.has(origen)) || (usaCookies && !origen)) {
    return res.status(403).json({ exito: false, mensaje: 'Origen de la petición no permitido.' });
  }
  next();
}

module.exports = { ORIGENES, ACCESO, RENOVACION, leerCookies, guardarSesion, borrarSesion, protegerOrigen };
