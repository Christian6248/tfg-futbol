const supabase = require('../config/supabaseClient');
const { aplicarAmbito, leerPaginado, claveRonda, etiquetaRonda } = require('../services/competiciones');

/**
 * Helper para paginar y traer TODOS los registros sin el límite de 1000 filas de PostgREST
 */
const fetchAllRows = async (tableName, selectQuery, orderCol = null, preparar = q => q) => {
  let allRows = [];
  let from = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    let query = supabase
      .from(tableName)
      .select(selectQuery)
      .range(from, from + pageSize - 1);

    query = preparar(query);
    if (orderCol) {
      query = query.order(orderCol, { ascending: true });
    }

    const { data, error } = await query;
    if (error) throw error;

    if (!data || data.length === 0) {
      hasMore = false;
    } else {
      allRows = allRows.concat(data);
      if (data.length < pageSize) {
        hasMore = false;
      } else {
        from += pageSize;
      }
    }
  }
  return allRows;
};

/**
 * 1. TOP 20: Mejores Jugadores de la Comunidad
 * Soporta filtros opcionales por URL: ?posicion=Attacker&equipo=Osasuna
 */
const getMejoresJugadoresComunidad = async (req, res) => {
  try {
    const { posicion, equipo } = req.query;
    console.log(`-> GET /api/estadisticas-comunidad/jugadores | Filtros: posicion=${posicion || 'Todas'}, equipo=${equipo || 'Todos'}`);

    // 1. Diccionario de EQUIPOS (id_equipo -> nombre)
    const listaEquipos = await leerPaginado(supabase, 'equipo', 'id_equipo,nombre', 'id_equipo');
    const mapaEquipos = {};
    listaEquipos.forEach(eq => mapaEquipos[eq.id_equipo] = eq.nombre);

    // 2. Diccionario de JUGADORES (id_jugador -> { nombre, posicion })
    const listaJugadores = await fetchAllRows('jugador', 'id_jugador, nombre, posicion', 'id_jugador');
    const mapaJugadoresDB = {};
    listaJugadores.forEach(j => mapaJugadoresDB[j.id_jugador] = j);

    // 3. Mapa de PARTICIPACIONES planas sin limites artificiales
    const relacion = req.ambito?.migrado ? ',partido:partido!inner(id_competicion,temporada)' : '';
    const participaciones = await fetchAllRows('participacion',
      'id_participacion, id_partido, id_jugador, posicion_campo, id_equipo' + relacion,
      'id_participacion', q => aplicarAmbito(q, req.ambito, 'partido'));
    const mapaParticipaciones = {};
    participaciones.forEach(p => mapaParticipaciones[p.id_participacion] = p);

    // 4. VOTOS crudos completos
    const relacionVotos = req.ambito?.migrado ? ',participacion:participacion!inner(partido:partido!inner(id_competicion,temporada))' : '';
    const votos = await fetchAllRows('votacion_jugador', 'id_participacion, nota' + relacionVotos,
      'id_voto', q => aplicarAmbito(q, req.ambito, 'participacion.partido'));

    const mapeoRanking = {};
    const filtrarEquipo = equipo && equipo !== 'undefined' && equipo !== '' && equipo !== 'Todos';
    const filtrarPosicion = posicion && posicion !== 'undefined' && posicion !== '' && posicion !== 'Todas';

    const coincidePosicion = (filtro, posReal) => {
      if (!filtro || filtro === 'Todas' || filtro === 'undefined' || filtro === '') return true;
      if (!posReal || posReal === 'Unknown') return false;

      const f = filtro.toLowerCase().trim();
      const r = posReal.toLowerCase().trim();

      if (f === r) return true;

      // Porteros
      if ((f.includes('goal') || f === 'g' || f === 'gk' || f.includes('porter')) &&
          (r.includes('goal') || r === 'g' || r === 'gk' || r.includes('porter'))) {
        return true;
      }

      // Defensas
      if ((f.includes('def') || f === 'd') &&
          (r.includes('def') || r === 'd')) {
        return true;
      }

      // Centrocampistas
      if ((f.includes('mid') || f === 'm' || f.includes('medio') || f.includes('centro')) &&
          (r.includes('mid') || r === 'm' || r.includes('medio') || r.includes('centro'))) {
        return true;
      }

      // Delanteros
      if ((f.includes('att') || f.includes('for') || f === 'f' || f === 'a' || f.includes('delant')) &&
          (r.includes('att') || r.includes('for') || r === 'f' || r === 'a' || r.includes('delant'))) {
        return true;
      }

      return false;
    };

    const formatearPosicionVisual = (pos) => {
      if (!pos || pos === 'Unknown') return 'Futbolista';
      const p = pos.toUpperCase();
      if (p.includes('GOAL') || p === 'G' || p === 'GK') return 'Portero';
      if (p.includes('DEF') || p === 'D') return 'Defensa';
      if (p.includes('MID') || p === 'M') return 'Centrocampista';
      if (p.includes('ATT') || p.includes('FOR') || p === 'F' || p === 'A') return 'Delantero';
      return pos;
    };

    // 5. Cruce manual basado en el id_equipo real de la participacion
    votos.forEach(v => {
      if (v.nota == null || !v.id_participacion) return;

      const part = mapaParticipaciones[v.id_participacion];
      if (!part) return;

      const jug = mapaJugadoresDB[part.id_jugador];
      if (!jug) return;

      const nombreEquipoReal = mapaEquipos[part.id_equipo] || 'Equipo Desconocido';
      
      const posJugador = (part.posicion_campo || jug.posicion || 'Unknown').trim();
      const idJugador = part.id_jugador;

      if (filtrarEquipo) {
        const eqBusqueda = equipo.toLowerCase().trim();
        if (!nombreEquipoReal.toLowerCase().includes(eqBusqueda)) return;
      }

      if (filtrarPosicion) {
        if (!coincidePosicion(posicion, posJugador)) return;
      }

      if (!mapeoRanking[idJugador]) {
        mapeoRanking[idJugador] = {
          id_jugador: idJugador,
          nombre: jug.nombre,
          posicion: formatearPosicionVisual(posJugador),
          equipo: nombreEquipoReal,
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapeoRanking[idJugador].sumaNotas += Number(v.nota);
      mapeoRanking[idJugador].totalVotos += 1;
    });

    // Filtro de umbral: Solo entran al ranking jugadores con al menos 3 votos para evitar anomalías estadísticas
    const ranking = Object.values(mapeoRanking)
      .filter(j => j.totalVotos >= 3)
      .map(j => ({
        id_jugador: j.id_jugador,
        nombre: j.nombre,
        posicion: j.posicion,
        equipo: j.equipo,
        notaMedia: parseFloat((j.sumaNotas / j.totalVotos).toFixed(2)),
        votosEmitidos: j.totalVotos
      }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    
    // Obtenemos todos los nombres de los equipos ordenados de la A a la Z
    const equiposParaFiltro = Object.values(mapaEquipos).sort((a, b) => a.localeCompare(b));

    return res.status(200).json({ 
      exito: true, 
      datos: top20,
      equipos: equiposParaFiltro 
    });

  } catch (error) {
    console.error("❌ Error grave en filtro relacional:", error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

/**
 * 2. TOP 20: Mejores Árbitros de la Comunidad
 */
const getMejoresArbitrosComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/arbitros`);

    const votosPartido = await fetchAllRows('votacion_partido', `
      nota_arbitro,
      partido: id_partido!inner (
        arbitro: id_arbitro ( id_arbitro, nombre )
      )
    `, 'id_voto_partido', q => aplicarAmbito(q, req.ambito, 'partido'));

    const mapaArbitros = {};

    votosPartido.forEach(v => {
      const arb = v.partido?.arbitro;
      if (!arb || v.nota_arbitro == null) return;

      const idArbitro = arb.id_arbitro;

      if (!mapaArbitros[idArbitro]) {
        mapaArbitros[idArbitro] = {
          id_arbitro: idArbitro,
          nombre: arb.nombre,
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapaArbitros[idArbitro].sumaNotas += v.nota_arbitro;
      mapaArbitros[idArbitro].totalVotos += 1;
    });

    const ranking = Object.values(mapaArbitros).map(a => ({
      id_arbitro: a.id_arbitro,
      nombre: a.nombre,
      notaMedia: a.totalVotos > 0 ? parseFloat((a.sumaNotas / a.totalVotos).toFixed(2)) : 0,
      votosEmitidos: a.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });
  } catch (error) {
    console.error(" Error en ranking árbitros:", error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

/**
 * 3. TOP 20: Mejores Partidos (Mayor espectáculo general)
 */
const getMejoresPartidosComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/partidos`);

    const votosPartido = await fetchAllRows('votacion_partido', `
      nota_partido,
      partido: id_partido!inner (
        id_partido,
        jornada,
        ${req.ambito?.migrado ? 'ronda,' : ''}
        goles_local,
        goles_visitante,
        local: id_equipo_local ( nombre ),
        visitante: id_equipo_visitante ( nombre )
      )
    `, 'id_voto_partido', q => aplicarAmbito(q, req.ambito, 'partido'));

    const mapaPartidos = {};

    votosPartido.forEach(v => {
      const part = v.partido;
      if (!part || v.nota_partido == null) return;

      const idPartido = part.id_partido;

      if (!mapaPartidos[idPartido]) {
        mapaPartidos[idPartido] = {
          id_partido: idPartido,
          jornada: part.jornada,
          ronda: part.ronda || null,
          equipo_local: part.local?.nombre || 'Local',
          equipo_visitante: part.visitante?.nombre || 'Visitante',
          resultado: `${part.goles_local} - ${part.goles_visitante}`,
          sumaNotas: 0,
          totalVotos: 0
        };
      }

      mapaPartidos[idPartido].sumaNotas += v.nota_partido;
      mapaPartidos[idPartido].totalVotos += 1;
    });

    const ranking = Object.values(mapaPartidos).map(p => ({
      id_partido: p.id_partido,
      jornada: p.jornada,
      ronda: p.ronda,
      partido: `${p.equipo_local} vs ${p.equipo_visitante}`,
      resultado: p.resultado,
      notaMedia: p.totalVotos > 0 ? parseFloat((p.sumaNotas / p.totalVotos).toFixed(2)) : 0,
      votosEmitidos: p.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });
  } catch (error) {
    console.error(" Error en ranking partidos:", error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

/**
 * 4. TOP 20: Mejores Equipos (Calculado según la nota media de sus partidos)
 */
const getMejoresEquiposComunidad = async (req, res) => {
  try {
    console.log(`-> GET /api/estadisticas-comunidad/equipos`);

    const votosPartido = await fetchAllRows('votacion_partido', `
      nota_partido,
      partido: id_partido!inner (
        local: id_equipo_local ( id_equipo, nombre, logo_url ),
        visitante: id_equipo_visitante ( id_equipo, nombre, logo_url )
      )
    `, 'id_voto_partido', q => aplicarAmbito(q, req.ambito, 'partido'));

    const mapaEquipos = {};

    votosPartido.forEach(v => {
      const part = v.partido;
      if (!part || v.nota_partido == null) return;

      [part.local, part.visitante].forEach(eq => {
        if (!eq) return;
        const idEquipo = eq.id_equipo;

        if (!mapaEquipos[idEquipo]) {
          mapaEquipos[idEquipo] = {
            id_equipo: idEquipo,
            nombre: eq.nombre,
            logo_url: eq.logo_url,
            sumaNotas: 0,
            totalVotos: 0
          };
        }

        mapaEquipos[idEquipo].sumaNotas += v.nota_partido;
        mapaEquipos[idEquipo].totalVotos += 1;
      });
    });

    const ranking = Object.values(mapaEquipos).map(e => ({
      id_equipo: e.id_equipo,
      nombre: e.nombre,
      logo_url: e.logo_url,
      notaMedia: e.totalVotos > 0 ? parseFloat((e.sumaNotas / e.totalVotos).toFixed(2)) : 0,
      votosEmitidos: e.totalVotos
    }));

    const top20 = ranking.sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 20);
    return res.status(200).json({ exito: true, datos: top20 });
  } catch (error) {
    console.error(" Error en ranking equipos:", error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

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

    // 5. Votos de las participaciones (recuperados en bloques para superar el límite de 1000 filas de Supabase)
    let votos = [];
    const chunkSize = 50;
    for (let i = 0; i < idsParticipaciones.length; i += chunkSize) {
      const chunk = idsParticipaciones.slice(i, i + chunkSize);
      votos.push(...await leerPaginado(supabase, 'votacion_jugador', 'id_participacion,nota', 'id_voto',
        q => q.in('id_participacion', chunk)));
    }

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
    const mapaVotos = {};
    (votos || []).forEach(v => {
      if (v.nota == null || !v.id_participacion) return;
      if (!mapaVotos[v.id_participacion]) {
        mapaVotos[v.id_participacion] = { suma: 0, count: 0 };
      }
      mapaVotos[v.id_participacion].suma += Number(v.nota);
      mapaVotos[v.id_participacion].count += 1;
    });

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
