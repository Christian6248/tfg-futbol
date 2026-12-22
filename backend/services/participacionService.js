const axios = require('axios');
const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
const apiFootballConfig = require('../config/apiFootball');

// Función auxiliar para obtener todos los id_partido sin sufrir el límite de 1000 filas de PostgREST
async function obtenerPartidosConAlineacion(supabase) {
  const setPartidos = new Set();
  let desde = 0;
  const PASO = 1000;

  while (true) {
    const { data, error } = await supabase
      .from('participacion')
      .select('id_partido')
      .range(desde, desde + PASO - 1);

    if (error || !data || data.length === 0) break;
    data.forEach(item => setPartidos.add(item.id_partido));
    if (data.length < PASO) break;
    desde += PASO;
  }

  return setPartidos;
}

async function sincronizarParticipacionesReales() {
    const supabase = obtenerClienteSincronizacion();
  try {
    console.log("--- Iniciando Sincronización de Alineaciones Reales ---");

    const { data: todosPartidos, error: errP } = await supabase
      .from('partido')
      .select('id_partido')
      .order('fecha', { ascending: false });

    if (errP) throw errP;

    // Obtenemos todos los partidos ya cargados paginando adecuadamente
    const setCargados = await obtenerPartidosConAlineacion(supabase);
    const pendientes = todosPartidos.filter(p => !setCargados.has(p.id_partido));

    console.log(` Partidos totales: ${todosPartidos.length} | Ya sincronizados: ${setCargados.size} | Pendientes: ${pendientes.length}`);

    if (pendientes.length === 0) {
      console.log(" Todo está al día. Los 380 partidos ya tienen sus alineaciones cargadas.");
      return;
    }

    const LIMITE_TANDA = 40; 
    const tanda = pendientes.slice(0, LIMITE_TANDA);

    console.log(` Procesando tanda de ${tanda.length} partidos pendientes...`);

    for (let p of tanda) {
      const idPartido = p.id_partido;
      console.log(` -> Solicitando alineaciones para el partido ${idPartido}...`);

      const url = `https://v3.football.api-sports.io/fixtures/lineups?fixture=${idPartido}`;
      const respuesta = await axios.get(url, apiFootballConfig);
      const lineups = respuesta.data.response; 

      if (!lineups || lineups.length === 0) {
        console.log(`    [!] No hay alineaciones disponibles en la API para el partido ${idPartido}.`);
        continue;
      }

      const loteParticipaciones = [];
      const loteJugadoresParaUpsert = [];

      lineups.forEach(teamLineup => {
        const idEquipo = teamLineup.team.id;

        const procesarLista = (lista, esTitular) => {
          lista.forEach(item => {
            loteJugadoresParaUpsert.push({
              id_jugador: item.player.id,
              nombre: item.player.name,
              posicion: item.player.pos || 'Unknown'
            });

            loteParticipaciones.push({
              id_partido: idPartido,
              id_jugador: item.player.id,
              id_equipo: idEquipo,
              titular: esTitular,
              posicion_campo: item.player.pos || null,
              grid: item.player.grid || null
            });
          });
        };

        procesarLista(teamLineup.startXI, true);
        procesarLista(teamLineup.substitutes, false);
      });

      // Deduplicación en memoria para evitar colisiones en PostgreSQL
      const jugadoresUnicos = Array.from(
        new Map(loteJugadoresParaUpsert.map(j => [j.id_jugador, j])).values()
      );
      const participacionesUnicas = Array.from(
        new Map(loteParticipaciones.map(part => [`${part.id_partido}_${part.id_jugador}`, part])).values()
      );

      if (jugadoresUnicos.length > 0) {
        const { error: errJug } = await supabase
          .from('jugador')
          .upsert(jugadoresUnicos, { onConflict: 'id_jugador' });

        if (errJug) {
          console.error(`    Error al registrar jugadores del partido ${idPartido}:`, errJug.message);
          continue; 
        }
      }

      if (participacionesUnicas.length > 0) {
        const { error: errIns } = await supabase
          .from('participacion')
          .upsert(participacionesUnicas, { onConflict: 'id_partido, id_jugador' });

        if (errIns) {
          console.error(`    Error al insertar participaciones del partido ${idPartido}:`, errIns.message);
        } else {
          console.log(`    Éxito: ${participacionesUnicas.length} jugadores registrados/actualizados.`);
        }
      }

      await new Promise(r => setTimeout(r, 7000));
    }

    console.log("--- Sincronización de alineaciones finalizada ---");

  } catch (error) {
    console.error("Error crítico en sincronizarParticipacionesReales:", error.message);
  }
}

module.exports = {
  sincronizarParticipaciones: sincronizarParticipacionesReales
};

