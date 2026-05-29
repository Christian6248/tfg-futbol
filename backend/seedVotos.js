const supabase = require('./config/supabaseClient');

function calcularNotaAleatoria(posicion) {
  let notaBase = 6.0;
  const suceso = Math.random();
  if (suceso < 0.10) notaBase += 1.5;      // Buen rendimiento / Gol
  else if (suceso < 0.20) notaBase += 1.0; // Asistencia
  else if (suceso < 0.30) notaBase -= 0.5; // Tarjeta
  
  const variacionHumana = (Math.random() - 0.5) * 2;
  return Math.max(1, Math.min(10, Math.round(notaBase + variacionHumana)));
}

async function simularVotosComunidad() {
  try {
    console.log('🚀 Iniciando simulación de notas sobre actas de partido reales...');

    // 1. Recuperamos los usuarios que van a votar (máximo 5 para las pruebas)
    const { data: usuarios } = await supabase.from('usuario').select('id_usuario').limit(5);
    // 2. Extraemos las participaciones REALES que ya están en la base de datos
    const { data: participaciones } = await supabase.from('participacion').select('id_participacion, posicion_campo');

    if (!usuarios || usuarios.length === 0 || !participaciones || participaciones.length === 0) {
      throw new Error('Faltan datos en la DB. Asegúrate de tener usuarios y al menos un acta de partido en "participacion".');
    }

    console.log(` Generando votos para ${participaciones.length} participaciones encontradas en la DB...`);
    const loteVotos = [];

    // 3. Generamos los votos cruzando los datos sin inventar estructuras
    participaciones.forEach(p => {
      usuarios.forEach(u => {
        loteVotos.push({
          id_usuario: u.id_usuario,
          id_participacion: p.id_participacion,
          nota: calcularNotaAleatoria(p.posicion_campo)
        });
      });
    });

    console.log(`⚡ Volcando ${loteVotos.length} notas en 'votacion_jugador'...`);
    const { error } = await supabase.from('votacion_jugador').insert(loteVotos);
    if (error) throw error;

    console.log(' ¡Simulación de notas completada con éxito rotundo! El backend reflejará los datos reales.');

  } catch (err) {
    console.error(' Error en el seed de notas:', err.message);
  }
}

simularVotosComunidad();