const axios = require('axios');
const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
const apiFootballConfig = require('../config/apiFootball');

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

async function obtenerPartidosConEventos(supabase) {
    const setEventos = new Set();
    let desde = 0;
    const PASO = 1000;

    while (true) {
        const { data, error } = await supabase
            .from('evento_partido')
            .select('id_partido')
            .range(desde, desde + PASO - 1);

        if (error || !data || data.length === 0) break;
        data.forEach(item => setEventos.add(item.id_partido));
        if (data.length < PASO) break;
        desde += PASO;
    }

    return setEventos;
}

async function sincronizarEventos() {
    const supabase = obtenerClienteSincronizacion();
    try {
        console.log("--- Iniciando Sincronización de Eventos Reales ---");

        // 1. Buscamos partidos que YA tengan alineación registrada (participacion)
        const setPartidosConAlineacion = await obtenerPartidosConAlineacion(supabase);
            
        if (setPartidosConAlineacion.size === 0) {
            console.log(" Aún no hay partidos con alineaciones cargadas. Esperando...");
            return;
        }

        // 2. Buscamos partidos que ya tengan eventos registrados
        const setSincro = await obtenerPartidosConEventos(supabase);

        // 3. Filtramos: Tiene alineación && NO tiene eventos
        const pendientesIds = Array.from(setPartidosConAlineacion).filter(id => !setSincro.has(id));

        console.log(` Partidos con alineación: ${setPartidosConAlineacion.size} | Con eventos: ${setSincro.size} | Pendientes de eventos: ${pendientesIds.length}`);

        if (pendientesIds.length === 0) {
            console.log(" Todos los eventos están al día.");
            return;
        }

        const LIMITE_TANDA = 40;
        const tanda = pendientesIds.slice(0, LIMITE_TANDA);

        for (let idPartido of tanda) {
            console.log(` -> Descargando eventos del partido ${idPartido}...`);

            const url = `https://v3.football.api-sports.io/fixtures/events?fixture=${idPartido}`;
            const respuesta = await axios.get(url, apiFootballConfig);
            const eventosAPI = respuesta.data.response;

            const loteEventos = [];
            const loteJugadoresParaUpsert = [];

            if (!eventosAPI || eventosAPI.length === 0) {
                loteEventos.push({ id_partido: idPartido, id_jugador: null, tipo_evento: 'SINCRO_OK', minuto: 0 });
            } else {
                eventosAPI.forEach(item => {
                    let tipo = null;
                    if (item.type === 'Goal') tipo = 'GOL';
                    else if (item.type === 'Card' && item.detail === 'Yellow Card') tipo = 'TARJETA_AMARILLA';
                    else if (item.type === 'Card' && item.detail === 'Red Card') tipo = 'TARJETA_ROJA';

                    if (tipo && item.player?.id) {
                        loteJugadoresParaUpsert.push({
                            id_jugador: item.player.id,
                            nombre: item.player.name,
                            posicion: 'Unknown'
                        });

                        loteEventos.push({
                            id_partido: idPartido,
                            id_jugador: item.player.id,
                            tipo_evento: tipo,
                            minuto: item.time.elapsed || 0
                        });
                    }

                    if (item.type === 'Goal' && item.assist?.id) {
                        loteJugadoresParaUpsert.push({
                            id_jugador: item.assist.id,
                            nombre: item.assist.name,
                            posicion: 'Unknown'
                        });

                        loteEventos.push({
                            id_partido: idPartido,
                            id_jugador: item.assist.id,
                            tipo_evento: 'ASISTENCIA',
                            minuto: item.time.elapsed || 0
                        });
                    }
                });
            }

            // Deduplicación en memoria para jugadores
            const jugadoresUnicos = Array.from(
                new Map(loteJugadoresParaUpsert.map(j => [j.id_jugador, j])).values()
            );

            if (jugadoresUnicos.length > 0) {
                await supabase.from('jugador').upsert(jugadoresUnicos, { onConflict: 'id_jugador' });
            }

            if (loteEventos.length > 0) {
                await supabase.from('evento_partido').insert(loteEventos);
                console.log(`    OK: ${loteEventos.length} registros guardados.`);
            }

            await new Promise(r => setTimeout(r, 7000));
        }

    } catch (error) {
        console.error("Error en sincronizarEventos:", error.message);
    }
}

module.exports = { sincronizarEventos };

