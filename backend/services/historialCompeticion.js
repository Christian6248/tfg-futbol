const { obtenerCatalogo, resolverAmbito } = require('./competiciones');

function claveAmbito(competicion, temporada) {
  return competicion == null || temporada == null ? 'legado' : competicion + ':' + temporada;
}

// Las jornadas se repiten entre temporadas y competiciones. Cada historial se agrupa por ambas.
async function seleccionarHistorial(db, partidos, parametros = {}) {
  const catalogo = await obtenerCatalogo(db);
  const nombres = new Map(catalogo.competiciones.map(c => [c.id_competicion, c.nombre]));
  const grupos = new Map();
  for (const p of partidos) {
    if (!p) continue;
    const competicion = p.id_competicion ?? null;
    const temporada = p.temporada ?? null;
    const clave = claveAmbito(competicion, temporada);
    const grupo = grupos.get(clave) || { clave, competicion, temporada,
      etiqueta: clave === 'legado' ? 'Historial sin competición asignada'
        : (nombres.get(competicion) || 'Competición ' + competicion) + ' · Temporada ' + temporada + '/' + String((temporada + 1) % 100).padStart(2, '0'),
      ultimaFecha: '' };
    if (p.fecha && String(p.fecha) > grupo.ultimaFecha) grupo.ultimaFecha = String(p.fecha);
    grupos.set(clave, grupo);
  }
  const ambitos = [...grupos.values()].sort((a, b) => b.ultimaFecha.localeCompare(a.ultimaFecha))
    .map(({ ultimaFecha, ...grupo }) => grupo);
  let seleccionado = ambitos[0] || null;
  if (parametros.ambito !== undefined || parametros.competicion !== undefined || parametros.temporada !== undefined) {
    const solicitado = await resolverAmbito(db, parametros);
    seleccionado = ambitos.find(a => a.clave === claveAmbito(solicitado.competicion, solicitado.temporada)) || null;
  }
  return { ambitos, seleccionado, incluye: p => !!p && !!seleccionado &&
    claveAmbito(p.id_competicion, p.temporada) === seleccionado.clave };
}

function idNumerico(valor) {
  return /^\d+$/.test(String(valor)) && Number.isSafeInteger(Number(valor)) && Number(valor) > 0;
}

module.exports = { claveAmbito, seleccionarHistorial, idNumerico };
