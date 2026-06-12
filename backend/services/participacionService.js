const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarEventosReales() {
  try {
    console.log(" Buscando partidos registrados para descargar actas de eventos reales...");

    //Obtener todos los partidos de tu base de datos
    const { data: partidosEnDb, error: errPartidos } = await supabase
      .from('partido')
      .select('id_partido');

    if (errPartidos) throw errPartidos;
    if (!partidosEnDb || partidosEnDb.length === 0) {
      console.log("No hay partidos en la base de datos.");
      return;
    }

    console.log(" Analizando qué partidos ya tienen su acta blindada en Supabase...");
    const setProcesados = new Set();
    let desde = 0;
    let hasta = 999;
    let cargandoHistorial = true;

    while (cargandoHistorial) {
      const { data: registros, error: errorHistorial } = await supabase
        .from('evento_partido')
        .select('id_partido')
        .range(desde, hasta);

      if (errorHistorial) throw errorHistorial;

      if (!registros || registros.length === 0) {
        cargandoHistorial = false;
      } else {
        registros.forEach(e => setProcesados.add(e.id_partido));
        desde += 1000;
        hasta += 1000;
      }
    }

    // Filtrar los partidos que de verdad están pendientes
    const pendientes = partidosEnDb
      .map(p => p.id_partido)
      .filter(id => !setProcesados.has(id));

    console.log(` Estado del Almacén: ${setProcesados.size} ya listos | ${pendientes.length} pendientes reales.`);

    if (pendientes.length === 0) {
      console.log(" Todo al día. Las actas de todos los partidos están sincronizadas.");
      return;
    }

    // Procesamos de 30 en 30 para cuidar tu tarifa de API-Football
    const LIMITE_TANDA = 30;
    const partidosAProcesar = pendientes.slice(0, LIMITE_TANDA);

    console.log(` Procesando una tanda de ${partidosAProcesar.length} partidos pendientes secuencialmente...`);

    for (let idPartido of partidosAProcesar) {
      console.log(`\n -> Solicitando eventos del partido ID: ${idPartido}...`);

      const url = `https://v3.football.api-sports.io/fixtures/events?fixture=${idPartido}`;
      const respuesta = await axios.get(url, apiFootballConfig);
      const eventosApi = respuesta.data.response;

      const loteEventosPartidos = [];

      // Si el partido quedó 0-0 y sin tarjetas, metemos el flag de control para darlo por cerrado
      if (!eventosApi || eventosApi.length === 0) {
        console.log(`    -> Partido sin incidencias (0-0 limpio). Marcando como completado.`);
        loteEventosPartidos.push({
          id_partido: Number(idPartido),
          id_jugador: null,
          tipo_evento: 'SINCRO_OK',
          minuto: 0
        });
      } else {
        eventosApi.forEach(ev => {
          const minuto = ev.time.elapsed;
          const idJugador = ev.player?.id;

          if (!idJugador) return;

          if (ev.type === 'Goal') {
            loteEventosPartidos.push({
              id_partido: Number(idPartido),
              id_jugador: idJugador,
              tipo_evento: 'GOL',
              minuto: minuto
            });

            if (ev.assist?.id) {
              loteEventosPartidos.push({
                id_partido: Number(idPartido),
                id_jugador: ev.assist.id,
                tipo_evento: 'ASISTENCIA',
                minuto: minuto
              });
            }
          }

          if (ev.type === 'Card') {
            if (ev.detail === 'Yellow Card') {
              loteEventosPartidos.push({
                id_partido: Number(idPartido),
                id_jugador: idJugador,
                tipo_evento: 'TARJETA_AMARILLA',
                minuto: minuto
              });
            } else if (ev.detail === 'Red Card') {
              loteEventosPartidos.push({
                id_partido: Number(idPartido),
                id_jugador: idJugador,
                tipo_evento: 'TARJETA_ROJA',
                minuto: minuto
              });
            }
          }
        });
      }

      if (loteEventosPartidos.length > 0) {
        await supabase.from('evento_partido').delete().eq('id_partido', idPartido);
        
        const { error: errIns } = await supabase.from('evento_partido').insert(loteEventosPartidos);
        if (errIns) {
          console.error(` Error insertando eventos del partido ${idPartido}:`, errIns.message);
        } else {
          console.log(`    Éxito: Partido ${idPartido} sincronizado y blindado.`);
        }
      }

      // Ventana de tiempo prudencial para el Rate Limit de la API externa
      await new Promise(r => setTimeout(r, 3000));
    }

    console.log("\n Sincronización de la tanda de actas reales finalizada con éxito.");

  } catch (e) {
    console.error("Error crítico en el servicio de eventos:", e.message);
  }
}

sincronizarEventosReales();

module.exports = {
    sincronizarParticipaciones: sincronizarEventosReales
};