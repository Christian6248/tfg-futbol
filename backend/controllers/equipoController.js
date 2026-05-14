const supabase = require('../config/supabaseClient');

const obtenerEquipos = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('equipos')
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
        //Aqui traemos el equipo y todos sus jugadores
        const { data, error } = await supabase
            .from('equipo')
            .select(`
                *,
                jugador (*)
                `) // El asterisco (*) indica que queremos todos los campos de la tabla 'equipo' y de la tabla 'jugador'
            .eq('id_equipo', id)// Filtra por el ID del equipo
            .single();// indica que esperamos un solo resultado (en este caso, un solo equipo)

        if (error) throw error;
        res.status(200).json({exito: true, datos: data });
    } catch (error) {
        res.status(500).json({ exito:false, mensaje: error.message });
    } 
}

module.exports = {
    obtenerEquipos,
    obtenerDetalleEquipo
};