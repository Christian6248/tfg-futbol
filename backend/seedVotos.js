const supabase = require('./config/supabaseClient');

function calcularNotaAleatoria() {
  const notaBase = 6.0;
  const variacionHumana = (Math.random() - 0.5) * 4; // Variación entre -2 y +2
  return Math.max(1, Math.min(10, Math.round(notaBase + variacionHumana)));
}

async function simularEntornoCompleto() {
  try {
    console.log(' Iniciando simulación integral del entorno de datos...');

    // 1. Recuperamos los usuarios reales
    const { data: usuarios } = await supabase.from('usuario').select('id_usuario').limit(5);
    // 2. Extraemos las participaciones con su id_partido asociado
    const { data: participaciones } = await supabase.from('participacion').select('id_participacion, id_partido, id_jugador, posicion_campo');

    if (!usuarios || usuarios.length === 0 || !participaciones || participaciones.length === 0) {
      throw new Error('Faltan datos base en la DB. Asegúrate de tener usuarios y participaciones.');
    }

    // Obtenemos un Set único de todos los IDs de partidos involucrados
    const idsPartidosUnicos = [...new Set(participaciones.map(p => p.id_partido))];

    console.log(` Procesando de forma masiva: ${idsPartidosUnicos.length} partidos y ${participaciones.length} actuaciones.`);

    // --- BLOQUE 1: VOTACIONES GENERALES DE PARTIDOS (Arregla la pantalla Perfil) ---
    console.log(' Generando valoraciones de encuentros y árbitros...');
    const loteVotosPartidos = [];
    
    idsPartidosUnicos.forEach(idPartido => {
      usuarios.forEach(u => {
        loteVotosPartidos.push({
          id_usuario: u.id_usuario,
          id_partido: idPartido,
          nota_partido: Math.max(1, Math.min(10, Math.round(5.5 + (Math.random() - 0.5) * 4))),
          nota_arbitro: Math.max(1, Math.min(10, Math.round(6.0 + (Math.random() - 0.5) * 4)))
        });
      });
    });

    const { error: errPartidos } = await supabase.from('votacion_partido').insert(loteVotosPartidos);
    if (errPartidos) throw errPartidos;

    // --- BLOQUE 2: PUNTUACIONES DE JUGADORES ---
    console.log(' Generando calificaciones de rendimiento para los futbolistas...');
    const loteVotosJugadores = [];

    participaciones.forEach(p => {
      usuarios.forEach(u => {
        loteVotosJugadores.push({
          id_usuario: u.id_usuario,
          id_participacion: p.id_participacion,
          nota: calcularNotaAleatoria()
        });
      });
    });

    const { error: errJugadores } = await supabase.from('votacion_jugador').insert(loteVotosJugadores);
    if (errJugadores) throw errJugadores;

    // --- BLOQUE 3: EVENTOS RECTIFICATIVOS (Puebla Goleadores, Tarjetas y Asistencias) ---
    console.log(' Simulando actas de juego en "evento_partido" para los rankings tradicionales...');
    const loteEventos = [];

    participaciones.forEach(p => {
      const azar = Math.random();

      // Saltamos porteros para goles/asistencias normales
      if (p.posicion_campo !== 'Goalkeeper') {
        if (azar < 0.06) { 
          // El jugador metió un gol
          loteEventos.push({
            id_partido: p.id_partido,
            id_jugador: p.id_jugador,
            tipo_evento: 'GOL',
            minuto: Math.floor(Math.random() * 90) + 1
          });
        } else if (azar < 0.12) { 
          // El jugador dio una asistencia
          loteEventos.push({
            id_partido: p.id_partido,
            id_jugador: p.id_jugador,
            tipo_evento: 'ASISTENCIA',
            minuto: Math.floor(Math.random() * 90) + 1
          });
        }
      }

      // Simulación de amonestaciones sanitarias
      if (azar > 0.88 && azar <= 0.98) {
        loteEventos.push({
          id_partido: p.id_partido,
          id_jugador: p.id_jugador,
          tipo_evento: 'TARJETA_AMARILLA',
          minuto: Math.floor(Math.random() * 90) + 1
        });
      } else if (azar > 0.98) {
        loteEventos.push({
          id_partido: p.id_partido,
          id_jugador: p.id_jugador,
          tipo_evento: 'TARJETA_ROJA',
          minuto: Math.floor(Math.random() * 90) + 1
        });
      }
    });

    if (loteEventos.length > 0) {
      const { error: errEventos } = await supabase.from('evento_partido').insert(loteEventos);
      if (errEventos) throw errEventos;
    }

    console.log(' ¡Simulación de entorno masivo completada! Todas las tablas están en sintonía.');

  } catch (err) {
    console.error(' Error en el proceso de siembra masiva:', err.message);
  }
}

simularEntornoCompleto();