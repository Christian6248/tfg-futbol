// Recupera los estados en una sola consulta para todas las entradas visibles.
async function conEstadosPartido(cliente, entradas) {
  if (!Array.isArray(entradas) || !entradas.length) return entradas;
  const ids = [...new Set(entradas.map(e => Number(e.id_partido))
    .filter(id => Number.isSafeInteger(id) && id > 0))];
  if (!ids.length) return entradas;

  try {
    const { data, error } = await cliente.from('partido').select('id_partido,estado').in('id_partido', ids);
    if (error) throw error;
    const estados = new Map((data || []).map(p => [Number(p.id_partido), p.estado]));
    return entradas.map(e => ({ ...e, estado: estados.get(Number(e.id_partido)) ?? e.estado ?? null }));
  } catch (error) {
    // La actividad sigue disponible aunque no sea posible consultar su estado.
    console.warn('No se pudieron cargar los estados de los partidos:', error.message);
    return entradas;
  }
}

module.exports = { conEstadosPartido };
