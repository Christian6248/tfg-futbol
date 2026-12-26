// Estas rutas devuelven únicamente datos públicos de la comunidad.
function cacheRankings({ duracionMs = 60000, capacidad = 100, ahora = Date.now } = {}) {
  const entradas = new Map();
  const pendientes = new Map();
  const filtros = new Set(['ambito', 'competicion', 'temporada', 'posicion', 'equipo', 'jornada', 'ronda']);
  const rutas = new Set(['/jugadores', '/arbitros', '/partidos', '/equipos', '/once-ideal']);
  let version = 0;

  const middleware = (req, res, next) => {
    if (req.method !== 'GET' || !rutas.has(req.path)) return next();
    const parametros = Object.entries(req.query || {}).sort(([a], [b]) => a.localeCompare(b));
    if (parametros.some(([nombre, valor]) => !filtros.has(nombre) || typeof valor !== 'string' || valor.length > 100)) return next();
    const clave = JSON.stringify([req.path, parametros]);
    const existente = entradas.get(clave);
    if (existente && existente.hasta > ahora()) return res.json(existente.datos);
    entradas.delete(clave);

    const pendiente = pendientes.get(clave);
    if (pendiente) {
      return pendiente.then(resultado => resultado ? res.json(resultado.datos) : next());
    }

    let resolver;
    const promesa = new Promise(resolve => { resolver = resolve; });
    const versionInicial = version;
    if (pendientes.size < capacidad) pendientes.set(clave, promesa);
    const terminar = resultado => {
      if (pendientes.get(clave) === promesa) pendientes.delete(clave);
      resolver(resultado);
    };
    const responder = res.json.bind(res);
    res.json = datos => {
      if (res.statusCode === 200 && versionInicial === version) {
        if (entradas.size >= capacidad) entradas.delete(entradas.keys().next().value);
        entradas.set(clave, { datos, hasta: ahora() + duracionMs });
        terminar({ datos });
      } else terminar(null);
      return responder(datos);
    };
    res.on?.('close', () => terminar(null));
    next();
  };
  middleware.invalidar = () => {
    version++;
    entradas.clear();
    pendientes.clear();
  };
  return middleware;
}

module.exports = { cacheRankings };
