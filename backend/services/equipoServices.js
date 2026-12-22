const axios = require('axios');
const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarEquipos() {
    const supabase = obtenerClienteSincronizacion();
    try {
        console.log(" Conectando con API-Football...");
        const url = 'https://v3.football.api-sports.io/teams?league=140&season=2022';

        const respuesta = await axios.get(url, apiFootballConfig);
        const listaEquipos = respuesta.data.response;

        console.log(`Se han descargado ${listaEquipos.length} equipos de la API`);
        console.log("Guardando en Supabase...");

        console.log(`Se han descargado ${listaEquipos.length} equipos de la API`);

        for (let item of listaEquipos){
            const equipo = item.team;
            const { error } = await supabase
                .from('equipo')
                .upsert({
                    id_equipo: equipo.id,
                    nombre: equipo.name,
                    logo_url: equipo.logo
                });
            
                if (error) {
                    console.error(`Error al guardar ${equipo.name}:`, error.message);
                } else {
                    console.log(`  -> Guardado: ${equipo.name}`);
                }
        }
    } catch (error) {
        console.error("Ocurrio un error general:", error.message);
    }
}

module.exports = {
    sincronizarEquipos
};