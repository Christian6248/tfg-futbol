const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');


async function sincronizarParticipacionesReales() {
  try {
    console.log("--- Iniciando Sincronización de Alineaciones Reales ---");

    const { data: todosPartidos, error: errP } = await supabase
      .from('partido')
      .select('id_partido')
      .order('fecha', { ascending: false });

    if (errP) throw errP;

    const { data: yaCargados } = await supabase
      .from('participacion')
      .select('id_partido');
    
    const setCargados = new Set(yaCargados?.map(p => p.id_partido));
    const pendientes = todosPartidos.filter(p => !setCargados.has(p.id_partido));

    console.log(` Partidos totales: ${todosPartidos.length} | Ya sincronizados: ${setCargados.size} | Pendientes: ${pendientes.length}`);

    if (pendientes.length === 0) {
      console.log(" Todo está al día.");
      return;
    }

    const LIMITE_TANDA = 40; 
    const tanda = pendientes.slice(0, LIMITE_TANDA);

    console.log(` Procesando ${tanda.length} partidos...`);

    for (let p of tanda) {
      const idPartido = p.id_partido;
      console.log(` -> Solicitando alineaciones para el partido ${idPartido}...`);

      const url = `https://v3.football.api-sports.io/fixtures/lineups?fixture=${idPartido}`;
      const respuesta = await axios.get(url, apiFootballConfig);
      const lineups = respuesta.data.response; 

      if (!lineups || lineups.length === 0) {
        console.log(`    [!] No hay alineaciones para el partido ${idPartido}.`);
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
              posicion_campo: item.player.pos,
              grid: item.player.grid || null
            });
          });
        };

        procesarLista(teamLineup.startXI, true);
        procesarLista(teamLineup.substitutes, false);
      });

      if (loteJugadoresParaUpsert.length > 0) {
        const { error: errJug } = await supabase
          .from('jugador')
          .upsert(loteJugadoresParaUpsert, { onConflict: 'id_jugador' });

        if (errJug) {
          console.error(`    Error al registrar jugadores del partido ${idPartido}:`, errJug.message);
          continue; 
        }

        const { error: errIns } = await supabase
          .from('participacion')
          .insert(loteParticipaciones);

        if (errIns) {
          console.error(`    Error al insertar participaciones del partido ${idPartido}:`, errIns.message);
        } else {
          console.log(`    Éxito: ${loteParticipaciones.length} jugadores registrados.`);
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
