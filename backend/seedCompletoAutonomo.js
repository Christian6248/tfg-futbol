const supabase = require('./config/supabaseClient');

function calcularNotaConEventosAleatorios(posicion, golesEncajados) {
  let notaBase = 6.0;

  // Simulamos eventos lógicos en memoria para que haya dinamismo en los rankings
  const suceso = Math.random();
  if (suceso < 0.08) notaBase += 1.5;      // Metió Gol
  else if (suceso < 0.15) notaBase += 1.0; // Dio Asistencia
  else if (suceso < 0.25) notaBase -= 0.5; // Tarjeta Amarilla
  else if (suceso < 0.27) notaBase -= 2.0; // Expulsado

  const esDefensaOPortero = posicion === 'Goalkeeper' || posicion === 'Defender' || posicion === 'POR' || posicion === 'DF';
  if (esDefensaOPortero && golesEncajados > 0) {
    notaBase -= golesEncajados * 0.35;
  }

  if (notaBase > 10) notaBase = 10;
  if (notaBase < 1) notaBase = 1;

  const variacionHumana = (Math.random() - 0.5);
  return Math.max(1, Math.min(10, Math.round(notaBase + variacionHumana)));
}

async function bypassApiYVolcarTodo() {
  try {
    console.log('🛡️ Iniciando Plan de Contingencia: Generando ecosistema autónomo...');

    // 1. Obtener usuarios reales
    const { data: usuariosReales } = await supabase.from('usuario').select('id_usuario').limit(5);
    if (!usuariosReales || usuariosReales.length === 0) {
      throw new Error('Necesitas tener al menos un usuario real en la tabla "usuario".');
    }
    const listaUsuarios = usuariosReales.map(u => u.id_usuario);

    // 2. Obtener partidos y jugadores de la DB
    const { data: partidos } = await supabase.from('partido').select('id_partido, goles_local, goles_visitante');
    const { data: todosLosJugadores } = await supabase.from('jugador').select('id_jugador, posicion');

    if (!partidos || partidos.length === 0 || !todosLosJugadores || todosLosJugadores.length < 25) {
      throw new Error('Faltan partidos o jugadores base en la DB para poder simular las alineaciones.');
    }

    console.log(`📊 Datos base en DB: ${partidos.length} partidos y ${todosLosJugadores.length} futbolistas totales.`);

    const loteParticipaciones = [];
    const loteVotosJugadores = [];
    const loteVotosPartidos = [];

    // Para evitar saturar las conexiones, procesaremos un bloque de 40 partidos de prueba bien rellenos
    const partidosSeleccionados = partidos.slice(0, 40);
    console.log(`⏳ Simulando plantillas y votos para los primeros ${partidosSeleccionados.length} partidos del calendario...`);

    let contadorParticipacionVirtual = 100000; // ID temporal simulado para el mapeo en memoria

    partidosSeleccionados.forEach(partido => {
      // Barajamos los jugadores de la DB aleatoriamente para elegir 22 distintos para este encuentro
      const jugadoresMezclados = [...todosLosJugadores].sort(() => 0.5 - Math.random());
      const jugadoresDelPartido = jugadoresMezclados.slice(0, 22);

      const golesEncajados = Math.max(partido.goles_local, partido.goles_visitante);

      jugadoresDelPartido.forEach((jugador, index) => {
        contadorParticipacionVirtual++;
        const esTitular = index < 14; // 14 titulares (7 por equipo de ejemplo rápido) y 8 suplentes

        // A) Lote de Participaciones
        loteParticipaciones.push({
          id_partido: partido.id_partido,
          id_jugador: jugador.id_jugador,
          titular: esTitular,
          posicion_campo: jugador.posicion || 'Midfielder'
        });

        // B) Lote de votos de la comunidad para este jugador simulado
        listaUsuarios.forEach(idUser => {
          // Si es suplente, simulamos que el 50% de las veces no llega a saltar al campo (así probamos tu filtro de suplentes)
          if (!esTitular && Math.random() < 0.5) return;

          loteVotosJugadores.push({
            id_usuario: idUser,
            // Nota importante: Como en bulk insert no sabemos los IDs autoincrementales de la DB todavía,
            // aquí se cruzarán con los registros reales una vez insertados, o simulamos los votos masivos directos.
            // Para que este bypass funcione sin romper las FKs de la DB, primero insertaremos las participaciones
            // y luego en el paso siguiente asociaremos los votos reales generados por Supabase.
          });
        });
      });
    });

    // Ejecución secuencial controlada de inserción en Supabase
    console.log(`⚡ Pasando el rodillo: Insertando ${loteParticipaciones.length} alineaciones en 'participacion'...`);
    const { data: participacionesInsertadas, error: errPart } = await supabase
      .from('participacion')
      .insert(loteParticipaciones)
      .select('id_participacion, id_partido, posicion_campo');

    if (errPart) throw errPart;
    console.log(`✅ Alineaciones fijadas con éxito.`);

    // Ahora que tenemos los IDs reales que ha generado Supabase, creamos los votos lógicos perfectos
    console.log('🧠 Cruzando IDs generados por Supabase para calcular votaciones...');
    
    participacionesInsertadas.forEach(pIns => {
      const infoPartido = partidos.find(p => p.id_partido === pIns.id_partido);
      const golesRes = infoPartido ? Math.max(infoPartido.goles_local, infoPartido.goles_visitante) : 0;

      listaUsuarios.forEach(idUser => {
        loteVotosJugadores.push({
          id_usuario: idUser,
          id_participacion: pIns.id_participacion,
          nota: calcularNotaConEventosAleatorios(pIns.posicion_campo, golesRes)
        });
      });
    });

    partidosSeleccionados.forEach(partido => {
      listaUsuarios.forEach(idUser => {
        const golesTotales = partido.goles_local + partido.goles_visitante;
        loteVotosPartidos.push({
          id_usuario: idUser,
          id_partido: partido.id_partido,
          nota_partido: Math.max(1, Math.min(10, Math.round(5.5 + (golesTotales * 0.4) + (Math.random() - 0.5)))),
          nota_arbitro: Math.floor(Math.random() * 5) + 5
        });
      });
    });

    console.log(`⚡ Volcando ${loteVotosJugadores.length} valoraciones en 'votacion_jugador'...`);
    const { error: e1 } = await supabase.from('votacion_jugador').insert(loteVotosJugadores);
    if (e1) throw e1;

    console.log(`⚡ Volcando ${loteVotosPartidos.length} valoraciones en 'votacion_partido'...`);
    const { error: e2 } = await supabase.from('votacion_partido').insert(loteVotosPartidos);
    if (e2) throw e2;

    console.log(`\n🎉 [BYPASS COMPLETADO] Base de datos perfectamente poblada de forma interna.`);
    console.log(`✅ ${participacionesInsertadas.length} alineaciones limpias y estructuradas (de 22 en 22 por partido).`);
    console.log(`✅ ${loteVotosJugadores.length} votos lógicos cruzados listos para procesar.`);

  } catch (err) {
    console.error('❌ Error en el bypass autónomo:', err.message);
  }
}

bypassApiYVolcarTodo();