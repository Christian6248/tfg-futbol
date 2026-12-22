const axios = require('axios');
const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarArbitros() {
    const supabase = obtenerClienteSincronizacion();
    try{
        console.log("Descargando partidos para extraer a los arbitros...");

        //bajamos todos los partidos de la temporada 2022
        const url = `https://v3.football.api-sports.io/fixtures?league=140&season=2022`;
        const respuesta = await axios.get(url, apiFootballConfig);
        const partidos = respuesta.data.response;

        console.log(`Se han encontrado ${partidos.length} partidos. Analizando arbitros...`);

        const nombresUnicos = new Set();

        for (let item of partidos) {
            const nombreArbitro = item.fixture.referee;
            //algunos partidos suspendidos o futuros no tienen arbitro asignado, los ignoramos
            if (nombreArbitro) {
                nombresUnicos.add(nombreArbitro);
            }
        }

        console.log(`Se han encontrado ${nombresUnicos.size} arbitros únicos.`);
        console.log("Comprobando cuales faltan en la base de datos...");

        //leemos los arbitros que ya tenemos en la base de datos
        const {data: arbitrosExistentes, error: errorLeer} = await supabase
            .from('arbitro')
            .select('nombre');

        if (errorLeer) throw errorLeer;

        //convertimos los que ya tenemos en un array simlpe
        const nombresExistentes = arbitrosExistentes.map(a => a.nombre);

        //filtramos para quedarnos solo con los nombres que NO estan en la base de datos
        const arbitrosParaGuardar = [];
        nombresUnicos.forEach(nombre=>{
            if (!nombresExistentes.includes(nombre)) {
                //solo mandamos el nombre, el id se genera automaticamente
                arbitrosParaGuardar.push({nombre: nombre});
            }
        });

        if (arbitrosParaGuardar.length > 0) {
            // Usamos insert en lugar de upsert porque no tenemos el ID para comparar
            const { error: errorGuardar } = await supabase
                .from('arbitro')
                .insert(arbitrosParaGuardar);

            if (errorGuardar) {
                console.error("❌ Error guardando los árbitros:", errorGuardar.message);
            } else {
                console.log(`🎉 ¡Se han guardado ${arbitrosParaGuardar.length} árbitros nuevos en la base de datos!`);
            }
            } else {
            console.log("✅ Todos los árbitros ya estaban guardados. No hay nada nuevo que añadir.");
            }

    } catch (error) {
        console.error("❌ Error general en sincronizarArbitros:", error.message);
    }
    
}
module.exports = {
    sincronizarArbitros
};