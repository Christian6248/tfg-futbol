const { fechaImportada } = require('./competiciones');
// Recupera los estados en una sola consulta para todas las entradas visibles.
async function conEstadosPartido(cliente, entradas) {
  if (!Array.isArray(entradas) || !entradas.length) return entradas;
  const ids = [...new Set(entradas.map(e => Number(e.id_partido))
    .filter(id => Number.isSafeInteger(id) && id > 0))];
  if (!ids.length) return entradas;

  try {
    let consulta = await cliente.from('partido').select('id_partido,estado,fecha,ronda,temporada,id_competicion,id_equipo_local,id_equipo_visitante').in('id_partido', ids);
    if (['42703', 'PGRST204'].includes(consulta.error?.code)) {
      consulta = await cliente.from('partido').select('id_partido,estado').in('id_partido', ids);
    }
    const { data, error } = consulta;
    if (error) throw error;
    const partidos = new Map((data || []).map(p => [Number(p.id_partido), p]));
    const idsClubes = [...new Set(entradas.flatMap(e => {
      const p = partidos.get(Number(e.id_partido));
      return [!e.logo_local && p?.id_equipo_local, !e.logo_visitante && p?.id_equipo_visitante].filter(Boolean);
    }))];
    const clubes = new Map();
    if (idsClubes.length) {
      const consultaClubes = await cliente.from('equipo').select('id_equipo,logo_url').in('id_equipo', idsClubes);
      for (const e of consultaClubes.data || []) clubes.set(e.id_equipo, e.logo_url);
    }
    const logo = id => id ? clubes.get(id) || `https://media.api-sports.io/football/teams/${id}.png` : null;
    return entradas.map(e => {
      const p = partidos.get(Number(e.id_partido));
      return { ...e, estado: p?.estado ?? e.estado ?? null, ronda: p?.ronda ?? e.ronda ?? null,
        logo_local: e.logo_local || logo(p?.id_equipo_local), logo_visitante: e.logo_visitante || logo(p?.id_equipo_visitante),
        temporada: p?.temporada ?? null, id_competicion: p?.id_competicion ?? null,
        fecha: fechaImportada(p?.fecha ?? e.fecha, p?.id_competicion) };
    });
  } catch (error) {
    // La actividad sigue disponible aunque no sea posible consultar su estado.
    console.warn('No se pudieron cargar los estados de los partidos:', error.message);
    return entradas;
  }
}

module.exports = { conEstadosPartido };
