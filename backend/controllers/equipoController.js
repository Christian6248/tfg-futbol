const db = require('../config/supabaseClient');
const { leerPaginado, fechaImportada, etiquetaRonda } = require('../services/competiciones');
const { seleccionarHistorial, idNumerico } = require('../services/historialCompeticion');
const { obtenerResumenPartidos } = require('../services/mediaPartidos');
const { obtenerResumenJugadores } = require('../services/mediasJugadores');

const obtenerEquipos = async (req, res) => {
  try {
    const datos = await leerPaginado(db, 'equipo', '*', 'id_equipo');
    datos.sort((a, b) => a.nombre.localeCompare(b.nombre));
    res.json({ exito: true, datos });
  } catch (error) {
    res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

const obtenerDetalleEquipo = async (req, res) => {
  if (!idNumerico(req.params.id)) return res.status(400).json({ exito: false, mensaje: 'Equipo inválido.' });
  try {
    const id = Number(req.params.id);
    const { data: equipo, error } = await db.from('equipo').select('*').eq('id_equipo', id).single();
    if (error) throw error;
    const todos = await leerPaginado(db, 'partido', '*', 'id_partido',
      q => q.or('id_equipo_local.eq.' + id + ',id_equipo_visitante.eq.' + id));
    const historial = await seleccionarHistorial(db, todos, req.query);
    const partidos = todos.filter(historial.incluye)
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id_partido - b.id_partido);
    const ids = partidos.map(p => p.id_partido);
    const resumenPartidos = await obtenerResumenPartidos(db, ids);
    const participaciones = [];
    for (let i = 0; i < ids.length; i += 100) {
      participaciones.push(...await leerPaginado(db, 'participacion',
        'id_participacion,id_jugador,jugador(id_jugador,nombre,posicion)',
        'id_participacion', q => q.eq('id_equipo', id).in('id_partido', ids.slice(i, i + 100))));
    }
    const jugadores = new Map();
    const resumenJugadores = await obtenerResumenJugadores(db, participaciones.map(p => p.id_participacion));
    for (const p of participaciones) {
      const j = p.jugador;
      if (!j) continue;
      const fila = jugadores.get(j.id_jugador) || { ...j, suma: 0, totalVotos: 0 };
      const resumen = resumenJugadores.get(p.id_participacion);
      fila.suma += resumen?.suma || 0; fila.totalVotos += resumen?.count || 0;
      jugadores.set(j.id_jugador, fila);
    }
    const lista = [...jugadores.values()].map(({ suma, ...j }) => ({
      ...j, media: j.totalVotos ? Number((suma / j.totalVotos).toFixed(1)) : null
    }));
    const top = lista.filter(j => j.media != null).sort((a, b) => b.media - a.media).slice(0, 3);
    const equipos = new Map();
    const idsEquipos = [...new Set(partidos.flatMap(p => [p.id_equipo_local, p.id_equipo_visitante]))];
    for (let i = 0; i < idsEquipos.length; i += 100) {
      const grupo = idsEquipos.slice(i, i + 100);
      for (const e of await leerPaginado(db, 'equipo', 'id_equipo,nombre,logo_url', 'id_equipo', q => q.in('id_equipo', grupo))) {
        equipos.set(e.id_equipo, e);
      }
    }
    let suma = 0, votos = 0;
    for (const p of partidos) {
      const resumen = resumenPartidos.get(p.id_partido);
      p.nota_media = resumen?.nota_media ?? null;
      p.local = equipos.get(p.id_equipo_local) || { nombre: 'Local' };
      p.visitante = equipos.get(p.id_equipo_visitante) || { nombre: 'Visitante' };
      p.fecha = fechaImportada(p.fecha, p.id_competicion);
      p.etiqueta_ronda = etiquetaRonda(p);
      suma += resumen?.suma_notas || 0; votos += resumen?.total_votos || 0;
    }
    res.json({ exito: true, datos: { ...equipo, jugadores: lista, topJugadores: top, partidos,
      nota_general: votos ? Number((suma / votos).toFixed(1)) : null, total_votos: votos,
      ambitos: historial.ambitos, ambitoSeleccionado: historial.seleccionado } });
  } catch (error) {
    console.error('Error al obtener detalle del equipo:', error);
    res.status(error.estado || 500).json({ exito: false, mensaje: error.estado >= 400 && error.estado < 500 ? error.message : 'No se pudo completar la solicitud.' });
  }
};

module.exports = { obtenerEquipos, obtenerDetalleEquipo };
