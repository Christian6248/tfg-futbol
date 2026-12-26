const db = require('../config/supabaseClient');
const { leerPaginado, fechaImportada, etiquetaRonda } = require('../services/competiciones');
const { seleccionarHistorial, idNumerico } = require('../services/historialCompeticion');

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
    const todos = await leerPaginado(db, 'partido', '*,votacion_partido(nota_partido)', 'id_partido',
      q => q.or('id_equipo_local.eq.' + id + ',id_equipo_visitante.eq.' + id));
    const historial = await seleccionarHistorial(db, todos, req.query);
    const partidos = todos.filter(historial.incluye)
      .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.id_partido - b.id_partido);
    const ids = partidos.map(p => p.id_partido);
    const participaciones = [];
    for (let i = 0; i < ids.length; i += 100) {
      participaciones.push(...await leerPaginado(db, 'participacion',
        'id_participacion,id_jugador,jugador(id_jugador,nombre,posicion),votacion_jugador(nota)',
        'id_participacion', q => q.eq('id_equipo', id).in('id_partido', ids.slice(i, i + 100))));
    }
    const jugadores = new Map();
    for (const p of participaciones) {
      const j = p.jugador;
      if (!j) continue;
      const fila = jugadores.get(j.id_jugador) || { ...j, suma: 0, totalVotos: 0 };
      for (const v of p.votacion_jugador || []) {
        if (v.nota == null) continue;
        fila.suma += Number(v.nota); fila.totalVotos++;
      }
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
      const notas = (p.votacion_partido || []).filter(v => v.nota_partido != null).map(v => Number(v.nota_partido));
      const total = notas.reduce((a, b) => a + b, 0);
      p.nota_media = notas.length ? Number((total / notas.length).toFixed(1)) : null;
      p.local = equipos.get(p.id_equipo_local) || { nombre: 'Local' };
      p.visitante = equipos.get(p.id_equipo_visitante) || { nombre: 'Visitante' };
      p.fecha = fechaImportada(p.fecha, p.id_competicion);
      p.etiqueta_ronda = etiquetaRonda(p);
      suma += total; votos += notas.length;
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
