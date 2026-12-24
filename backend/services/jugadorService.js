const axios = require('axios');
const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarJugadores() {
    const supabase = obtenerClienteSincronizacion();
    try{
        console.log("Paso 1: Leyendo los equipos de nuestra base de datos...");

        //Le decimos a Supabase devuelveme solo la columna id_equipo de la tabla equipos
        const {data: equipos, error: errorEquipos} = await supabase
            .from('equipo')
            .select('id_equipo');

        if(errorEquipos) throw errorEquipos;

        console.log(`Se han encontrado ${equipos.length} equipos en la base de datos.`);

        //paso 2: Recooremos cada equipo encontrado
        for(let equipo of equipos){
            const idEquipo = equipo.id_equipo;
            console.log(`Descargandoplantilla del equipo con id ${idEquipo}...`);

            //paso 3: Llamada a la API (pedimos la pagina 1)
            const url = `https://v3.football.api-sports.io/players?team=${idEquipo}&season=2022&page=1`;
            const respuesta = await axios.get(url, apiFootballConfig);
            const listaJugadores = respuesta.data.response;

            if (!listaJugadores || listaJugadores.length === 0) {
                console.log(`   ->  No se encontraron jugadores para el equipo ${idEquipo}.`);
                continue;
            }

            //paso 4: transformacion (limpiamos los datos)
            const jugadoresParaGuardar = listaJugadores.map(item => {
                return {
                    id_jugador: item.player.id,
                    nombre: item.player.name,
                    posicion: item.statistics[0].games.position
                };
            });

            //paso 5: guardamos en la base de datos
            const {error: errorGuardar} = await supabase
                .from('jugador')
                .upsert(jugadoresParaGuardar);

            if (errorGuardar) {
                console.error(`Error al guardar los jugadores del equipo ${idEquipo}:`, errorGuardar);
            } else {
                console.log(`  -> Plantilla guardada (${jugadoresParaGuardar.length} jugadores)`);
            }

            await new Promise(resolve => setTimeout(resolve, 7000)); //esperamos 7 segundos entre cada llamada para no saturar la API
        }

        console.log("Sincronización de jugadores completada.");
        
    } catch (error) {
        console.error("Error durante la sincronización de jugadores:", error.message);
    }
}

module.exports = {
    sincronizarJugadores
};
