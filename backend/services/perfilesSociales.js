const { leerPaginado } = require('./competiciones');

const CAMPOS = 'id_usuario,nickname,id_equipo_favorito';

function escaparBusqueda(texto) {
  return texto.replace(/[\\%_]/g, '\\$&');
}

async function seguidosDe(db, id) {
  const filas = await leerPaginado(db, 'seguimiento', 'id_seguido', 'id_seguido', q => q.eq('id_seguidor', id));
  return new Set(filas.map(f => f.id_seguido));
}

async function decorarPerfiles(db, perfiles, seguidos = new Set(), favorito = null) {
  const ids = [...new Set(perfiles.map(p => p.id_equipo_favorito).filter(Boolean))];
  const clubes = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db.from('equipo').select('id_equipo,nombre,logo_url').in('id_equipo', ids.slice(i, i + 100));
    if (error) throw error;
    for (const e of data || []) clubes.set(e.id_equipo, e);
  }
  return perfiles.map(p => ({ ...p, siguiendo: seguidos.has(p.id_usuario),
    mismo_club: favorito != null && p.id_equipo_favorito === favorito,
    club: clubes.get(p.id_equipo_favorito) || null }));
}

module.exports = { CAMPOS, escaparBusqueda, seguidosDe, decorarPerfiles };
