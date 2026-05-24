const supabase = require('../config/supabaseClient');

//Funcion para obtener todos los partidos
const obtenerPartidos = async (req, res) => {
    try {
        console.log(" -> Petición recibida: GET /api/partidos");

        //Pedimos a Supabase todos los partidos ordenados por fecha
        const {data: partidos, error } = await supabase
            .from('partido')
            .select('*')
            .order('jornada', { ascending: true })
            .order('fecha', { ascending: true });

        if (error) throw error;

        //si todo va bien, devolvemos un estado 200(ok) con los datos en formato JSON
        res.status(200).json({
            exito: true,//indica que la operación fue exitosa
            total: partidos.length,//cantidad de partidos devueltos
            datos: partidos//los datos reales de los partidos
        });
    } catch (error) {
        console.error("Error al obtener los partidos:", error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error al obtener los partidos",
            detalle: error.message
        });
    }
}

//obtener un partido con sus jugadores (alineación)
const obtenerDetallePartido = async (req, res) => {
    try {
        const {id} = req.params; //extraemos el id del partido de la url
        console.log(`-> Peticion recibida: GET /api/partidos/${id}`);

        //pedimos a Supabase el partido con ese id, y le decimos que nos incluya las participaciones y los datos de los jugadores relacionados
        const {data, error} = await supabase
            .from('partido')
            .select(`
                *,
                participacion (
                    titular,
                    posicion_campo,
                    grid,
                    jugador (
                        id_jugador,
                        nombre,
                        posicion
                    )
                )
            `)
            .eq('id_partido', id)//filtramos por el id del partido
            .single(); //queremos solo un objeto, no un array

        if (error) throw error;
        if(!data) return res.status(404).json({
            exito: false,
            mensaje: "Partido no encontrado"
        });
        res.status(200).json({
            exito: true,
            datos: data
        });
    } catch (error) {
        console.error(`Error al obtener el detalle del partido`, error.message);
        res.status(500).json({
            exito: false,
            mensaje: "Error al obtener el detalle del partido",
            detalle: error.message
        });
    }
}

module.exports = {
    obtenerPartidos,
    obtenerDetallePartido
};