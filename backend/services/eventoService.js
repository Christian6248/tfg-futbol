const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarEventos() {
    try {
        console.log(" Iniciando sincronización masiva de eventos de partidos...");

        // Obtener todos los partidos registrados en el sistema
        const { data: partidos, error: errorPartidos } = await supabase
            .from('partido')
            .select('id_partido');

        if (errorPartidos) throw errorPartidos;

        if (!partidos || partidos.length === 0) {
            console.log(" No hay partidos guardados en la base de datos.");
            return;
        }

        // SOLUCIÓN AL LÍMITE DE 1000: Paginación para recuperar TODO el histórico procesado
        console.log(" Analizando el almacén completo de eventos en Supabase...");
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

        // Filtrar los partidos que realmente están pendientes
        const pendientes = partidos
            .map(p => p.id_partido)
            .filter(id => !setProcesados.has(id));

        console.log(` Estadísticas de carga: En DB: ${partidos.length} | Blindados: ${setProcesados.size} | Pendientes reales: ${pendientes.length}`);

        if (pendientes.length === 0) {
            console.log(" Todos los partidos están al día. Cero llamadas gastadas a la API.");
            return;
        }

        // Límite prudencial por ejecución para controlar el Rate Limit
        const LIMITE_TANDA = 30;
        const partidosAProcesar = pendientes.slice(0, LIMITE_TANDA);

        console.log(` Procesando una tanda de ${partidosAProcesar.length} partidos de forma secuencial...`);

        for (let idPartido of partidosAProcesar) {
            console.log(`\n Descargando acta del partido ID: ${idPartido}...`);

            const url = `https://v3.football.api-sports.io/fixtures/events?fixture=${idPartido}`;
            const respuesta = await axios.get(url, apiFootballConfig);
            const listaEventosAPI = respuesta.data.response;

            const loteEventosPartido = [];

            // Si el partido quedó 0-0 y sin tarjetas, metemos un flag para no re-procesarlo
            if (!listaEventosAPI || listaEventosAPI.length === 0) {
                loteEventosPartido.push({
                    id_partido: idPartido,
                    id_jugador: null,
                    tipo_evento: 'SINCRO_OK',
                    minuto: 0
                });
            } else {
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
                    }

                    // Guardamos el evento principal (Gol o Tarjeta)
                    if (tipoEstandarizado && item.player?.id) {
                        loteEventosPartido.push({
                            id_partido: idPartido,
                            id_jugador: item.player.id, 
                            tipo_evento: tipoEstandarizado,
                            minuto: item.time.elapsed || 0
                        });
                    }

                    // Si es un gol y la API reporta un asistente, lo extraemos e insertamos en el mismo lote
                    if (item.type === 'Goal' && item.assist?.id) {
                        loteEventosPartido.push({
                            id_partido: idPartido,
                            id_jugador: item.assist.id,
                            tipo_evento: 'ASISTENCIA',
                            minuto: item.time.elapsed || 0
                        });
                    }
                }
            }

            if (loteEventosPartido.length > 0) {
                await supabase.from('evento_partido').delete().eq('id_partido', idPartido);

                const { error: errorInsert } = await supabase
                    .from('evento_partido')
                    .insert(loteEventosPartido);

                if (errorInsert) {
                    console.error(`  Error al guardar eventos del partido ${idPartido}:`, errorInsert.message);
                } else {
                    console.log(`  Partido ${idPartido} guardado y blindado con éxito (${loteEventosPartido.length} registros).`);
                }
            }

            // Ventana de tiempo prudencial para respetar los servidores de la API
            await new Promise(r => setTimeout(r, 3000));
        }

        console.log("\n Sincronización de la tanda finalizada con éxito.");

    } catch (error) {
        console.error(" Ocurrió un error general en el servicio de eventos:", error.message);
    }
}

module.exports = {
    sincronizarEventos 
};