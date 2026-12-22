const supabase = require('../config/supabaseClient');

const obtenerJugadores = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('jugador')
            .select('*');

        if (error) throw error;
        res.status(200).json({exito: true, total: data.length, datos: data});
    } catch (error){
        res.status(500).json({ exito:false, mensaje: error.message });
    }
};

const obtenerDetalleJugador = async (req, res) => {
    try {
        const { id } = req.params;

        const { data: jugador, error: errorJugador } = await supabase
            .from('jugador')
            .select('*')
            .eq('id_jugador', id)
            .single();

        if (errorJugador) throw errorJugador;

        const { data: eventos, error: errorEventos } = await supabase
            .from('evento_partido')
            .select('tipo_evento')
            .eq('id_jugador', id);

        if (errorEventos) throw errorEventos;

        const estadisticas = { goles: 0, asistencias: 0, amarillas: 0, rojas: 0 };
        if (eventos) {
            eventos.forEach(e => {
                if (e.tipo_evento === 'GOL') estadisticas.goles++;
                if (e.tipo_evento === 'ASISTENCIA') estadisticas.asistencias++;
                if (e.tipo_evento === 'TARJETA_AMARILLA') estadisticas.amarillas++;
                if (e.tipo_evento === 'TARJETA_ROJA') estadisticas.rojas++;
            });
        }

        const { data: participaciones, error: errorPart } = await supabase
            .from('participacion')
            .select(`
                id_participacion,
                partido!id_partido (jornada),
                votacion_jugador (nota),
                equipo!id_equipo (id_equipo, nombre, logo_url)
            `)
            .eq('id_jugador', id);

        if (errorPart) throw errorPart;

        const rendimientoJornadas = Array(38).fill(null);
        let clubActual = { nombre: 'Sin Club', logo_url: '' };

        let totalVotosJugador = 0;
        let sumaNotasJugador = 0;

        if (participaciones && participaciones.length > 0) {
            const ultimaPart = participaciones[participaciones.length - 1];
            if (ultimaPart.equipo) {
                clubActual = ultimaPart.equipo;
            }

            const votosPorJornada = {};
            participaciones.forEach(p => {
                const jornada = p.partido?.jornada;
                const votos = p.votacion_jugador || [];
                if (votos.length > 0) {
                    votos.forEach(v => {
                        if (v.nota !== null && v.nota !== undefined) {
                            sumaNotasJugador += Number(v.nota);
                            totalVotosJugador++;
                        }
                    });
                }
                if (jornada && votos.length > 0) {
                    if (!votosPorJornada[jornada]) votosPorJornada[jornada] = [];
                    votos.forEach(v => {
                        if (v.nota !== null && v.nota !== undefined) {
                            votosPorJornada[jornada].push(Number(v.nota));
                        }
                    });
                }
            });

            for (const jor in votosPorJornada) {
                const notas = votosPorJornada[jor];
                if (notas.length > 0) {
                    const suma = notas.reduce((acc, n) => acc + n, 0);
                    const index = Number(jor) - 1;
                    if (index >= 0 && index < 38) {
                        rendimientoJornadas[index] = Number((suma / notas.length).toFixed(2));
                    }
                }
            }
        }

        const notaGeneralJugador = totalVotosJugador > 0 ? Number((sumaNotasJugador / totalVotosJugador).toFixed(1)) : null;

        res.status(200).json({
            exito: true,
            datos: {
                id_jugador: jugador.id_jugador,
                nombre: jugador.nombre,
                posicion: jugador.posicion,
                foto_url: jugador.foto_url || jugador.foto || null,
                club: clubActual,
                nota_general: notaGeneralJugador,
                total_votos: totalVotosJugador,
                estadisticas,
                rendimiento: rendimientoJornadas
            }
        });
    } catch (error) {
        console.error("Error al obtener detalle del jugador:", error);
        res.status(500).json({ exito: false, mensaje: error.message });
    }
};

module.exports = {
    obtenerJugadores,
    obtenerDetalleJugador
};
