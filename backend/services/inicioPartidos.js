const { obtenerCatalogo, fechaImportada } = require('./competiciones');

const CAMPOS_REFERENCIA = 'id_partido,id_competicion,temporada,ronda,jornada,fecha,estado';
const CAMPOS_PARTIDO = CAMPOS_REFERENCIA + ',id_equipo_local,id_equipo_visitante,goles_local,goles_visitante,penaltis_local,penaltis_visitante,' +
  'local:equipo!partido_id_equipo_local_fkey(id_equipo,nombre,logo_url),' +
  'visitante:equipo!partido_id_equipo_visitante_fkey(id_equipo,nombre,logo_url)';
const cacheGrupos = new WeakMap();

async function resultado(consulta) {
  const { data, error } = await consulta;
  if (error) throw error;
  return data;
}

// Se prioriza un partido en juego, el próximo de la semana o el último disputado.
async function referencia(db, filtrar, ahora = new Date()) {
  const fecha = ahora.toISOString().slice(0, 19);
  const [ultimo, proximo] = await Promise.all([
    resultado(filtrar(db.from('partido').select(CAMPOS_REFERENCIA)).in('estado', [1, 2])
      .order('fecha', { ascending: false, nullsFirst: false }).limit(1).maybeSingle()),
    resultado(filtrar(db.from('partido').select(CAMPOS_REFERENCIA)).in('estado', [0, 1])
      .gte('fecha', fecha).order('fecha').limit(1).maybeSingle())
  ]);
  if (ultimo?.estado === 1) return ultimo;
  if (proximo && (!ultimo || Date.parse(proximo.fecha + 'Z') - ahora.getTime() <= 7 * 86400000)) return proximo;
  return ultimo || proximo || null;
}

function filtrarRonda(consulta, ref) {
  if (ref.ronda != null) return consulta.eq('ronda', ref.ronda);
  if (ref.jornada != null) return consulta.is('ronda', null).eq('jornada', ref.jornada);
  return consulta.eq('id_partido', ref.id_partido);
}

async function enLotes(elementos, funcion, limite = 4) {
  const salida = [];
  for (let i = 0; i < elementos.length; i += limite) {
    salida.push(...await Promise.all(elementos.slice(i, i + limite).map(funcion)));
  }
  return salida;
}

async function obtenerInicio(db, preferenciasDb, idUsuario) {
  const [usuario, filas] = await Promise.all([
    resultado(preferenciasDb.from('usuario').select('id_equipo_favorito').eq('id_usuario', idUsuario).maybeSingle()),
    resultado(preferenciasDb.from('usuario_competicion_seguida').select('id_competicion')
      .eq('id_usuario', idUsuario).order('orden'))
  ]);
  const seguidas = (filas || []).map(f => f.id_competicion);
  const idFavorito = usuario?.id_equipo_favorito;
  return obtenerGrupos(db, idFavorito, seguidas);
}

async function obtenerGrupos(db, idFavorito, seguidas) {
  if (!idFavorito && !seguidas.length) return { favorito: null, seguidas, grupos: [] };
  // Solo se almacenan partidos públicos, nunca la identidad ni la sesión de una cuenta.
  let entradas = cacheGrupos.get(db);
  if (!entradas) { entradas = new Map(); cacheGrupos.set(db, entradas); }
  const clave = JSON.stringify([idFavorito || null, seguidas]);
  const anterior = entradas.get(clave);
  if (anterior && anterior.hasta > Date.now()) return anterior.promesa;
  if (entradas.size >= 24) entradas.delete(entradas.keys().next().value);
  const entrada = { hasta: Date.now() + 30000, promesa: consultarGrupos(db, idFavorito, seguidas) };
  entradas.set(clave, entrada);
  try { return await entrada.promesa; }
  catch (error) {
    if (entradas.get(clave) === entrada) entradas.delete(clave);
    throw error;
  }
}

async function consultarGrupos(db, idFavorito, seguidas) {
  if (!idFavorito && !seguidas.length) return { favorito: null, seguidas, grupos: [] };
  const catalogo = await obtenerCatalogo(db);
  const competiciones = new Map(catalogo.competiciones.map(c => [c.id_competicion, c]));
  const favorito = idFavorito
    ? await resultado(db.from('equipo').select('id_equipo,nombre,logo_url').eq('id_equipo', idFavorito).maybeSingle()) : null;
  const tareas = [
    ...(favorito ? [{ tipo: 'club', id: idFavorito, nombre: favorito.nombre, logo_url: favorito.logo_url }] : []),
    ...seguidas.map(id => ({ tipo: 'competicion', id, nombre: competiciones.get(id)?.nombre || 'Competición ' + id }))
  ];
  const grupos = await enLotes(tareas, async grupo => {
    const competicion = grupo.tipo === 'competicion' ? competiciones.get(grupo.id) : null;
    const temporadas = competicion?.temporadas || [];
    const temporada = temporadas.find(t => t.sincronizada_en)?.temporada ?? temporadas[0]?.temporada;
    const filtrar = grupo.tipo === 'club'
      ? q => q.or('id_equipo_local.eq.' + idFavorito + ',id_equipo_visitante.eq.' + idFavorito)
      : q => q.eq('id_competicion', grupo.id).eq('temporada', temporada);
    const ref = grupo.tipo === 'competicion' && temporada == null ? null : await referencia(db, filtrar);
    let partidos = [];
    if (ref) {
      let consulta = db.from('partido').select(CAMPOS_PARTIDO);
      if (grupo.tipo === 'club') consulta = consulta.eq('id_partido', ref.id_partido);
      else consulta = filtrarRonda(filtrar(consulta), ref);
      partidos = await resultado(consulta.order('fecha').order('id_partido').limit(60)) || [];
    }
    return { ...grupo, temporada: ref?.temporada ?? temporada ?? null, partidos };
  });
  const idPartidoFavorito = grupos.find(g => g.tipo === 'club')?.partidos[0]?.id_partido;
  const ids = [...new Set(grupos.flatMap(g => g.partidos.map(p => p.id_partido)))];
  const resumen = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const lote = await resultado(db.from('resumen_votos_partido').select('id_partido,suma_partido,votos_partido').in('id_partido', ids.slice(i, i + 100)));
    for (const fila of lote || []) resumen.set(fila.id_partido, fila);
  }
  for (const grupo of grupos) {
    const antes = grupo.partidos.length;
    if (grupo.tipo === 'competicion') grupo.partidos = grupo.partidos.filter(p => p.id_partido !== idPartidoFavorito);
    grupo.omitido = antes > grupo.partidos.length;
    grupo.partidos = grupo.partidos.map(p => {
      const votos = resumen.get(p.id_partido);
      const equipo = e => e && ({ ...e, logo: e.logo_url || 'https://media.api-sports.io/football/teams/' + e.id_equipo + '.png',
        logo_url: e.logo_url || 'https://media.api-sports.io/football/teams/' + e.id_equipo + '.png' });
      return { ...p, fecha: fechaImportada(p.fecha, p.id_competicion), local: equipo(p.local), visitante: equipo(p.visitante),
        competicion_nombre: competiciones.get(p.id_competicion)?.nombre || null,
        nota_media: Number(votos?.votos_partido) > 0 ? Number((Number(votos.suma_partido) / Number(votos.votos_partido)).toFixed(1)) : null };
    });
  }
  return { favorito, seguidas, grupos };
}

module.exports = { obtenerInicio, obtenerGrupos, referencia, filtrarRonda };
