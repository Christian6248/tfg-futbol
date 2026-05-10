const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarParticipaciones() {
  try {
    console.log("🔍 Paso 1: Buscando partidos que necesiten datos de alineación...");

    // 1.1 Obtenemos los partidos que ya están en la base de datos
    // Filtramos para procesar solo partidos que NO sean "No empezados" (estado 0)
    const { data: partidosEnDb, error: errPartidos } = await supabase
      .from('partido')
      .select('id_partido, estado')

    if (errPartidos) throw errPartidos;

    // 1.2 Buscamos qué partidos ya tienen participaciones guardadas
    const { data: yaProcesados, error: errPart } = await supabase
      .from('participacion')
      .select('id_partido');
    
    if (errPart) throw errPart;

    const setProcesados = new Set(yaProcesados.map(p => p.id_partido));
    
    // Filtramos: Partidos que están en la DB pero no tienen participaciones aún
    const pendientes = partidosEnDb
      .map(p => p.id_partido)
      .filter(id => !setProcesados.has(id));

    console.log(`📊 Estado del Almacén: ${setProcesados.size} con datos | ${pendientes.length} pendientes.`);

    if (pendientes.length === 0) {
      console.log("🎉 ¡Todo al día! No hay nuevas alineaciones para descargar.");
      return;
    }

    // 1.3 Cargamos el "escudo protector" de jugadores
    const { data: jugadoresDb } = await supabase.from('jugador').select('id_jugador');
    const jugadoresExistentes = new Set(jugadoresDb.map(j => j.id_jugador));

    // LÍMITE DE SEGURIDAD (Para no agotar las 100 peticiones diarias)
    const partidosAProcesar = pendientes.slice(0, 90);

    console.log(`🚀 Procesando una tanda de ${partidosAProcesar.length} partidos...`);

    for (let idPartido of partidosAProcesar) {
      console.log(`\n⏳ Solicitando alineación para el partido ID: ${idPartido}...`);

      const url = `https://v3.football.api-sports.io/fixtures/lineups?fixture=${idPartido}`;
      const respuesta = await axios.get(url, apiFootballConfig);
      const equipos = respuesta.data.response;

      if (!equipos || equipos.length === 0) {
        console.log(`   -> ⚠️ No hay datos de alineación disponibles (posible partido aplazado).`);
        await new Promise(r => setTimeout(r, 7000));
        continue;
      }

      const participacionesParaGuardar = [];

      for (let equipo of equipos) {
        
        const procesar = async (item, esTitular) => {
          const p = item.player;
          
          // Homogeneizamos la posición para que siempre sea el nombre completo
          const mapaPosiciones = { 'G': 'Goalkeeper', 'D': 'Defender', 'M': 'Midfielder', 'F': 'Attacker' };
          const posLarga = mapaPosiciones[p.pos] || 'Unknown';

          // A) Si el jugador es nuevo (canterano, fichaje...), lo registramos
          if (!jugadoresExistentes.has(p.id)) {
            console.log(`   -> 👤 Fichando a: ${p.name}`);
            await supabase.from('jugador').insert({
              id_jugador: p.id,
              nombre: p.name,
              posicion: posLarga
            });
            jugadoresExistentes.add(p.id);
          }

          // B) Preparamos la fila para la tabla Participacion
          participacionesParaGuardar.push({
            id_partido: idPartido,
            id_jugador: p.id,
            titular: esTitular,
            posicion_campo: posLarga,
            grid: p.grid || null // Los suplentes tienen grid null, lo cual es correcto
          });
        };

        // Procesamos los 11 que empezaron
        for (let j of equipo.startXI) await procesar(j, true);
        
        // Procesamos todos los del banquillo
        for (let j of equipo.substitutes) await procesar(j, false);
      }

      // Guardamos todo el bloque de jugadores de este partido de una vez
      const { error: errIns } = await supabase.from('participacion').insert(participacionesParaGuardar);
      
      if (errIns) {
        console.error(`   -> ❌ Error al guardar: ${errIns.message}`);
      } else {
        console.log(`   -> ✅ Éxito: ${participacionesParaGuardar.length} jugadores listos.`);
      }

      // Pausa técnica para respetar el límite de velocidad de la API (7 segundos)
      await new Promise(r => setTimeout(r, 7000));
    }

    console.log("\n✅ Tanda de sincronización finalizada.");

  } catch (e) {
    console.error("❌ Error crítico en el servicio:", e.message);
  }
}

module.exports = { sincronizarParticipaciones };