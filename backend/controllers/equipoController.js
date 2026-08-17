const supabase = require('../config/supabaseClient');

const obtenerEquipos = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('equipo')
            .select('*')
            .order('nombre', { ascending: true });

        if (error) throw error;
        res.status(200).json({ exito: true, datos: data });
    } catch (error) {
        res.status(500).json({ exito: false, mensaje: error.message });
    }
};

const obtenerDetalleEquipo = async (req, res) => {
    try {
        const { id } = req.params;
        
        const { data: equipo, error: errorEquipo } = await supabase
            .from('equipo')
            .select('*')
            .eq('id_equipo', id)
            .single();

        if (errorEquipo) throw errorEquipo;

        const { data: participaciones, error: errorJugadores } = await supabase
            .from('participacion')
            .select(`
                id_participacion,
                id_jugador,
                jugador (id_jugador, nombre, posicion),
                votacion_jugador (nota)
            `)
            .eq('id_equipo', id);

        if (errorJugadores) throw errorJugadores;

        const jugadoresUnicos = [];
        const mapaJugadores = new Set();
        const statsJugadores = {};

        if (participaciones) {
            participaciones.forEach(p => {
                const jug = Array.isArray(p.jugador) ? p.jugador[0] : p.jugador;
                if (!jug) return;

                if (!mapaJugadores.has(jug.id_jugador)) {
                    mapaJugadores.add(jug.id_jugador);
                    jugadoresUnicos.push(jug);
                }

                if (!statsJugadores[jug.id_jugador]) {
                    statsJugadores[jug.id_jugador] = {
                        id_jugador: jug.id_jugador,
                        nombre: jug.nombre,
                        posicion: jug.posicion,
                        sumaNotas: 0,
                        totalVotos: 0
                    };
                }

                const votos = p.votacion_jugador || [];
                votos.forEach(v => {
                    if (v.nota !== null && v.nota !== undefined) {
                        statsJugadores[jug.id_jugador].sumaNotas += Number(v.nota);
                        statsJugadores[jug.id_jugador].totalVotos += 1;
                    }
                });
            });
        }

        // Calculamos la nota media de cada futbolista
        const listaConMedias = Object.values(statsJugadores).map(j => {
            return {
                id_jugador: j.id_jugador,
                nombre: j.nombre,
                posicion: j.posicion,
                media: j.totalVotos > 0 ? Number((j.sumaNotas / j.totalVotos).toFixed(1)) : null,
                totalVotos: j.totalVotos
            };
        });

        // Ordenamos descendente por media y seleccionamos el Top 3
        const topJugadores = listaConMedias
            .filter(j => j.media !== null && j.totalVotos > 0)
            .sort((a, b) => b.media - a.media)
            .slice(0, 3);

        const { data: partidos, error: errorPartidos } = await supabase
            .from('partido')
            .select(`*, votacion_partido (nota_partido)`)
            .or(`id_equipo_local.eq.${id},id_equipo_visitante.eq.${id}`)
            .order('jornada', { ascending: true });

        if (errorPartidos) throw errorPartidos;

        let sumaNotasEquipo = 0;
        let totalVotosEquipo = 0;

        if (partidos) {
            partidos.forEach(p => {
                const votos = p.votacion_partido || [];
                if (votos.length > 0) {
                    const suma = votos.reduce((acc, v) => acc + (v.nota_partido || 0), 0);
                    p.nota_media = Number((suma / votos.length).toFixed(2));
                    sumaNotasEquipo += suma;
                    totalVotosEquipo += votos.length;
                } else {
                    p.nota_media = null;
                }
            });
        }

        const { data: todosEquipos, error: errorTodos } = await supabase
            .from('equipo')
            .select('id_equipo, nombre, logo_url');

        if (!errorTodos && todosEquipos) {
            const elMapa = {};
            todosEquipos.forEach(e => { elMapa[e.id_equipo] = e; });
            
            partidos.forEach(p => {
                p.local = elMapa[p.id_equipo_local] || { nombre: 'Local', logo_url: '' };
                p.visitante = elMapa[p.id_equipo_visitante] || { nombre: 'Visitante', logo_url: '' };
            });
        }

        equipo.jugadores = listaConMedias;
        equipo.topJugadores = topJugadores;
        equipo.partidos = partidos || [];
        equipo.nota_general = totalVotosEquipo > 0 ? Number((sumaNotasEquipo / totalVotosEquipo).toFixed(1)) : null;
        equipo.total_votos = totalVotosEquipo;

        res.status(200).json({ exito: true, datos: equipo });
    } catch (error) {
        console.error("Error al obtener detalle del equipo:", error);
        res.status(500).json({ exito: false, mensaje: error.message });
    } 
};

module.exports = {
    obtenerEquipos,
    obtenerDetalleEquipo
};