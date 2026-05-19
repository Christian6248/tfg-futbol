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
        const { data, error } = await supabase
            .from('jugador')
            .select('*')
            .eq('id_jugador', id) // Filtra por el ID del jugador
            .single();

        if (error) throw error;
        res.status(200).json({ exito: true, datos: data });
    } catch (error) {
        res.status(500).json({ exito:false, mansaje: error.mensage });
    }
};

module.exports = {
    obtenerJugadores,
    obtenerDetalleJugador
};
