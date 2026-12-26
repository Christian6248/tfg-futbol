const db = require('../config/supabaseClient');
const { resumenNotas, resultadoPartido, clasificacionPorJornada, compararVotos, redondear } = require('./calculosAnalitica');
const { aplicarAmbito, etiquetaRonda } = require('./competiciones');

const CAMPOS_PARTIDO = '*';
const CAMPOS_CLASIFICACION = 'id_partido,id_equipo_local,id_equipo_visitante,jornada,ronda,fecha,goles_local,goles_visitante';
const CAMPOS_EVENTO = 'id_evento,id_partido,id_jugador,tipo_evento,minuto';
const TIPOS_EVENTO = new Set(['GOL', 'GOL_PROPIA', 'ASISTENCIA', 'TARJETA_AMARILLA', 'TARJETA_ROJA']);

// Las respuestas de la API de datos están paginadas. El orden por clave evita saltos entre páginas.
async function leer(tabla, campos, clave, ajustar = q => q, cliente = db) {
  const filas = [];
  for (let inicio = 0; ; inicio += 1000) {
    const { data, error } = await ajustar(cliente.from(tabla).select(campos)).order(clave).range(inicio, inicio + 999);
    if (error) throw error;
    filas.push(...(data || []));
    if (!data || data.length < 1000) return filas;
    if (filas.length >= 200000) throw new Error('El conjunto supera el límite de lectura de analítica.');
  }
}

async function porIds(tabla, campos, clave, campoFiltro, ids, ajustar = q => q) {
  const unicos = [...new Set(ids.filter(id => id != null))];
  const filas = [];
  for (let i = 0; i < unicos.length; i += 150) {
    const grupo = unicos.slice(i, i + 150);
    filas.push(...await leer(tabla, campos, clave, q => ajustar(q.in(campoFiltro, grupo))));
  }
  return filas;
}

function agrupar(filas, clave) {
  const grupos = new Map();
  for (const fila of filas) {
    const id = fila[clave];
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push(fila);
  }
  return grupos;
}

async function mapaNombres(tabla, clave, ids) {
  const filas = await porIds(tabla, clave + ',nombre', clave, clave, ids);
  return Object.fromEntries(filas.map(f => [f[clave], f.nombre]));
}

async function equipo(id, ambito) {
  const ficha = await leer('equipo', 'id_equipo,nombre', 'id_equipo', q => q.eq('id_equipo', id));
  if (!ficha.length) return null;
  const partidos = await leer('partido', CAMPOS_CLASIFICACION, 'id_partido',
    q => aplicarAmbito(q.or('id_equipo_local.eq.' + id + ',id_equipo_visitante.eq.' + id), ambito));
  const votos = await porIds('resumen_votos_partido', 'id_partido,suma_partido,votos_partido', 'id_partido',
    'id_partido', partidos.map(p => p.id_partido));
  const votosMap = agrupar(votos, 'id_partido');
  const resultados = partidos.map(p => resultadoPartido(p, id)).filter(Boolean)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id_partido - b.id_partido);
  resultados.forEach(p => {
    const resumen = votosMap.get(p.id_partido)?.[0];
    p.nota = Number(resumen?.votos_partido) > 0 ? redondear(Number(resumen.suma_partido) / Number(resumen.votos_partido)) : null;
  });
  const balance = [true, false].map(local => {
    const grupo = resultados.filter(p => p.local === local);
    const notas = grupo.filter(p => p.nota != null).map(p => p.nota);
    return { local, partidos: grupo.length, victorias: grupo.filter(p => p.resultado === 'V').length,
      empates: grupo.filter(p => p.resultado === 'E').length, derrotas: grupo.filter(p => p.resultado === 'D').length,
      favor: grupo.reduce((s, p) => s + p.favor, 0), contra: grupo.reduce((s, p) => s + p.contra, 0),
      nota: resumenNotas(notas).media, partidosConNota: notas.length,
      puntos: grupo.reduce((s, p) => s + p.puntos, 0) };
  });
  const partidosMap = new Map(partidos.map(p => [p.id_partido, p]));
  const forma = resultados.map((p, i) => ({ jornada: p.jornada, fecha: p.fecha,
    etiqueta: etiquetaRonda(partidosMap.get(p.id_partido)),
    puntos: resultados.slice(Math.max(0, i - 4), i + 1).reduce((s, r) => s + r.puntos, 0),
    partidos: Math.min(5, i + 1) }));
  let clasificacion = null;
  const { count, error } = await aplicarAmbito(db.from('partido').select('id_partido', { count: 'exact', head: true }), ambito);
  if (error) throw error;
  if (count && count <= 2000) {
    const todos = await leer('partido', CAMPOS_CLASIFICACION, 'id_partido', q => aplicarAmbito(q, ambito));
    const ids = todos.flatMap(p => [p.id_equipo_local, p.id_equipo_visitante]);
    const nombres = await mapaNombres('equipo', 'id_equipo', ids);
    clasificacion = clasificacionPorJornada(todos, id, nombres);
  }
  return { resultados, balance, forma, clasificacion };
}

async function jugador(id, ambito) {
  const ficha = await leer('jugador', 'id_jugador,nombre,posicion', 'id_jugador', q => q.eq('id_jugador', id));
  if (!ficha.length) return null;
  const relacion = ambito?.migrado ? ',partido:partido!inner(id_partido)' : '';
  const partes = await leer('participacion', 'id_participacion,id_partido,id_equipo' + relacion, 'id_participacion',
    q => aplicarAmbito(q.eq('id_jugador', id), ambito, 'partido'));
  const [votos, partidos, eventos] = await Promise.all([
    porIds('votacion_jugador', 'id_voto,id_participacion,nota', 'id_voto', 'id_participacion', partes.map(p => p.id_participacion)),
    porIds('partido', CAMPOS_PARTIDO, 'id_partido', 'id_partido', partes.map(p => p.id_partido)),
    porIds('evento_partido', CAMPOS_EVENTO, 'id_evento', 'id_partido', partes.map(p => p.id_partido))
  ]);
  const votosPorParte = agrupar(votos, 'id_participacion');
  const eventosPorPartido = agrupar(eventos.filter(e => TIPOS_EVENTO.has(e.tipo_evento)), 'id_partido');
  const partidosMap = new Map(partidos.map(p => [p.id_partido, p]));
  const conGol = [], sinGol = [], conAsistencia = [], sinAsistencia = [];
  let goles = 0, asistencias = 0, amarillas = 0, rojas = 0, verificados = 0;
  const eventosVerificados = { goles: 0, asistencias: 0, tarjetas: 0 };
  for (const parte of partes) {
    const ev = (eventosPorPartido.get(parte.id_partido) || []);
    const propios = ev.filter(e => e.id_jugador === id);
    goles += propios.filter(e => e.tipo_evento === 'GOL').length;
    asistencias += propios.filter(e => e.tipo_evento === 'ASISTENCIA').length;
    amarillas += propios.filter(e => e.tipo_evento === 'TARJETA_AMARILLA').length;
    rojas += propios.filter(e => e.tipo_evento === 'TARJETA_ROJA').length;
    const p = partidosMap.get(parte.id_partido);
    if (!p || (!ev.length && p.estado_detalles?.eventos !== 'importado') || p.goles_local == null || p.goles_visitante == null ||
        ev.filter(e => e.tipo_evento === 'GOL' || e.tipo_evento === 'GOL_PROPIA').length !== Number(p.goles_local) + Number(p.goles_visitante)) continue;
    verificados++;
    eventosVerificados.goles += propios.filter(e => e.tipo_evento === 'GOL').length;
    eventosVerificados.asistencias += propios.filter(e => e.tipo_evento === 'ASISTENCIA').length;
    eventosVerificados.tarjetas += propios.filter(e => e.tipo_evento === 'TARJETA_AMARILLA' || e.tipo_evento === 'TARJETA_ROJA').length;
    const media = resumenNotas((votosPorParte.get(parte.id_participacion) || []).map(v => v.nota)).media;
    if (media == null) continue;
    (propios.some(e => e.tipo_evento === 'GOL') ? conGol : sinGol).push(media);
    (propios.some(e => e.tipo_evento === 'ASISTENCIA') ? conAsistencia : sinAsistencia).push(media);
  }
  return { ...ficha[0], participaciones: new Set(partes.map(p => p.id_partido)).size,
    notas: resumenNotas(votos.map(v => v.nota)), eventos: { goles, asistencias, amarillas, rojas, partidosVerificados: verificados },
    eventosVerificados,
    conGol: resumenNotas(conGol), sinGol: resumenNotas(sinGol),
    conAsistencia: resumenNotas(conAsistencia), sinAsistencia: resumenNotas(sinAsistencia) };
}

async function partido(id) {
  const partidos = await leer('partido', CAMPOS_PARTIDO, 'id_partido', q => q.eq('id_partido', id));
  if (!partidos.length) return null;
  const [partes, eventos, votos] = await Promise.all([
    leer('participacion', 'id_participacion,id_jugador,id_equipo,titular,posicion_campo,grid', 'id_participacion', q => q.eq('id_partido', id)),
    leer('evento_partido', CAMPOS_EVENTO, 'id_evento', q => q.eq('id_partido', id)),
    leer('votacion_partido', 'id_voto_partido,nota_partido,nota_arbitro', 'id_voto_partido', q => q.eq('id_partido', id))
  ]);
  const [votosJugador, nombres, equipos] = await Promise.all([
    porIds('votacion_jugador', 'id_voto,id_participacion,nota', 'id_voto', 'id_participacion', partes.map(p => p.id_participacion)),
    mapaNombres('jugador', 'id_jugador', [...partes.map(p => p.id_jugador), ...eventos.map(e => e.id_jugador)]),
    mapaNombres('equipo', 'id_equipo', [partidos[0].id_equipo_local, partidos[0].id_equipo_visitante])
  ]);
  const notasPorParte = agrupar(votosJugador, 'id_participacion');
  const p = partidos[0];
  const equiposPorJugador = new Map();
  for (const parte of partes) {
    const equiposJugador = equiposPorJugador.get(parte.id_jugador) || new Set();
    equiposJugador.add(parte.id_equipo);
    equiposPorJugador.set(parte.id_jugador, equiposJugador);
  }
  return { id_partido: id, local: p.id_equipo_local, visitante: p.id_equipo_visitante, equipos,
    notas: resumenNotas(votos.map(v => v.nota_partido)), arbitro: resumenNotas(votos.map(v => v.nota_arbitro)),
    eventos: eventos.filter(e => TIPOS_EVENTO.has(e.tipo_evento)).sort((a, b) => a.minuto - b.minuto)
      .map(e => {
        const equiposJugador = equiposPorJugador.get(e.id_jugador);
        return { minuto: e.minuto, tipo: e.tipo_evento, nombre: nombres[e.id_jugador] || 'Jugador',
          id_equipo: equiposJugador?.size === 1 ? [...equiposJugador][0] : null };
      }),
    marcadorEventos: eventos.filter(e => e.tipo_evento === 'GOL' || e.tipo_evento === 'GOL_PROPIA').length,
    golesEsperados: p.goles_local == null || p.goles_visitante == null ? null : Number(p.goles_local) + Number(p.goles_visitante),
    jugadores: partes.filter(x => x.titular).map(x => ({ ...x, nombre: nombres[x.id_jugador] || 'Jugador',
      notas: resumenNotas((notasPorParte.get(x.id_participacion) || []).map(v => v.nota)) })) };
}

async function comunidad() {
  const { data: partidos, error } = await db.from('partido').select(CAMPOS_PARTIDO).order('fecha', { ascending: false })
    .order('id_partido', { ascending: false }).limit(1000);
  if (error) throw error;
  const ids = partidos.map(p => p.id_partido);
  const [votos, eventos, equipos, arbitros] = await Promise.all([
    porIds('votacion_partido', 'id_voto_partido,id_partido,nota_partido,nota_arbitro', 'id_voto_partido', 'id_partido', ids),
    porIds('evento_partido', CAMPOS_EVENTO, 'id_evento', 'id_partido', ids),
    mapaNombres('equipo', 'id_equipo', partidos.flatMap(p => [p.id_equipo_local, p.id_equipo_visitante])),
    mapaNombres('arbitro', 'id_arbitro', partidos.map(p => p.id_arbitro))
  ]);
  const votosMap = agrupar(votos, 'id_partido'), eventosMap = agrupar(eventos, 'id_partido');
  const polemicos = [], porArbitro = new Map();
  for (const p of partidos) {
    const vs = votosMap.get(p.id_partido) || [];
    const notas = resumenNotas(vs.map(v => v.nota_partido));
    if (notas.cantidad >= 3) polemicos.push({ id_partido: p.id_partido,
      nombre: (equipos[p.id_equipo_local] || 'Local') + ' · ' + (equipos[p.id_equipo_visitante] || 'Visitante'),
      media: notas.media, desviacion: notas.desviacion, cantidad: notas.cantidad });
    if (p.id_arbitro == null) continue;
    const a = porArbitro.get(p.id_arbitro) || { id: p.id_arbitro, nombre: arbitros[p.id_arbitro],
      partidos: 0, tarjetas: 0, partidosConEventos: 0, notas: [] };
    a.partidos++;
    a.notas.push(...vs.map(v => v.nota_arbitro));
    const ev = (eventosMap.get(p.id_partido) || []).filter(e => TIPOS_EVENTO.has(e.tipo_evento));
    const goles = ev.filter(e => e.tipo_evento === 'GOL' || e.tipo_evento === 'GOL_PROPIA').length;
    if (ev.length && p.goles_local != null && p.goles_visitante != null && goles === Number(p.goles_local) + Number(p.goles_visitante)) {
      a.partidosConEventos++;
      a.tarjetas += ev.filter(e => e.tipo_evento === 'TARJETA_AMARILLA' || e.tipo_evento === 'TARJETA_ROJA').length;
    }
    porArbitro.set(p.id_arbitro, a);
  }
  return { muestraPartidos: partidos.length,
    polemicos: polemicos.sort((a, b) => b.desviacion - a.desviacion || b.cantidad - a.cantidad).slice(0, 5),
    arbitros: [...porArbitro.values()].map(a => ({ id: a.id, nombre: a.nombre, partidos: a.partidos,
      partidosConEventos: a.partidosConEventos, tarjetasPorPartido: a.partidosConEventos ? redondear(a.tarjetas / a.partidosConEventos) : null,
      notas: resumenNotas(a.notas) })).filter(a => a.partidosConEventos >= 3 && a.notas.cantidad >= 3)
      .sort((a, b) => b.partidos - a.partidos).slice(0, 8) };
}

async function perfil(idUsuario, clienteAutenticado) {
  const [propiosJ, propiosP] = await Promise.all([
    leer('votacion_jugador', 'id_voto,id_participacion,nota', 'id_voto', q => q.eq('id_usuario', idUsuario), clienteAutenticado),
    leer('votacion_partido', 'id_voto_partido,id_partido,nota_partido,nota_arbitro', 'id_voto_partido', q => q.eq('id_usuario', idUsuario), clienteAutenticado)
  ]);
  const [otrosJ, otrosP] = await Promise.all([
    porIds('votacion_jugador', 'id_voto,id_participacion,nota', 'id_voto', 'id_participacion',
      propiosJ.map(v => v.id_participacion), q => q.neq('id_usuario', idUsuario)),
    porIds('votacion_partido', 'id_voto_partido,id_partido,nota_partido,nota_arbitro', 'id_voto_partido', 'id_partido',
      propiosP.map(v => v.id_partido), q => q.neq('id_usuario', idUsuario))
  ]);
  const j = v => ({ clave: v.id_participacion, nota: v.nota });
  const p = campo => v => ({ clave: v.id_partido, nota: v[campo] });
  return { jugadores: compararVotos(propiosJ.map(j), otrosJ.map(j)),
    partidos: compararVotos(propiosP.map(p('nota_partido')), otrosP.map(p('nota_partido'))),
    arbitros: compararVotos(propiosP.map(p('nota_arbitro')), otrosP.map(p('nota_arbitro'))) };
}

async function buscarJugadores(texto) {
  const { data, error } = await db.from('jugador').select('id_jugador,nombre,posicion')
    .ilike('nombre', '%' + texto + '%').order('nombre').limit(20);
  if (error) throw error;
  return data || [];
}

module.exports = { equipo, jugador, partido, comunidad, perfil, buscarJugadores };
