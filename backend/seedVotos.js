const supabase = require('./config/supabaseClient');

/**
 * 🧮 ALGORITMO DE NOTA BASADO EN TU ESQUEMA REAL
 */
function calcularNotaConEventosReales(p, eventosDelJugador, golesEncajadosPartido) {
  let notaBase = 6.0;

  eventosDelJugador.forEach(evt => {
    const tipo = evt.tipo_evento ? evt.tipo_evento.toLowerCase() : '';
    if (tipo.includes('gol')) notaBase += 1.5;
    else if (tipo.includes('asistencia')) notaBase += 1.0;
    else if (tipo.includes('amarilla')) notaBase -= 0.5;
    else if (tipo.includes('roja') || tipo.includes('expulsado')) notaBase -= 2.0;
  });

  const esDefensaOPortero = p.posicion_campo === 'Goalkeeper' || p.posicion_campo === 'Defender' || p.posicion_campo === 'POR' || p.posicion_campo === 'DF';
  if (esDefensaOPortero && golesEncajadosPartido > 0) {
    notaBase -= golesEncajadosPartido * 0.35;
  }

  if (notaBase > 10) notaBase = 10;
  if (notaBase < 1) notaBase = 1;

  const variacionHumana = (Math.random() - 0.5);
  let notaFinal = Math.round(notaBase + variacionHumana);

  return Math.max(1, Math.min(10, notaFinal));
}

async function poblarVotosSimulados() {
  try {
    console.log('🚀 Iniciando simulación de datos realistas...');

    // 1. Recuperar usuarios reales de la base de datos para evitar fallos de Foreign Key
    const { data: usuariosReales, error: errUsuarios } = await supabase
      .from('usuario')
      .select('id_usuario')
      .limit(20);

    if (errUsuarios || !usuariosReales || usuariosReales.length === 0) {
      throw new Error('No se encontraron usuarios reales en la tabla "usuario". Registra al menos un usuario antes de lanzar el seeding.');
    }

    const listaUsuarios = usuariosReales.map(u => u.id_usuario);
    console.log(`👥 Utilizando ${listaUsuarios.length} cuentas de usuario reales para el volcado.`);

    // 2. Obtener partidos con sus marcadores reales
    const { data: partidos, error: errPartidos } = await supabase
      .from('partido')
      .select('id_partido, goles_local, goles_visitante');
    if (errPartidos) throw errPartidos;

    // 3. Obtener las participaciones de los futbolistas
    const { data: participaciones, error: errPart } = await supabase
      .from('participacion')
      .select('id_participacion, id_partido, id_jugador, titular, posicion_campo');
    if (errPart) throw errPart;

    // 4. Obtener todos los eventos reales registrados
    const { data: eventosPartidos, error: errEventos } = await supabase
      .from('evento_partido')
      .select('id_partido, id_jugador, tipo_evento');
    if (errEventos) throw errEventos;

    console.log(`📊 [INFO] ${partidos.length} partidos, ${participaciones.length} participaciones y ${eventosPartidos.length} eventos listos.`);

    // Mapeo rápido de partidos
    const mapaPartidos = {};
    partidos.forEach(p => { mapaPartidos[p.id_partido] = p; });

    let totalVotosJugadores = 0;
    let totalVotosPartidos = 0;

    // Contenedores globales de inserción masiva
    const loteVotosJugadores = [];
    const loteVotosPartidos = [];

    // 5. Construcción de la matriz de votos cruzados en memoria
    for (const idUsuario of listaUsuarios) {
      
      participaciones.forEach(p => {
        const eventosDelJugador = eventosPartidos.filter(e => e.id_partido === p.id_partido && e.id_jugador === p.id_jugador);
        
        // Regla de juego: si es titular o tiene incidencias, se registra el voto
        const haParticipado = p.titular === true || p.titular === 1 || eventosDelJugador.length > 0;
        if (!haParticipado) return;

        const infoPartido = mapaPartidos[p.id_partido];
        const golesRecibidos = infoPartido ? Math.max(infoPartido.goles_local, infoPartido.goles_visitante) : 0;

        loteVotosJugadores.push({
          id_usuario: idUsuario,
          id_participacion: p.id_participacion,
          nota: calcularNotaConEventosReales(p, eventosDelJugador, golesRecibidos)
        });
      });

      partidos.forEach(p => {
        const golesTotales = p.goles_local + p.goles_visitante;
        let notaPartidoBase = 5.5 + (golesTotales * 0.4);
        if (notaPartidoBase > 10) notaPartidoBase = 10;

        loteVotosPartidos.push({
          id_usuario: idUsuario,
          id_partido: p.id_partido,
          nota_partido: Math.max(1, Math.min(10, Math.round(notaPartidoBase + (Math.random() - 0.5) * 1.5))),
          nota_arbitro: Math.floor(Math.random() * 5) + 5
        });
      });
    }

    // 6. Inyección masiva definitiva en Supabase fuera de los bucles
    console.log(`⚡ Volcando ${loteVotosJugadores.length} registros en "votacion_jugador"...`);
    if (loteVotosJugadores.length > 0) {
      const { error: e1 } = await supabase.from('votacion_jugador').upsert(loteVotosJugadores, { onConflict: 'id_usuario, id_participacion' });
      if (e1) throw e1;
      totalVotosJugadores = loteVotosJugadores.length;
    }

    console.log(`⚡ Volcando ${loteVotosPartidos.length} registros en "votacion_partido"...`);
    if (loteVotosPartidos.length > 0) {
      const { error: e2 } = await supabase.from('votacion_partido').upsert(loteVotosPartidos, { onConflict: 'id_partido, id_usuario' });
      if (e2) throw e2;
      totalVotosPartidos = loteVotosPartidos.length;
    }

    console.log(`\n🎉 ¡Seeding Completado con Éxito! 🎉`);
    console.log(`✅ ${totalVotosJugadores} votos reales procesados en 'votacion_jugador'.`);
    console.log(`✅ ${totalVotosPartidos} valoraciones guardadas en 'votacion_partido'.`);

  } catch (error) {
    console.error('❌ Error crítico en el proceso de seeding:', error.message);
  }
}

poblarVotosSimulados();