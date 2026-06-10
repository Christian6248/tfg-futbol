const supabase = require('../config/supabaseClient');

const obtenerEquipos = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('equipo')
            .select('*')
            .order('nombre', { ascending: true });

        if (error) throw error;
        res.status(200).json({exito: true, datos: data});
    } catch (error) {
        res.status(500).json({ exito: false, mensaje: error.message });
    }
};

const obtenerDetalleEquipo = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Datos básicos del equipo
        const { data: equipo, error: errorEquipo } = await supabase
            .from('equipo')
            .select('*')
            .eq('id_equipo', id)
            .single();

        if (errorEquipo) throw errorEquipo;

        // Plantilla oficial a través de la tabla participacion
        const { data: participaciones, error: errorJugadores } = await supabase
            .from('participacion')
            .select(`jugador (id_jugador, nombre, posicion)`)
            .eq('id_equipo', id);

        if (errorJugadores) throw errorJugadores;

        const jugadoresUnicos = [];
        const mapaJugadores = new Set();
        if (participaciones) {
            participaciones.forEach(p => {
                const jug = Array.isArray(p.jugador) ? p.jugador[0] : p.jugador;
                if (jug && !mapaJugadores.has(jug.id_jugador)) {
                    mapaJugadores.add(jug.id_jugador);
                    jugadoresUnicos.push(jug);
                }
            });
        }

        // Historial de partidos del equipo
        const { data: partidos, error: errorPartidos } = await supabase
            .from('partido')
            .select('*')
            .or(`id_equipo_local.eq.${id},id_equipo_visitante.eq.${id}`)
            .order('fecha', { ascending: false });

        if (errorPartidos) throw errorPartidos;

        const { data: todosEquipos, error: errorTodos } = await supabase
            .from('equipo')
            .select('id_equipo, nombre, logo_url');

        if (!errorTodos && todosEquipos) {
            const elMapa = {};
            todosEquipos.forEach(e => { elMapa[e.id_equipo] = e; });
            
            // Asignamos directamente los objetos sin fallas de consultas relacionales
            partidos.forEach(p => {
                p.local = elMapa[p.id_equipo_local] || { nombre: 'Local', logo_url: '' };
                p.visitante = elMapa[p.id_equipo_visitante] || { nombre: 'Visitante', logo_url: '' };
            });
        }

        equipo.jugadores = jugadoresUnicos;
        equipo.partidos = partidos || [];

        res.status(200).json({ exito: true, datos: equipo });
    } catch (error) {
        console.error("Error al obtener detalle del equipo:", error);
        res.status(500).json({ exito: false, mensaje: error.message });
    } 
}

module.exports = {
    obtenerEquipos,
    obtenerDetalleEquipo
};