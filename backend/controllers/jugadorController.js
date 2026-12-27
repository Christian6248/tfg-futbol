const db = require('../config/supabaseClient');
const { leerPaginado, fechaImportada, etiquetaRonda } = require('../services/competiciones');
const { seleccionarHistorial, idNumerico } = require('../services/historialCompeticion');
const { obtenerResumenJugadores } = require('../services/mediasJugadores');

const obtenerJugadores = async (req, res) => {
  try {
    const datos = await leerPaginado(db, 'jugador', '*', 'id_jugador');
    res.json({ exito: true, total: datos.length, datos });
  } catch (error) {
    res.status(500).json({ exito: false, mensaje: 'No se pudo completar la solicitud.' });
  }
};

const obtenerDetalleJugador = async (req, res) => {
  if (!idNumerico(req.params.id)) return res.status(400).json({ exito: false, mensaje: 'Jugador inválido.' });
  try {
    const id = Number(req.params.id);
    const { data: jugador, error } = await db.from('jugador').select('*').eq('id_jugador', id).single();
    if (error) throw error;
    const todos = await leerPaginado(db, 'participacion',
      'id_participacion,id_partido,partido!id_partido(*),equipo!id_equipo(id_equipo,nombre,logo_url)',
      'id_participacion', q => q.eq('id_jugador', id));
    const historial = await seleccionarHistorial(db, todos.map(p => p.partido), req.query);
    const partes = todos.filter(p => historial.incluye(p.partido)).sort((a, b) =>
      String(a.partido.fecha).localeCompare(String(b.partido.fecha)) || a.id_partido - b.id_partido);
    const { data: selecciones, error: errorSelecciones } = await db.from('competicion')
      .select('id_competicion').eq('categoria', 'selecciones');
    if (errorSelecciones) throw errorSelecciones;
    const idsSelecciones = new Set((selecciones || []).map(c => c.id_competicion));
    const ultimoClub = [...todos].filter(p => p.partido?.fecha && !idsSelecciones.has(p.partido.id_competicion) &&
      String(p.partido.fecha) <= new Date().toISOString().slice(0, 19))
      .sort((a, b) => String(b.partido.fecha).localeCompare(String(a.partido.fecha)) || b.id_partido - a.id_partido)[0]?.equipo;
    const ids = [...new Set(partes.map(p => p.id_partido))];
    const resumen = await obtenerResumenJugadores(db, partes.map(p => p.id_participacion));
    const eventos = [];
    for (let i = 0; i < ids.length; i += 100) {
      eventos.push(...await leerPaginado(db, 'evento_partido', 'id_evento,id_partido,tipo_evento', 'id_evento',
        q => q.eq('id_jugador', id).in('id_partido', ids.slice(i, i + 100))));
    }
    const estadisticas = { goles: 0, asistencias: 0, amarillas: 0, rojas: 0 };
    const partidosConEventos = new Set(eventos.map(e => e.id_partido));
    for (const p of partes) if (p.partido.estado_detalles?.eventos === 'importado') partidosConEventos.add(p.id_partido);
    const tipos = { GOL: 'goles', ASISTENCIA: 'asistencias', TARJETA_AMARILLA: 'amarillas', TARJETA_ROJA: 'rojas' };
    for (const e of eventos) if (tipos[e.tipo_evento]) estadisticas[tipos[e.tipo_evento]]++;
    let suma = 0, total = 0;
    const serie = [];
    for (const p of partes) {
      const { suma: subtotal = 0, count = 0 } = resumen.get(p.id_participacion) || {};
      suma += subtotal; total += count;
      if (count) serie.push({ id_partido: p.id_partido, jornada: p.partido.jornada,
        etiqueta: etiquetaRonda(p.partido), fecha: fechaImportada(p.partido.fecha, p.partido.id_competicion),
        valor: Number((subtotal / count).toFixed(2)) });
    }
    res.json({ exito: true, datos: {
      id_jugador: jugador.id_jugador, nombre: jugador.nombre, posicion: jugador.posicion,
      nacionalidad: jugador.nacionalidad || null,
      foto_url: jugador.foto_url || `https://media.api-sports.io/football/players/${id}.png`,
      club: ultimoClub ? { ...ultimoClub, logo_url: ultimoClub.logo_url ||
        `https://media.api-sports.io/football/teams/${ultimoClub.id_equipo}.png` }
        : { nombre: 'Sin club registrado', logo_url: '' },
      nota_general: total ? Number((suma / total).toFixed(1)) : null, total_votos: total,
      estadisticas, coberturaEventos: { disponibles: partidosConEventos.size, partidos: ids.length },
      serieRendimiento: serie, ambitos: historial.ambitos, ambitoSeleccionado: historial.seleccionado
    } });
  } catch (error) {
    console.error('Error al obtener detalle del jugador:', error);
    res.status(error.estado || 500).json({ exito: false, mensaje: error.estado >= 400 && error.estado < 500 ? error.message : 'No se pudo completar la solicitud.' });
  }
};

module.exports = { obtenerJugadores, obtenerDetalleJugador };
