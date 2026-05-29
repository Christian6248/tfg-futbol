const axios = require('axios');
const supabase = require('../config/supabaseClient');
const apiFootballConfig = require('../config/apiFootball');

async function sincronizarParticipaciones() {
  try {
    console.log("🔍 Paso 1: Buscando partidos que necesiten datos de alineación...");

    // 1.1 Obtenemos los partidos que ya están en la base de datos
    const { data: partidosEnDb, error: errPartidos } = await supabase
      .from('partido')
      .select('id_partido, estado');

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

    // 1.3 Cargamos el caché de IDs de jugadores existentes para evitar inserts duplicados
    const { data: jugadoresDb } = await supabase.from('jugador').select('id_jugador');
    const jugadoresExistentes = new Set(jugadoresDb.map(j => j.id_jugador));

    // LÍMITE DE SEGURIDAD (Para no agotar las 100 peticiones diarias de la API)
    const partidosAProcesar = pendientes.slice(0, 90);

    console.log(`🚀 Procesando una tanda de ${partidosAProcesar.length} partidos de forma secuencial...`);

    for (let idPartido of partidosAProcesar) {
      console.log(`\n⏳ Solicitando alineación para el partido ID: ${idPartido}...`);

      const url = `https://v3.football.api-sports.io/fixtures/lineups?fixture=${idPartido}`;
      const respuesta = await axios.get(url, apiFootballConfig);
      const equipos = respuesta.data.response;

      if (!equipos || equipos.length === 0) {
        console.log(`   -> ⚠️ No hay datos de alineación disponibles para el partido ${idPartido}.`);
        await new Promise(r => setTimeout(r, 3000));
        continue;
      }

      // 🔐 BLINDAJE CRÍTICO: El contenedor se vacía por completo para CADA partido
      const participacionesParaGuardar = [];

      for (let equipo of equipos) {
        const startXI = equipo.startXI || [];
        const substitutes = equipo.substitutes || [];

        // A) Mapeamos los 11 Jugadores Titulares
        for (let item of startXI) {
          const p = item.player;
          const mapaPosiciones = { 'G': 'Goalkeeper', 'D': 'Defender', 'M': 'Midfielder', 'F': 'Attacker' };
          const posLarga = mapaPosiciones[p.pos] || 'Unknown';

          if (!jugadoresExistentes.has(p.id)) {
            console.log(`   -> 👤 Fichando nuevo jugador: ${p.name}`);
            await supabase.from('jugador').insert({
              id_jugador: p.id,
              nombre: p.name,
              posicion: posLarga
            });
            jugadoresExistentes.add(p.id);
          }

          participacionesParaGuardar.push({
            id_partido: Number(idPartido),
            id_jugador: p.id,
            titular: true,
            posicion_campo: posLarga,
            grid: p.grid || null
          });
        }

        // B) Mapeamos los Jugadores Suplentes del Banquillo
        for (let item of substitutes) {
          const p = item.player;
          const mapaPosiciones = { 'G': 'Goalkeeper', 'D': 'Defender', 'M': 'Midfielder', 'F': 'Attacker' };
          const posLarga = mapaPosiciones[p.pos] || 'Unknown';

          if (!jugadoresExistentes.has(p.id)) {
            console.log(`   -> 👤 Fichando nuevo jugador: ${p.name}`);
            await supabase.from('jugador').insert({
              id_jugador: p.id,
              nombre: p.name,
              posicion: posLarga
            });
            jugadoresExistentes.add(p.id);
          }

          participacionesParaGuardar.push({
            id_partido: Number(idPartido),
            id_jugador: p.id,
            titular: false,
            posicion_campo: posLarga,
            grid: null
          });
        }
      }

      // 💾 Guardamos el bloque exclusivo de este encuentro en Supabase
      if (participacionesParaGuardar.length > 0) {
        console.log(`   -> 💾 Volcando ${participacionesParaGuardar.length} jugadores reales en Supabase...`);
        const { error: errIns } = await supabase.from('participacion').insert(participacionesParaGuardar);
        
        if (errIns) {
          console.error(`   -> ❌ Error al guardar partido ${idPartido}: ${errIns.message}`);
        } else {
          console.log(`   -> ✅ Éxito: Partido ${idPartido} sincronizado correctamente.`);
        }
      }

      // Pausa técnica obligatoria para respetar el límite de velocidad (Rate Limit) de la API
      await new Promise(r => setTimeout(r, 7000));
    }

    console.log("\n✅ Tanda de sincronización de alineaciones finalizada con éxito.");

  } catch (e) {
    console.error("❌ Error crítico en el servicio de participaciones:", e.message);
  }
}

module.exports = { sincronizarParticipaciones };