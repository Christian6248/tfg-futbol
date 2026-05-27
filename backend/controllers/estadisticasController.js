const supabase = require('../config/supabaseClient');

//Obtener el ranking de maximos goleadores
const getRankingGoleadores = async (req, res) => {
    try {
        console.log("-> Peticion recibida: GET /api/estadisticas/goleadores");

        //Hacemos la consulta a la tBL evento_partido filtrando por goles
        const { data, error } = await supabase
            .from('evento_partido')
            .select(`
                id_jugador,
                jugador: id_jugador (
                    nombre,
                    posicion
                    )
                `)
                .eq('tipo_evento', 'GOL');

            if (error) throw error;

            const conteoGoleadores = {};

            data.forEach(evento => {
                const id = evento.idjugador;
                const nombreJugador = evento.jugador?.nombre || 'Jugador Desconocido';
                const posicionJugador = evento.jugador?.posicion || '-';

                if (!conteoGoleadores[id]) {
                    conteoGoleadores[id] = {
                        id_jugador: id,
                        nombre: nombreJugador,
                        posicion: posicionJugador,
                        goles: 0
                    };
                }
                conteoGoleadores[id].goles += 1;
            });

            const rankingOrdenado = Object.values(conteoGoleadores)
                .sort((a, b) => b.goles - a.goles);

            res.status(200).json({
                exito: true,
                datos: rankingOrdenado
            });
    } catch (error) {
        console.error("Error al obtener el ranking de goleadores: ", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error interno del servidor al calcular las estadisticas.",
            detalle: error.message
        });
    }
};

module.exports = {
    getRankingGoleadores
};