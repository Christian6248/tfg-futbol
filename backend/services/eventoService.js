const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarEventos() {
    try {
        console.log(" Iniciando sincronización masiva de eventos de partidos...");

        // 1. Nos traemos de Supabase los IDs de los partidos que ya tienes registrados
        const { data: partidos, error: errorPartidos } = await supabase
            .from('partido')
            .select('id_partido');

        if (errorPartidos) throw errorPartidos;

        if (!partidos || partidos.length === 0) {
            console.log(" No hay partidos guardados en la base de datos para sincronizar.");
            return;
        }

        console.log(` Se han encontrado ${partidos.length} partidos en tu base de datos.`);

        // 2. Recorremos cada partido para extraer sus goles y tarjetas de la API externa
        for (let partido of partidos) {
            const idPartidoReal = partido.id_partido;
            console.log(`\n Descargando eventos del partido API-Football ID: ${idPartidoReal}...`);

            const url = `https://v3.football.api-sports.io/fixtures/events?fixture=${idPartidoReal}`;
            const respuesta = await axios.get(url, apiFootballConfig);
            const listaEventosAPI = respuesta.data.response;

            if (!listaEventosAPI || listaEventosAPI.length === 0) {
                console.log(`   El partido ${idPartidoReal} no tiene eventos registrados.`);
                continue;
            }

            console.log(`  ${listaEventosAPI.length} eventos recuperados. Procesando...`);

            for (let item of listaEventosAPI) {
                let tipoEstandarizado = null;

                if (item.type === 'Goal') {
                    tipoEstandarizado = 'GOL';
                } else if (item.type === 'Card') {
                    if (item.detail === 'Yellow Card') {
                        tipoEstandarizado = 'TARJETA_AMARILLA';
                    } else if (item.detail === 'Red Card') {
                        tipoEstandarizado = 'TARJETA_ROJA';
                    }
                } else if (item.detail === 'Goal-Assist') {
                    tipoEstandarizado = 'ASISTENCIA';
                }

                if (!tipoEstandarizado) continue;

                // Hacemos el upsert en la tabla evento_partido de Supabase
                const { error: errorUpsert } = await supabase
                    .from('evento_partido')
                    .upsert({
                        id_partido: idPartidoReal,
                        id_jugador: item.player.id, 
                        tipo_evento: tipoEstandarizado,
                        minuto: item.time.elapsed
                    });

                if (errorUpsert) {
                    console.error(` Error en evento del min ${item.time.elapsed} (Jugador ${item.player.id}):`, errorUpsert.message);
                }
            }
            console.log(` Partido ${idPartidoReal} sincronizado correctamente.`);
        }

        console.log("\n Sincronización masiva de eventos finalizada con éxito.");

    } catch (error) {
        console.error(" Ocurrió un error general en el servicio de eventos:", error.message);
    }
}

module.exports = {
    sincronizarEventos 
};