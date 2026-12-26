const supabase = require('../config/supabaseClient');
const { aplicarAmbito, leerPaginado, claveRonda, etiquetaRonda } = require('../services/competiciones');
const { obtenerResumenJugadores } = require('../services/mediasJugadores');

function filtroRanking(valor, sinFiltro) {
  if (valor == null || valor === '' || valor === 'undefined' || valor === sinFiltro) return null;
  if (typeof valor !== 'string' || valor.length > 100) throw new Error('Filtro no válido');
  return valor.trim() || null;
}

function ranking(tipo) {
  return async (req, res) => {
    try {
      if (!req.ambito?.migrado) {
        return res.status(503).json({ exito: false, mensaje: 'La base de datos requiere la migración de rankings.' });
      }
      if (req.ambito.vacio) return res.json({ exito: true, datos: [], ...(tipo === 'jugadores' ? { equipos: [] } : {}) });
      let posicion, equipo;
      try {
        posicion = filtroRanking(req.query.posicion, 'Todas');
        equipo = filtroRanking(req.query.equipo, 'Todos');
      } catch {
        return res.status(400).json({ exito: false, mensaje: 'Los filtros no son válidos.' });
      }
      const { data, error } = await supabase.rpc('ranking_comunidad_v1', {
        p_tipo: tipo, p_competicion: req.ambito.competicion ?? null,
        p_temporada: req.ambito.temporada ?? null,
        p_posicion: tipo === 'jugadores' ? posicion : null,
        p_equipo: tipo === 'jugadores' ? equipo : null
      });
      if (error) throw error;
      return res.json({ exito: true, ...data });
    } catch (error) {
      console.error('No se pudo cargar el ranking:', error.code || error.message);
      return res.status(503).json({ exito: false, mensaje: 'No se pudo cargar el ranking.' });
    }
  };
}

const getMejoresJugadoresComunidad = ranking('jugadores');
const getMejoresArbitrosComunidad = ranking('arbitros');
const getMejoresPartidosComunidad = ranking('partidos');
const getMejoresEquiposComunidad = ranking('equipos');

/**
 * 5. ONCE IDEAL DE LA JORNADA (Formación 1-4-3-3 con los futbolistas mejor puntuados)
 */
const getOnceIdealJornada = async (req, res) => {
  try {
    const { jornada, ronda } = req.query;
    const columnas = 'id_partido,jornada,fecha,estado' + (req.ambito?.migrado ? ',ronda' : '');
    const partidos = await leerPaginado(supabase, 'partido', columnas, 'id_partido', q => aplicarAmbito(q, req.ambito));
    const rondas = new Map();
    for (const p of [...partidos].sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
      const clave = claveRonda(p);
      if (!rondas.has(clave)) rondas.set(clave, { valor: clave, etiqueta: etiquetaRonda(p) });
    }
    const rondasDisponibles = [...rondas.values()];
    const jornadasDisponibles = [...new Set(partidos.map(p => p.jornada).filter(j => j != null))].sort((a, b) => a - b);
    const ultima = [...partidos].filter(p => p.estado === 2 || p.estado === 1)
      .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))[0];
    const seleccion = ronda || (jornada != null ? claveRonda(partidos.find(p => Number(p.jornada) === Number(jornada)) || {})
      : ultima ? claveRonda(ultima) : rondasDisponibles[0]?.valor);
    if (ronda && !rondas.has(ronda)) return res.status(400).json({ exito: false, mensaje: 'La ronda no pertenece a esta competición.' });
    const partidosJornada = partidos.filter(p => claveRonda(p) === seleccion);
    const jornadaNum = partidosJornada[0]?.jornada ?? null;
    const idsPartidosJornada = partidosJornada.map(p => p.id_partido);

    if (idsPartidosJornada.length === 0) {
      return res.status(200).json({
        exito: true,
        jornada: jornadaNum,
        jornadasDisponibles,
        ronda: seleccion || null,
        rondasDisponibles,
        onceIdeal: [],
        mvp: null
      });
    }

    // 3. Diccionario de equipos
    const listaEquipos = await leerPaginado(supabase, 'equipo', 'id_equipo,nombre', 'id_equipo');
    const mapaEquipos = {};
    (listaEquipos || []).forEach(eq => {
      mapaEquipos[eq.id_equipo] = {
        nombre: eq.nombre,
        logo: `https://media.api-sports.io/football/teams/${eq.id_equipo}.png`
      };
    });

    // 4. Participaciones de los partidos de la jornada
    const participaciones = [];
    for (let i = 0; i < idsPartidosJornada.length; i += 100) {
      participaciones.push(...await leerPaginado(supabase, 'participacion', `
        id_participacion,
        id_partido,
        id_jugador,
        id_equipo,
        posicion_campo,
        jugador ( id_jugador, nombre, posicion )
      `, 'id_participacion', q => q.in('id_partido', idsPartidosJornada.slice(i, i + 100))));
    }

    if (!participaciones || participaciones.length === 0) {
      return res.status(200).json({
        exito: true,
        jornada: jornadaNum,
        jornadasDisponibles,
        ronda: seleccion || null,
        rondasDisponibles,
        onceIdeal: [],
        mvp: null
      });
    }

    const idsParticipaciones = participaciones.map(p => p.id_participacion);

    // 5. Resúmenes de votos por participación
    const resumenJugadores = await obtenerResumenJugadores(supabase, idsParticipaciones);

    // 6. Eventos de los partidos de esta jornada
    const eventos = [];
    for (let i = 0; i < idsPartidosJornada.length; i += 100) {
      eventos.push(...await leerPaginado(supabase, 'evento_partido', 'id_jugador,tipo_evento', 'id_evento',
        q => q.in('id_partido', idsPartidosJornada.slice(i, i + 100))));
    }

    const mapaEventos = {};
    (eventos || []).forEach(ev => {
      if (!ev.id_jugador) return;
      if (!mapaEventos[ev.id_jugador]) {
        mapaEventos[ev.id_jugador] = { goles: 0, asistencias: 0, amarillas: 0, rojas: 0 };
      }
      if (ev.tipo_evento === 'GOL') mapaEventos[ev.id_jugador].goles += 1;
      else if (ev.tipo_evento === 'ASISTENCIA') mapaEventos[ev.id_jugador].asistencias += 1;
      else if (ev.tipo_evento === 'TARJETA_AMARILLA') mapaEventos[ev.id_jugador].amarillas += 1;
      else if (ev.tipo_evento === 'TARJETA_ROJA') mapaEventos[ev.id_jugador].rojas += 1;
    });

    // 7. Agrupar notas por participacion
    const mapaVotos = Object.fromEntries(resumenJugadores);

    const normalizarLinea = (pos) => {
      const p = (pos || '').toLowerCase().trim();
      if (p === 'g' || p === 'gk' || p.includes('portero') || p.includes('goalkeeper') || p.includes('por')) return 'POR';
      if (p === 'd' || p === 'df' || p.includes('defensa') || p.includes('defender') || p.includes('def') || p.includes('lateral') || p.includes('central')) return 'DEF';
      if (p === 'm' || p === 'mc' || p.includes('medio') || p.includes('midfielder') || p.includes('centrocampista') || p.includes('pivote') || p.includes('interior')) return 'MED';
      if (p === 'f' || p === 'fw' || p === 'a' || p.includes('delantero') || p.includes('attacker') || p.includes('forward') || p.includes('extremo') || p.includes('punta')) return 'DEL';
      return 'MED';
    };

    // 8. Construir lista de candidatos
    const candidatos = [];
    const idsJugadoresVistos = new Set();

    participaciones.forEach(part => {
      const idJ = part.jugador?.id_jugador || part.id_jugador;
      if (!idJ || idsJugadoresVistos.has(idJ)) return;
      idsJugadoresVistos.add(idJ);

      const datosVoto = mapaVotos[part.id_participacion] || { suma: 0, count: 0 };
      const notaMedia = datosVoto.count > 0 ? parseFloat((datosVoto.suma / datosVoto.count).toFixed(2)) : 0;

      const posRaw = part.posicion_campo || part.jugador?.posicion || 'Attacker';
      const linea = normalizarLinea(posRaw);
      const ev = mapaEventos[idJ] || { goles: 0, asistencias: 0, amarillas: 0, rojas: 0 };
      const eqData = mapaEquipos[part.id_equipo] || { nombre: 'Club', logo: '' };

      candidatos.push({
        id_jugador: idJ,
        id_participacion: part.id_participacion,
        nombre: part.jugador?.nombre || 'Jugador',
        posicion: posRaw,
        linea: linea,
        id_equipo: part.id_equipo,
        equipo: eqData.nombre,
        equipo_logo: eqData.logo,
        notaMedia: notaMedia,
        votos: datosVoto.count,
        goles: ev.goles,
        asistencias: ev.asistencias,
        amarillas: ev.amarillas,
        rojas: ev.rojas
      });
    });

    // Ordenar: 1º Nota media desc, 2º Votos desc, 3º Goles/asistencias desc
    candidatos.sort((a, b) => {
      if (b.notaMedia !== a.notaMedia) return b.notaMedia - a.notaMedia;
      if (b.votos !== a.votos) return b.votos - a.votos;
      return (b.goles + b.asistencias) - (a.goles + a.asistencias);
    });

    // 9. Seleccionar 1 POR, 4 DEF, 3 MED, 3 DEL
    const porteros   = candidatos.filter(c => c.linea === 'POR');
    const defensas   = candidatos.filter(c => c.linea === 'DEF');
    const medios     = candidatos.filter(c => c.linea === 'MED');
    const delanteros = candidatos.filter(c => c.linea === 'DEL');

    const topPor = porteros.slice(0, 1);
    const topDef = defensas.slice(0, 4);
    const topMed = medios.slice(0, 3);
    const topDel = delanteros.slice(0, 3);

    const coordenadasDefensas = [
      { posX: 18, posY: 70, posLabel: 'LI' },
      { posX: 39, posY: 73, posLabel: 'DFC' },
      { posX: 61, posY: 73, posLabel: 'DFC' },
      { posX: 82, posY: 70, posLabel: 'LD' }
    ];

    const coordenadasMedios = [
      { posX: 26, posY: 48, posLabel: 'MC' },
      { posX: 50, posY: 52, posLabel: 'MCD' },
      { posX: 74, posY: 48, posLabel: 'MC' }
    ];

    const coordenadasDelanteros = [
      { posX: 22, posY: 24, posLabel: 'EI' },
      { posX: 50, posY: 18, posLabel: 'DC' },
      { posX: 78, posY: 24, posLabel: 'ED' }
    ];

    const onceFinal = [];

    // Portero
    topPor.forEach(p => onceFinal.push({ ...p, posX: 50, posY: 88, posLabel: 'POR' }));

    // Defensas
    topDef.forEach((d, idx) => {
      const coords = coordenadasDefensas[idx] || { posX: 20 + idx * 20, posY: 70, posLabel: 'DEF' };
      onceFinal.push({ ...d, ...coords });
    });

    // Medios
    topMed.forEach((m, idx) => {
      const coords = coordenadasMedios[idx] || { posX: 25 + idx * 25, posY: 48, posLabel: 'MED' };
      onceFinal.push({ ...m, ...coords });
    });

    // Delanteros
    topDel.forEach((f, idx) => {
      const coords = coordenadasDelanteros[idx] || { posX: 25 + idx * 25, posY: 22, posLabel: 'DEL' };
      onceFinal.push({ ...f, ...coords });
    });

    // Determinar MVP de la jornada
    let mvp = null;
    let maxNota = 0;
    onceFinal.forEach(j => {
      if (j.notaMedia > maxNota) {
        maxNota = j.notaMedia;
        mvp = j;
      }
    });

    if (mvp && maxNota > 0) {
      onceFinal.forEach(j => {
        j.esMvp = (j.id_jugador === mvp.id_jugador);
      });
    }

    return res.status(200).json({
      exito: true,
      jornada: jornadaNum,
      jornadasDisponibles,
        ronda: seleccion || null,
        rondasDisponibles,
      onceIdeal: onceFinal,
      mvp: mvp ? { id_jugador: mvp.id_jugador, nombre: mvp.nombre, notaMedia: mvp.notaMedia, equipo: mvp.equipo } : null
    });

  } catch (error) {
    console.error(" Error al generar el 11 Ideal:", error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

module.exports = {
  getMejoresJugadoresComunidad,
  getMejoresArbitrosComunidad,
  getMejoresPartidosComunidad,
  getMejoresEquiposComunidad,
  getOnceIdealJornada
};
