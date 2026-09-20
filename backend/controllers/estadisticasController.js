const supabase = require('../config/supabaseClient');
const { sincronizarEventosPartido } = require('../services/eventoService');

//Obtener el ranking de maximos goleadores
const getRankingGoleadores = async (req, res) => {
    try {
        const limite = req.query.limite ? parseInt(req.query.limite) : 20;
        console.log(`-> Peticion recibida: GET /api/estadisticas/goleadores | Limite: ${limite}`);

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
                const id = evento.id_jugador;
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
                .sort((a, b) => b.goles - a.goles)
                .slice(0, limite);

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

// Obtener el ranking de jugadores con más tarjetas
const getRankingTarjetas = async (req, res) => {
    try {
        const limite = req.query.limite ? parseInt(req.query.limite) : 20;
        console.log(`-> Petición recibida: GET /api/estadisticas/tarjetas | Limite: ${limite}`);

        // Traemos todos los eventos que sean de tipo TARJETA_AMARILLA o TARJETA_ROJA
        const { data, error } = await supabase
            .from('evento_partido')
            .select(`
                id_jugador,
                tipo_evento,
                jugador:id_jugador (
                    nombre,
                    posicion
                )
            `)
            .in('tipo_evento', ['TARJETA_AMARILLA', 'TARJETA_ROJA']);

        if (error) throw error;

        const conteoTarjetas = {};

        // Agrupamos y contamos por jugador
        data.forEach(evento => {
            const id = evento.id_jugador;
            const nombreJugador = evento.jugador?.nombre || 'Jugador Desconocido';
            const posicionJugador = evento.jugador?.posicion || '-';
            const tipo = evento.tipo_evento;

            // Si el jugador no está en el mapa, lo inicializamos
            if (!conteoTarjetas[id]) {
                conteoTarjetas[id] = {
                    id_jugador: id,
                    nombre: nombreJugador,
                    posicion: posicionJugador,
                    amarillas: 0,
                    rojas: 0,
                    puntos_penalizacion: 0 // Para poder ordenar el ranking con criterio
                };
            }

            // Sumamos según el tipo de tarjeta
            if (tipo === 'TARJETA_AMARILLA') {
                conteoTarjetas[id].amarillas += 1;
                conteoTarjetas[id].puntos_penalizacion += 1; // 1 punto por amarilla
            } else if (tipo === 'TARJETA_ROJA') {
                conteoTarjetas[id].rojas += 1;
                conteoTarjetas[id].puntos_penalizacion += 3; // 3 puntos por roja (directa o doble)
            }
        });

        // Convertimos a array y ordenamos de MÁS puntos de penalización a MENOS
        const rankingTarjetas = Object.values(conteoTarjetas)
            .sort((a, b) => b.puntos_penalizacion - a.puntos_penalizacion)
            .slice(0, limite);

        res.status(200).json({
            exito: true,
            datos: rankingTarjetas
        });

    } catch (error) {
        console.error("❌ Error al obtener el ranking de tarjetas:", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error interno al calcular el ranking de tarjetas.",
            detalle: error.message
        });
    }
};

// Disparar la sincronización externa desde la API
const sincronizarGolesYTarjetasExt = async (req, res) => {
    try {
        const { idPartido } = req.params; // Pasamos el ID del partido por la URL
        
        if (!idPartido) {
            return res.status(400).json({ exito: false, mensaje: "El ID del partido es obligatorio." });
        }

        const resultado = await sincronizarEventosPartido(parseInt(idPartido));
        
        res.status(200).json(resultado);
    } catch (error) {
        res.status(500).json({
            exito: false,
            mensaje: "Error al sincronizar datos con el proveedor externo",
            detalle: error.message
        });
    }
};

const getRankingAsistencias = async (req, res) => {
    try {
        const limite = req.query.limite ? parseInt(req.query.limite) : 20;
        console.log(`-> Peticion recibida: GET /api/estadisticas/asistencias | Limite: ${limite}`);

        //Hacemos la consulta a la tabla filtrando por asistencias
        const { data, error } = await supabase
            .from('evento_partido')
            .select(`
                id_jugador,
                jugador: id_jugador (
                    nombre,
                    posicion
                )
            `)
            .eq('tipo_evento', 'ASISTENCIA');

        if (error) throw error;

        const conteoAsistentes = {};

        data.forEach(evento => {
            const id = evento.id_jugador;
            const nombreJugador = evento.jugador?.nombre || 'Jugador Desconocido';
            const posicionJugador = evento.jugador?.posicion || '-';

            if (!conteoAsistentes[id]) {
                conteoAsistentes[id] = {
                    id_jugador: id,
                    nombre: nombreJugador,
                    posicion: posicionJugador,
                    asistencias: 0
                };
            }
            conteoAsistentes[id].asistencias += 1;
        });

        //ordenamos de mayor a menor por asistencias
        const rankingOrdenado = Object.values(conteoAsistentes)
            .sort((a, b) => b.asistencias - a.asistencias)
            .slice(0, limite);

        res.status(200).json({
            exito: true,
            datos: rankingOrdenado
        });
    } catch (error) {
        console.error("Error al obtener el ranking de asistencias:", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error interno del servidor al calcular las asistencias.",
            detalle: error.message
        });
    }
};

module.exports = {
    getRankingGoleadores,
    getRankingTarjetas,
    sincronizarGolesYTarjetasExt,
    getRankingAsistencias
};