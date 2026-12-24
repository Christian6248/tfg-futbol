const axios = require('axios');
const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarPartidos() {
    const supabase = obtenerClienteSincronizacion();
    try{
        console.log("Paso 1: leyendo los arbitros de la base de datos...");

        //leemos todos los arbitros para crear un diccionario que nos permita convertir el nombre del arbitro al id que tenemos en la base de datos
        const {data: arbitros, error: errorArbitros} = await supabase
            .from('arbitro')
            .select('id_arbitro, nombre');

        if(errorArbitros) throw errorArbitros;

        //creamos un diccionario en memoria para buscar rapido
        const diccionarioArbitros = {};
        arbitros.forEach(arbitro => {
            diccionarioArbitros[arbitro.nombre] = arbitro.id_arbitro;
        });

        console.log("Paso 2: descargando los partidos de la API...");
        const url = `https://v3.football.api-sports.io/fixtures?league=140&season=2022`;
        const respuesta = await axios.get(url, apiFootballConfig);
        const listaPartidos = respuesta.data.response;

        console.log(`Descargados ${listaPartidos.length} partidos. Procesando y guardando en la base de datos...`);

        // Traducimos los códigos cortos de la API a tus números (smallint)
        const diccionarioEstados = {
            "TBD": 0, "NS": 0,                            // No empezados
            "1H": 1, "HT": 1, "2H": 1, "ET": 1, "P": 1,   // En juego
            "FT": 2, "AET": 2, "PEN": 2,                  // Terminados
            "SUSP": 3, "INT": 3, "PST": 3, "CANC": 3,     // Aplazados / Cancelados
            "ABD": 3, "AWT": 3, "WO": 3
        };

        //paso 3: mapear los datosde la api a tu estructura de base de datos
        const partidosParaGuardar = listaPartidos.map(item => {
            const nombreArbitroApi = item.fixture.referee;
            const idDelArbitro = nombreArbitroApi ? diccionarioArbitros[nombreArbitroApi] : null;

            // Traducimos el estado. Si viene un estado raro que no tenemos, le ponemos 99 por seguridad
            const codigoEstadoApi = item.fixture.status.short;
            const estadoNumerico = diccionarioEstados[codigoEstadoApi] !== undefined 
                                    ? diccionarioEstados[codigoEstadoApi] 
                                    : 99;
            
            const rondaTexto = item.league.round; // Ej: "Regular Season - 14"
            const coincidencia = rondaTexto.match(/\d+/); // Busca el primer grupo de números
            const numeroJornada = coincidencia ? parseInt(coincidencia[0], 10) : 0;
                                    
            return {
                id_partido: item.fixture.id,
                fecha: item.fixture.date,
                estado: estadoNumerico,
                goles_local: item.goals.home,
                goles_visitante: item.goals.away,
                id_equipo_local: item.teams.home.id,
                id_equipo_visitante: item.teams.away.id,
                id_arbitro: idDelArbitro,
                jornada: numeroJornada
            };
        });

        console.log("Paso 4: guardando los partidos en la base de datos...");
        const {error: errorGuardar} = await supabase
            .from('partido')
            .upsert(partidosParaGuardar);

        if (errorGuardar) {
            console.error("Error al guardar los partidos:", errorGuardar.message);
        }else {
            console.log(`¡Se han guardado ${partidosParaGuardar.length} partidos en la base de datos!`);
        }
            
    }catch (error) {
        console.error("Error durante la sincronización de partidos:", error.message);
    }
}

module.exports = {
    sincronizarPartidos
};