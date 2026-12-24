// Solo se monta en rankings públicos. Nunca se almacenan respuestas de perfiles.
function cacheRankings({ duracionMs = 20000, capacidad = 100, ahora = Date.now } = {}) {
  const entradas = new Map();
  const filtros = ['ambito', 'competicion', 'temporada', 'posicion', 'equipo', 'jornada', 'ronda'];
  return (req, res, next) => {
    if (req.method !== 'GET') return next();
    const parametros = [];
    for (const nombre of filtros) {
      const valor = req.query[nombre];
      if (valor !== undefined && (typeof valor !== 'string' || valor.length > 100)) return next();
      if (valor !== undefined) parametros.push([nombre, valor]);
    }
    const clave = JSON.stringify([req.path, parametros]);
    const existente = entradas.get(clave);
    if (existente && existente.hasta > ahora()) return res.json(existente.datos);
    entradas.delete(clave);
    const responder = res.json.bind(res);
    res.json = datos => {
      if (res.statusCode === 200) {
        if (entradas.size >= capacidad) entradas.delete(entradas.keys().next().value);
        entradas.set(clave, { datos, hasta: ahora() + duracionMs });
      }
      return responder(datos);
    };
    next();
  };
}

module.exports = { cacheRankings };
