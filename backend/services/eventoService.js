const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarEventos() {
    try {
        console.log("--- Iniciando Sincronización de Eventos Reales ---");

        const { data: todosPartidos } = await supabase.from('partido').select('id_partido');
        const { data: yaSincronizados } = await supabase.from('evento_partido').select('id_partido');
        
        const setSincro = new Set(yaSincronizados?.map(e => e.id_partido));
        const pendientes = todosPartidos.filter(p => !setSincro.has(p.id_partido));

        console.log(` Pendientes de eventos: ${pendientes.length}`);

        if (pendientes.length === 0) return;

        const LIMITE_TANDA = 40;
        const tanda = pendientes.slice(0, LIMITE_TANDA);

        for (let p of tanda) {
            const idPartido = p.id_partido;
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

            if (loteJugadoresParaUpsert.length > 0) {
                await supabase.from('jugador').upsert(loteJugadoresParaUpsert, { onConflict: 'id_jugador' });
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
