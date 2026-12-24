const supabase = require('../config/supabaseClient');
const { aplicarAmbito, leerPaginado, fechaImportada } = require('../services/competiciones');

// Función para obtener todos los partidos con Nombres y Escudos Reales
const obtenerPartidos = async (req, res) => {
    try {
        console.log(" -> Petición recibida: GET /api/partidos | Generando escudos dinámicos");

        const partidos = await leerPaginado(supabase, 'partido', '*, votacion_partido (nota_partido)',
            'id_partido', q => aplicarAmbito(q, req.ambito));
        const ids = [...new Set(partidos.flatMap(p => [p.id_equipo_local, p.id_equipo_visitante]).filter(Boolean))];
        const listaEquipos = [];
        for (let i = 0; i < ids.length; i += 200) {
            const { data, error } = await supabase.from('equipo').select('id_equipo, nombre, logo_url').in('id_equipo', ids.slice(i, i + 200));
            if (error) throw error;
            listaEquipos.push(...(data || []));
        }

        const mapaEquipos = {};
        listaEquipos.forEach(eq => {
            const urlEscudoApi = eq.logo_url || `https://media.api-sports.io/football/teams/${eq.id_equipo}.png`;

            mapaEquipos[eq.id_equipo] = {
                nombre: eq.nombre,
                logo: urlEscudoApi
            };
        });

        partidos.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id_partido - b.id_partido);

        const partidosEnriquecidos = partidos.map(p => {
            const equipoLocal = mapaEquipos[p.id_equipo_local] || { nombre: 'Local', logo: '' };
            const equipoVisitante = mapaEquipos[p.id_equipo_visitante] || { nombre: 'Rival', logo: '' };

            let nota_media = null;
            const votos = (p.votacion_partido || []).filter(v => v.nota_partido != null);
            if (votos.length > 0) {
                const suma = votos.reduce((acc, v) => acc + (v.nota_partido || 0), 0);
                nota_media = Number((suma / votos.length).toFixed(1));
            }

            return {
                ...p,
                fecha: fechaImportada(p.fecha, p.id_competicion),
                nota_media,
                local: {
                    nombre: equipoLocal.nombre,
                    logo: equipoLocal.logo,
                    logo_url: equipoLocal.logo
                },
                visitante: {
                    nombre: equipoVisitante.nombre,
                    logo: equipoVisitante.logo,
                    logo_url: equipoVisitante.logo
                }
            };
        });

        res.status(200).json({
            exito: true,
            total: partidosEnriquecidos.length,
            datos: partidosEnriquecidos
        });

    } catch (error) {
        console.error(" Error al obtener los partidos con escudos dinámicos:", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error al obtener los partidos",
            detalle: error.message
        });
    }
}

// Obtener un partido con sus jugadores (alineación)
const obtenerDetallePartido = async (req, res) => {
    try {
        const id = req.params.id || req.params.id_partido;

        const { data: listaEquipos, error: errEq } = await supabase
            .from('equipo')
            .select('id_equipo, nombre');
        if (errEq) throw errEq;

        const mapaEquipos = {};
        listaEquipos.forEach(eq => {
            mapaEquipos[eq.id_equipo] = {
                nombre: eq.nombre,
                logo: `https://media.api-sports.io/football/teams/${eq.id_equipo}.png`
            };
        });

        const { data, error } = await supabase
            .from('partido')
            .select(`
                *,
                participacion (
                    id_participacion,
                    titular,
                    posicion_campo,
                    grid,
                    id_equipo,
                    jugador (
                        id_jugador,
                        nombre,
                        posicion
                    )
                )
            `)
            .eq('id_partido', id)
            .single();

        if (error) throw error;
        if (!data) return res.status(404).json({ exito: false, mensaje: "Partido no encontrado" });

        // Recuperar eventos del partido (Goles, Asistencias, Tarjetas)
        const { data: eventosPartido } = await supabase
            .from('evento_partido')
            .select('id_jugador, tipo_evento, minuto')
            .eq('id_partido', id);

        const mapaEventosJugador = {};
        const idsJugadoresConEventos = new Set();
        if (eventosPartido && eventosPartido.length > 0) {
            eventosPartido.forEach(ev => {
                const idJ = ev.id_jugador;
                if (!idJ) return;
                idsJugadoresConEventos.add(idJ);
                if (!mapaEventosJugador[idJ]) {
                    mapaEventosJugador[idJ] = {
                        goles: 0,
                        asistencias: 0,
                        amarillas: 0,
                        rojas: 0,
                        minuto: ev.minuto || null
                    };
                }
                if (ev.tipo_evento === 'GOL') {
                    mapaEventosJugador[idJ].goles += 1;
                } else if (ev.tipo_evento === 'ASISTENCIA') {
                    mapaEventosJugador[idJ].asistencias += 1;
                } else if (ev.tipo_evento === 'TARJETA_AMARILLA') {
                    mapaEventosJugador[idJ].amarillas += 1;
                } else if (ev.tipo_evento === 'TARJETA_ROJA') {
                    mapaEventosJugador[idJ].rojas += 1;
                }
            });
        }

        const participacionesEnriquecidas = (data.participacion || []).map(p => {
            const idJ = p.jugador?.id_jugador || p.id_jugador;
            const ev = mapaEventosJugador[idJ] || { goles: 0, asistencias: 0, amarillas: 0, rojas: 0, minuto: null };
            const haJugado = p.titular === true || idsJugadoresConEventos.has(idJ);
            return {
                ...p,
                ha_jugado: haJugado,
                goles: ev.goles,
                asistencias: ev.asistencias,
                amarillas: ev.amarillas,
                rojas: ev.rojas,
                minuto: ev.minuto
            };
        });

        const equipoLocal      = mapaEquipos[data.id_equipo_local]      || { nombre: 'Local',     logo: '' };
        const equipoVisitante  = mapaEquipos[data.id_equipo_visitante]  || { nombre: 'Visitante', logo: '' };

        res.status(200).json({
            exito: true,
            datos: {
                ...data,
                fecha: fechaImportada(data.fecha, data.id_competicion),
                participacion: participacionesEnriquecidas,
                local:      { nombre: equipoLocal.nombre,     logo: equipoLocal.logo },
                visitante:  { nombre: equipoVisitante.nombre, logo: equipoVisitante.logo }
            }
        });

    } catch (error) {
        console.error('Error al obtener el detalle del partido', error.message);
        res.status(500).json({ exito: false, mensaje: "Error al obtener el detalle del partido", detalle: error.message });
    }
};

// Obtener las estadísticas medias de puntuaciones de un partido
const obtenerEstadisticasMediasPartido = async (req, res) => {
  try {
    const id_partido = req.params.id_partido || req.params.id;

    if (!id_partido) {
      return res.status(400).json({ exito: false, mensaje: "El ID del partido es requerido." });
    }

    console.log(`Calculando medias para el partido: ${id_partido}`);

    // 1. Recuperar votos globales del partido y arbitro
    let consultaVotos = await supabase.from('votacion_partido')
      .select('id_partido, nota_partido, nota_arbitro, id_participacion_mvp').eq('id_partido', id_partido);
    if (consultaVotos.error && String(consultaVotos.error.message).includes('id_participacion_mvp')) {
      consultaVotos = await supabase.from('votacion_partido')
        .select('id_partido, nota_partido, nota_arbitro').eq('id_partido', id_partido);
    }
    const { data: votacionesPartido, error: errGlobal } = consultaVotos;

    if (errGlobal) throw errGlobal;

    const votosMvp = new Map();
    for (const voto of votacionesPartido || []) {
      if (voto.id_participacion_mvp != null) {
        votosMvp.set(voto.id_participacion_mvp, (votosMvp.get(voto.id_participacion_mvp) || 0) + 1);
      }
    }
    const maxMvp = Math.max(0, ...votosMvp.values());
    const candidatosMvp = [...votosMvp.entries()].filter(([, votos]) => votos === maxMvp).map(([id]) => id);
    const mvpComunidad = { id_participacion: candidatosMvp.length === 1 ? candidatosMvp[0] : null,
      votos: maxMvp, empate: candidatosMvp.length > 1 };

    const notasPartido = (votacionesPartido || []).filter(v => v.nota_partido != null).map(v => Number(v.nota_partido));
    const notasArbitro = (votacionesPartido || []).filter(v => v.nota_arbitro != null).map(v => Number(v.nota_arbitro));
    const media = notas => notas.length ? Number((notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(2)) : 0;
    const mediaPartidoCalculada = notasPartido.length
      ? Number((notasPartido.reduce((a, b) => a + b, 0) / notasPartido.length).toFixed(1)) : 0;
    const mediaArbitroCalculada = media(notasArbitro);

    // 2. Recuperar todos los jugadores que constan en el acta (participacion)
    const { data: participaciones, error: errPart } = await supabase
      .from('participacion')
      .select(`
        id_participacion,
        id_jugador,
        titular,
        posicion_campo,
        id_equipo,
        jugador ( nombre )
      `)
      .eq('id_partido', id_partido);

    if (errPart) throw errPart;

    if (!participaciones || participaciones.length === 0) {
      return res.status(404).json({ exito: false, mensaje: "No hay alineaciones registradas para este encuentro." });
    }

    // 3. Recuperar los eventos del partido para identificar qué suplentes jugaron o tuvieron eventos
    const { data: eventos, error: errEventos } = await supabase
      .from('evento_partido')
      .select('tipo_evento, id_jugador')
      .eq('id_partido', id_partido);

    // Creamos un Set con los IDs de los suplentes que participaron
    const idsSuplentesQueJugaron = new Set();
    if (!errEventos && eventos) {
      eventos.forEach(ev => {
        if (ev.id_jugador) {
          idsSuplentesQueJugaron.add(ev.id_jugador);
        }
      });
    }

    // 4. Filtrar la plantilla: nos quedamos con titulares y con suplentes que saltaron al campo
    const participacionesAptas = participaciones.filter(p => {
      if (p.titular) return true; // Los titulares siempre juegan
      return idsSuplentesQueJugaron.has(p.id_jugador); // Los suplentes solo si tuvieron eventos/jugaron
    });

    if (participacionesAptas.length === 0) {
      return res.status(200).json({ exito: true, id_partido: Number(id_partido), mediasGlobales: { mediaPartido: mediaPartidoCalculada, mediaArbitro: mediaArbitroCalculada }, plantilla: [] });
    }

    // 5. Recuperar las notas de los jugadores filtrados
    const idsParticipacionesAptas = participacionesAptas.map(p => p.id_participacion);
    
    const { data: notasJugadores, error: errNotas } = await supabase
      .from('votacion_jugador')
      .select('id_participacion, nota')
      .in('id_participacion', idsParticipacionesAptas);

    if (errNotas) throw errNotas;

    // 6. Calcular las medias finales
    const estadisticasPlantilla = participacionesAptas.map(p => {
      const votosDeEsteJugador = notasJugadores ? notasJugadores.filter(n => n.id_participacion === p.id_participacion) : [];
      const totalVotos = votosDeEsteJugador.length;
      
      const sumaNotas = votosDeEsteJugador.reduce((acc, curr) => acc + curr.nota, 0);
      const media = totalVotos > 0 ? parseFloat((sumaNotas / totalVotos).toFixed(2)) : 0;

      return {
        id_participacion: p.id_participacion,
        id_equipo: p.id_equipo,
        nombre: p.jugador?.nombre || 'Desconocido',
        posicion: p.posicion_campo || 'Unknown',
        titular: p.titular,
        mediaNota: media,
        totalVotos: totalVotos
      };
    });

    res.status(200).json({
      exito: true,
      id_partido: Number(id_partido),
      mediasGlobales: {
        mediaPartido: mediaPartidoCalculada,
        mediaArbitro: mediaArbitroCalculada,
        totalVotos: votacionesPartido?.length || 0,
        totalVotosPartido: notasPartido.length,
        totalVotosArbitro: notasArbitro.length,
        mvpComunidad
      },
      plantilla: estadisticasPlantilla
    });

  } catch (error) {
    console.error("Error al calcular medias del partido:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

// Buscar globalmente partidos, equipos y/o jugadores con filtros avanzados
// Buscar globalmente partidos, equipos y/o jugadores con filtros avanzados y paginación por cursor
const buscarPartidosFiltrados = async (req, res) => {
  try {
    // Capturamos los parámetros del cursor desde la query del cliente
    const { jornada, ronda, equipo, tipo = 'todos', posicion, estadoPartido, equipoId, ultimoId, limite = 15 } = req.query;
    console.log(`-> GET /api/partidos/buscar | Filtros: tipo=${tipo}, equipoId=${equipoId || ''} | Cursor: ultimoId=${ultimoId}, limite=${limite}`);

    const sizeLimite = Math.min(100, Math.max(1, Number.parseInt(limite, 10) || 15));
    let resultado = {
      partidos: [],
      equipos: [],
      jugadores: [],
      hayMas: false // Flag para avisar a Angular si debe ocultar o mostrar el botón "Cargar más"
    };

    const terminoBusqueda = equipo ? equipo.toLowerCase().trim() : '';

    // Los clubes se paginan para búsquedas en varias competiciones.
    const listaEquipos = await leerPaginado(supabase, 'equipo', 'id_equipo,nombre,logo_url', 'id_equipo');

    const mapaEquipos = {};
    listaEquipos.forEach(eq => {
        mapaEquipos[eq.id_equipo] = {
            nombre: eq.nombre,
            logo: eq.logo_url || `https://media.api-sports.io/football/teams/${eq.id_equipo}.png`
        };
    });

    // --- BANDEJA DE PARTIDOS ---
    if (tipo === 'partidos') {
      let consultaPartidos = aplicarAmbito(supabase.from('partido').select('*,votacion_partido(nota_partido)'), req.ambito);

      if (ronda && typeof ronda === 'string' && ronda.length <= 200) {
        if (ronda.startsWith('r:') && req.ambito?.migrado) consultaPartidos = consultaPartidos.eq('ronda', ronda.slice(2));
        else if (/^j:\d+$/.test(ronda)) {
          consultaPartidos = consultaPartidos.eq('jornada', Number(ronda.slice(2)));
          if (req.ambito?.migrado) consultaPartidos = consultaPartidos.is('ronda', null);
        }
        else if (ronda === 'sin-ronda') {
          consultaPartidos = consultaPartidos.is('jornada', null);
          if (req.ambito?.migrado) consultaPartidos = consultaPartidos.is('ronda', null);
        }
      }

      if (jornada && jornada !== '') {
        consultaPartidos = consultaPartidos.eq('jornada', Number(jornada));
      }
      if (estadoPartido && estadoPartido !== '') {
        consultaPartidos = consultaPartidos.eq('estado', Number(estadoPartido));
      }

      // Filtrar directamente en la base de datos por equipo coincidente si se busca por texto
      if (terminoBusqueda !== '') {
        const idsEquiposCoincidentes = listaEquipos
          .filter(eq => eq.nombre.toLowerCase().includes(terminoBusqueda))
          .map(eq => eq.id_equipo);

        if (idsEquiposCoincidentes.length > 0) {
          consultaPartidos = consultaPartidos.or(
            `id_equipo_local.in.(${idsEquiposCoincidentes.join(',')}),id_equipo_visitante.in.(${idsEquiposCoincidentes.join(',')})`
          );
        } else {
          return res.status(200).json({ exito: true, datos: resultado });
        }
      }
      
      // Cursor para Partidos
      if (ultimoId && ultimoId !== '') {
        consultaPartidos = consultaPartidos.gt('id_partido', Number(ultimoId));
      }

      const { data: partidos, error: errP } = await consultaPartidos
        .order('id_partido', { ascending: true })
        .limit(sizeLimite + 1);
        
      if (errP) throw errP;
      
      let partidosEnriquecidos = (partidos || []).map(p => {
        const eqLocal = mapaEquipos[p.id_equipo_local] || { nombre: 'Local', logo: '' };
        const eqVisitante = mapaEquipos[p.id_equipo_visitante] || { nombre: 'Rival', logo: '' };
        const notas = (p.votacion_partido || []).filter(v => v.nota_partido != null).map(v => Number(v.nota_partido));
        return {
          id_partido: p.id_partido,
          jornada: p.jornada,
          ronda: p.ronda ?? null,
          temporada: p.temporada ?? null,
          id_competicion: p.id_competicion ?? null,
          penaltis_local: p.penaltis_local ?? null,
          penaltis_visitante: p.penaltis_visitante ?? null,
          fecha: fechaImportada(p.fecha, p.id_competicion),
          nota_media: notas.length ? Number((notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1)) : null,
          estado: p.estado,
          goles_local: p.goles_local,
          goles_visitante: p.goles_visitante,
          id_equipo_local: p.id_equipo_local,
          id_equipo_visitante: p.id_equipo_visitante,
          local: { nombre: eqLocal.nombre, logo: eqLocal.logo, logo_url: eqLocal.logo },
          visitante: { nombre: eqVisitante.nombre, logo: eqVisitante.logo, logo_url: eqVisitante.logo }
        };
      });

      // Evaluamos si hay más registros
      if (partidosEnriquecidos.length > sizeLimite) {
        resultado.hayMas = true;
        partidosEnriquecidos.pop(); // Quitamos el elemento extra que solo usamos para el control
      }
      resultado.partidos = partidosEnriquecidos;
    }

    // --- BANDEJA DE EQUIPOS ---
    if (tipo === 'equipos') {
      let consultaEquipos = supabase.from('equipo').select('*');
      
      if (terminoBusqueda !== '') {
        consultaEquipos = consultaEquipos.ilike('nombre', `%${terminoBusqueda}%`);
      }
      
      // Aplicar cursor para Equipos
      if (ultimoId && ultimoId !== '') {
        consultaEquipos = consultaEquipos.gt('id_equipo', Number(ultimoId));
      }

      const { data: equipos, error: errE } = await consultaEquipos
        .order('id_equipo', { ascending: true })
        .limit(sizeLimite + 1);

      if (errE) throw errE;

      let equiposMapeados = (equipos || []).map(e => ({
        id_equipo: e.id_equipo,
        nombre: e.nombre,
        logo_url: `https://media.api-sports.io/football/teams/${e.id_equipo}.png`
      }));

      if (equiposMapeados.length > sizeLimite) {
        resultado.hayMas = true;
        equiposMapeados.pop();
      }
      resultado.equipos = equiposMapeados;
    }

    // --- BANDEJA DE JUGADORES ---
    if (tipo === 'jugadores') {
      let consultaJugadores = supabase.from('jugador').select('*');

      if (terminoBusqueda !== '') {
        consultaJugadores = consultaJugadores.ilike('nombre', `%${terminoBusqueda}%`);
      }
      if (posicion && posicion !== '') {
        const mapaVariantes = {
          'Goalkeeper': ['G', 'Goalkeeper', 'GK', 'goalkeeper', 'Portero'],
          'Defender': ['D', 'Defender', 'defender', 'Defensa'],
          'Midfielder': ['M', 'Midfielder', 'midfielder', 'Centrocampista'],
          'Attacker': ['F', 'Attacker', 'Forward', 'attacker', 'forward', 'Delantero']
        };
        const variantes = mapaVariantes[posicion] || [posicion];
        consultaJugadores = consultaJugadores.in('posicion', variantes);
      }

      // Si se filtra por Club específico
      if (equipoId && equipoId !== '') {
        const participacionesClub = await leerPaginado(supabase, 'participacion', 'id_jugador', 'id_participacion',
          q => q.eq('id_equipo', Number(equipoId)));

        if (participacionesClub && participacionesClub.length > 0) {
          const idsUnicosClub = [...new Set(participacionesClub.map(p => p.id_jugador))];
          consultaJugadores = consultaJugadores.in('id_jugador', idsUnicosClub);
        } else {
          return res.status(200).json({ exito: true, datos: resultado });
        }
      }
      
      // Aplicar cursor para Jugadores
      if (ultimoId && ultimoId !== '') {
        consultaJugadores = consultaJugadores.gt('id_jugador', Number(ultimoId));
      }

      const { data: jugadores, error: errJ } = await consultaJugadores
        .order('id_jugador', { ascending: true })
        .limit(sizeLimite + 1);

      if (errJ) throw errJ;

      if (jugadores && jugadores.length > 0) {
        let jugadoresMapeados = jugadores;
        if (jugadoresMapeados.length > sizeLimite) {
          resultado.hayMas = true;
          jugadoresMapeados.pop();
        }

        const idsJugadoresFinales = jugadoresMapeados.map(j => j.id_jugador);
        let mapaJugadorEquipo = {};
        let mapaJugadorPosicion = {};

        const actas = await leerPaginado(supabase, 'participacion',
          'id_jugador,id_equipo,posicion_campo,partido!id_partido(fecha)', 'id_participacion',
          q => q.in('id_jugador', idsJugadoresFinales));
        
        if (actas) {
          actas.sort((a, b) => String(a.partido?.fecha).localeCompare(String(b.partido?.fecha))).forEach(a => {
            mapaJugadorEquipo[a.id_jugador] = a.id_equipo;
            if (a.posicion_campo && a.posicion_campo !== 'Unknown') {
              mapaJugadorPosicion[a.id_jugador] = a.posicion_campo;
            }
          });
        }

        const formatearPosicionVisual = (pos) => {
          if (!pos || pos === 'Unknown') return 'Futbolista';
          const p = pos.toUpperCase();
          if (p.includes('GOAL') || p === 'G' || p === 'GK') return 'Portero';
          if (p.includes('DEF') || p === 'D') return 'Defensa';
          if (p.includes('MID') || p === 'M') return 'Centrocampista';
          if (p.includes('ATT') || p.includes('FOR') || p === 'F' || p === 'A') return 'Delantero';
          return pos;
        };

        resultado.jugadores = jugadoresMapeados.map(j => {
          const idClubAsociado = equipoId ? Number(equipoId) : (mapaJugadorEquipo[j.id_jugador] || null);
          const datosClub = mapaEquipos[idClubAsociado] || null;
          const posCruda = (j.posicion && j.posicion !== 'Unknown') ? j.posicion : (mapaJugadorPosicion[j.id_jugador] || 'Futbolista');

          return {
            id_jugador: j.id_jugador,
            nombre: j.nombre,
            posicion: formatearPosicionVisual(posCruda),
            id_equipo: idClubAsociado || null, 
            equipo: datosClub ? datosClub.nombre : 'Sin Club',
            equipo_logo: datosClub ? datosClub.logo : ''
          };
        });
      }
    }

    return res.status(200).json({
      exito: true,
      datos: resultado
    });

  } catch (error) {
    console.error(" Error en el buscador avanzado con cursor:", error.message);
    res.status(500).json({ exito: false, mensaje: error.message });
  }
};

module.exports = {
    obtenerPartidos,
    obtenerDetallePartido,
    obtenerEstadisticasMediasPartido,
    buscarPartidosFiltrados
};
