const router = require('express').Router();
const verificarToken = require('../middleware/authMiddleware');
const db = require('../config/supabaseClient');
const { obtenerInicio, obtenerGrupos } = require('../services/inicioPartidos');

router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
router.get('/publico', async (req, res) => {
  const ids = typeof req.query.ids === 'string' && req.query.ids ? req.query.ids.split(',').map(Number) : [];
  const club = req.query.club == null ? null : Number(req.query.club);
  if (ids.length > 30 || ids.some(id => !Number.isSafeInteger(id) || id < 1) ||
      new Set(ids).size !== ids.length || (club != null && (!Number.isSafeInteger(club) || club < 1))) {
    return res.status(400).json({ exito: false, mensaje: 'La selección no es válida.' });
  }
  try { return res.json({ exito: true, datos: await obtenerGrupos(db, club, ids) }); }
  catch { return res.status(500).json({ exito: false, mensaje: 'No se pudieron cargar los partidos.' }); }
});
router.use(verificarToken);

router.get('/preferencias', async (req, res) => {
  try {
    const [club, seguidas] = await Promise.all([
      req.supabase.from('usuario').select('id_equipo_favorito').eq('id_usuario', req.usuario.id).maybeSingle(),
      req.supabase.from('usuario_competicion_seguida').select('id_competicion').eq('id_usuario', req.usuario.id).order('orden')
    ]);
    if (club.error || seguidas.error) throw club.error || seguidas.error;
    const id = club.data?.id_equipo_favorito;
    return res.json({ exito: true, datos: {
      favorito: id ? { id_equipo: id } : null,
      seguidas: (seguidas.data || []).map(fila => fila.id_competicion)
    } });
  } catch {
    return res.status(500).json({ exito: false, mensaje: 'No se pudieron cargar las preferencias.' });
  }
});

router.get('/', async (req, res) => {
  try {
    res.json({ exito: true, datos: await obtenerInicio(db, req.supabase, req.usuario.id) });
  } catch (error) {
    console.error('Error al cargar los partidos seguidos:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar tu inicio.' });
  }
});

router.put('/competiciones', async (req, res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.length > 30 || ids.some(id => !Number.isSafeInteger(id) || id < 1) ||
      new Set(ids).size !== ids.length) {
    return res.status(400).json({ exito: false, mensaje: 'La lista de competiciones no es válida.' });
  }
  try {
    const { error } = await req.supabase.rpc('guardar_competiciones_seguidas', { p_ids: ids });
    if (error) throw error;
    return res.json({ exito: true, ids });
  } catch (error) {
    if (error.code === '22023' || error.code === '23503') {
      return res.status(400).json({ exito: false, mensaje: 'Hay una competición que no está disponible.' });
    }
    console.error('Error al guardar las competiciones:', error.message);
    return res.status(500).json({ exito: false, mensaje: 'No se pudieron guardar las competiciones.' });
  }
});

module.exports = router;
