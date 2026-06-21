const supabase = require('./config/supabaseClient');

function calcularNotaInteligente(eventosJugador) {
  let notaBase = 6.0;

  eventosJugador.forEach(ev => {
    if (ev.tipo_evento === 'GOL') notaBase += 1.5;
    if (ev.tipo_evento === 'ASISTENCIA') notaBase += 1.0;
    if (ev.tipo_evento === 'TARJETA_AMARILLA') notaBase -= 0.5;
    if (ev.tipo_evento === 'TARJETA_ROJA') notaBase -= 2.5;
  });

  const variacionHumana = (Math.random() - 0.5) * 2;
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
    console.log(' Iniciando simulación lógica basada en estadísticas reales...');

    const { data: usuarios } = await supabase.from('usuario').select('id_usuario').limit(5);
    const partidos = await obtenerTodoElHistorial('partido', 'id_partido');
    const participaciones = await obtenerTodoElHistorial('participacion', 'id_participacion, id_partido, id_jugador');
    const eventosReales = await obtenerTodoElHistorial('evento_partido', 'id_partido, id_jugador, tipo_evento');

    if (!usuarios || usuarios.length === 0 || !partidos || partidos.length === 0) {
      throw new Error('Faltan datos base en la DB. Comprueba las tablas usuario, partido y eventos.');
    }

    const idsPartidosUnicos = partidos.map(p => p.id_partido);

    const mapaEventos = {};
    eventosReales.forEach(ev => {
      const clave = `${ev.id_partido}_${ev.id_jugador}`;
      if (!mapaEventos[clave]) mapaEventos[clave] = [];
      mapaEventos[clave].push(ev);
    });

    console.log(` Procesando votaciones: ${idsPartidosUnicos.length} partidos y ${participaciones.length} actuaciones.`);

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

    console.log(' Calificando actuaciones de futbolistas según el acta real del partido...');
    const loteVotosJugadores = [];

    participaciones.forEach(p => {
      const clave = `${p.id_partido}_${p.id_jugador}`;
      const eventosJugador = mapaEventos[clave] || [];

      usuarios.forEach(u => {
        loteVotosJugadores.push({
          id_usuario: u.id_usuario,
          id_participacion: p.id_participacion,
          nota: calcularNotaInteligente(eventosJugador)
        });
      });
    });

    await procesarPorLotes('votacion_jugador', loteVotosJugadores, 'id_usuario,id_participacion');

    console.log(' ¡Proceso finalizado! Votos calculados en base a las estadísticas oficiales.');

  } catch (err) {
    console.error(' Error en el proceso de siembra masiva:', err.message);
  }
}

simularEntornoCompleto();