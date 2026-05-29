const supabase = require('./config/supabaseClient');

function calcularNotaConEventosAleatorios(posicion, golesEncajados) {
  let notaBase = 6.0;
  const sucesos = Math.random();
  if (sucesos < 0.08) notaBase += 1.5;      
  else if (sucesos < 0.15) notaBase += 1.0; 
  else if (sucesos < 0.25) notaBase -= 0.5; 
  else if (sucesos < 0.27) notaBase -= 2.0; 

  const esDefensaOPortero = posicion === 'Goalkeeper' || posicion === 'Defender' || posicion === 'POR' || posicion === 'DF';
  if (esDefensaOPortero && golesEncajados > 0) {
    notaBase -= golesEncajados * 0.35;
  }

  if (notaBase > 10) notaBase = 10;
  if (notaBase < 1) notaBase = 1;

  return Math.max(1, Math.min(10, Math.round(notaBase + (Math.random() - 0.5))));
}

async function vaciarYRepoblarTodo() {
  try {
    console.log(' 1. Limpiando histórico antiguo para evitar conflictos de IDs...');
    // Vaciamos votos primero
    await supabase.from('votacion_jugador').delete().neq('nota', -1);
    await supabase.from('votacion_partido').delete().neq('nota_partido', -1);
    // Vaciamos participaciones antiguas para limpiar los IDs fantasmas (como el 46667)
    await supabase.from('participacion').delete().neq('titular', -1);
    console.log(' Base de datos higienizada.');

    // 2. Extraer entidades MAESTRAS reales del Supabase en pantalla
    const { data: usuariosReales } = await supabase.from('usuario').select('id_usuario').limit(5);
    const { data: partidos } = await supabase.from('partido').select('id_partido, goles_local, goles_visitante');
    
    //  LEEMOS TODOS LOS JUGADORES REALES (Los 767 de tu captura)
    const { data: todosLosJugadores } = await supabase.from('jugador').select('id_jugador, posicion');

    if (!usuariosReales || usuariosReales.length === 0 || !partidos || partidos.length === 0 || !todosLosJugadores || todosLosJugadores.length === 0) {
      throw new Error(`Error de datos. Encontrados: ${usuariosReales?.length} usuarios, ${partidos?.length} partidos y ${todosLosJugadores?.length} jugadores.`);
    }

    const listaUsuarios = usuariosReales.map(u => u.id_usuario);
    const partidosSeleccionados = partidos.slice(0, 40);

    console.log(` Datos reales cargados: ${todosLosJugadores.length} jugadores detectados en Supabase.`);
    console.log(` Generando actas para ${partidosSeleccionados.length} partidos del calendario...`);

    const loteParticipaciones = [];

    // 3. Generamos las alineaciones asegurándonos de usar ÚNICAMENTE futbolistas de la lista real
    partidosSeleccionados.forEach(partido => {
      // Barajamos estrictamente los jugadores que acabamos de leer de tu DB
      const jugadoresMezclados = [...todosLosJugadores].sort(() => 0.5 - Math.random());
      
      // Tomamos 22 jugadores cuyos IDs existen sí o sí en tu primera captura (ej: 15, 20, 29, 31...)
      const jugadoresDelPartido = jugadoresMezclados.slice(0, 22);

      jugadoresDelPartido.forEach((jugador, index) => {
        loteParticipaciones.push({
          id_partido: partido.id_partido,
          id_jugador: jugador.id_jugador,
          titular: index < 14,
          posicion_campo: jugador.posicion || 'Midfielder'
        });
      });
    });

    console.log(`⚡ Pasando el rodillo: Insertando ${loteParticipaciones.length} convocatorias en 'participacion'...`);
    const { data: participacionesInsertadas, error: errPart } = await supabase
      .from('participacion')
      .insert(loteParticipaciones)
      .select('id_participacion, id_partido, posicion_campo');

    if (errPart) throw errPart;
    console.log(` Convocatorias fijadas correctamente con IDs limpios.`);

    const loteVotosJugadores = [];
    const loteVotosPartidos = [];

    console.log(' Cruzando los IDs autoincrementales generados en caliente por Supabase...');
    participacionesInsertadas.forEach(pIns => {
      const infoPartido = partidosSeleccionados.find(p => p.id_partido === pIns.id_partido);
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

    console.log(` Insertando ${loteVotosJugadores.length} valoraciones en 'votacion_jugador'...`);
    const { error: e1 } = await supabase.from('votacion_jugador').insert(loteVotosJugadores);
    if (e1) throw e1;

    console.log(` Insertando ${loteVotosPartidos.length} valoraciones en 'votacion_partido'...`);
    const { error: e2 } = await supabase.from('votacion_partido').insert(loteVotosPartidos);
    if (e2) throw e2;

    console.log(`\n [BYPASS REAL DEFINITIVO] ¡Población relacional completada al 100%!`);
    console.log(` Todo sincronizado usando tus ${todosLosJugadores.length} jugadores reales de Supabase.\n`);

  } catch (err) {
    console.error(' Error en el seed relacional:', err.message);
  }
}

vaciarYRepoblarTodo();