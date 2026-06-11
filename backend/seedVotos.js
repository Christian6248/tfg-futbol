const supabase = require('./config/supabaseClient');

function calcularNotaAleatoria() {
  const notaBase = 6.0;
  const variacionHumana = (Math.random() - 0.5) * 4;
  return Math.max(1, Math.min(10, Math.round(notaBase + variacionHumana)));
}

async function obtenerTodoElHistorial(tabla, columnas) {
  let resultado = [];
  let desde = 0;
  let hasta = 999;
  let buscando = true;

  while (buscando) {
    const { data, error } = await supabase
      .from(tabla)
      .select(columnas)
      .range(desde, hasta);

    if (error) throw error;

    if (data.length === 0) {
      buscando = false;
    } else {
      resultado = resultado.concat(data);
      desde += 1000;
      hasta += 1000;
    }
  }
  return resultado;
}

async function procesarPorLotes(tabla, datos, columnaConflicto = null) {
  const TAMANO_LOTE = 1000;
  for (let i = 0; i < datos.length; i += TAMANO_LOTE) {
    const lote = datos.slice(i, i + TAMANO_LOTE);
    if (columnaConflicto) {
      const { error } = await supabase
        .from(tabla)
        .upsert(lote, { onConflict: columnaConflicto });
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from(tabla)
        .insert(lote);
      if (error) throw error;
    }
  }
}

async function simularEntornoCompleto() {
  try {
    console.log(' Iniciando simulación ilimitada del entorno de datos...');

    const { data: usuarios } = await supabase.from('usuario').select('id_usuario').limit(5);
    
    const partidos = await obtenerTodoElHistorial('partido', 'id_partido');
    const participaciones = await obtenerTodoElHistorial('participacion', 'id_participacion, id_partido, id_jugador, posicion_campo');

    if (!usuarios || usuarios.length === 0 || !partidos || partidos.length === 0) {
      throw new Error('Faltan datos base en la DB. Comprueba las tablas usuario y partido.');
    }

    const idsPartidosUnicos = partidos.map(p => p.id_partido);

    console.log(` Procesando base de datos completa: ${idsPartidosUnicos.length} partidos y ${participaciones.length} actuaciones.`);

    console.log(' Generando/Actualizando valoraciones de encuentros y árbitros...');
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

    await procesarPorLotes('votacion_partido', loteVotosPartidos, 'id_usuario,id_partido');

    console.log(' Generando/Actualizando calificaciones de rendimiento para los futbolistas...');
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

    await procesarPorLotes('votacion_jugador', loteVotosJugadores, 'id_usuario,id_participacion');

    console.log(' Simulando actas de juego en "evento_partido"...');
    const loteEventos = [];

    participaciones.forEach(p => {
      const azar = Math.random();

      if (p.posicion_campo !== 'Goalkeeper') {
        if (azar < 0.06) { 
          loteEventos.push({
            id_partido: p.id_partido,
            id_jugador: p.id_jugador,
            tipo_evento: 'GOL',
            minuto: Math.floor(Math.random() * 90) + 1
          });
        } else if (azar < 0.12) { 
          loteEventos.push({
            id_partido: p.id_partido,
            id_jugador: p.id_jugador,
            tipo_evento: 'ASISTENCIA',
            minuto: Math.floor(Math.random() * 90) + 1
          });
        }
      }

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
      await supabase.from('evento_partido').delete().in('id_partido', idsPartidosUnicos);
      await procesarPorLotes('evento_partido', loteEventos);
    }

    console.log(' ¡Simulación completada con éxito! La totalidad de los partidos han sido votados.');

  } catch (err) {
    console.error(' Error en el proceso de siembra masiva:', err.message);
  }
}

simularEntornoCompleto();