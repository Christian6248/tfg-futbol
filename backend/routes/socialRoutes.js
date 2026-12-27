const router = require('express').Router();
const social = require('../controllers/socialController');
const verificarToken = require('../middleware/authMiddleware');
router.use(verificarToken);
router.get('/feed', social.feed);
router.get('/valoracion/:id', social.detalle);
router.get('/perfiles', social.buscar);
router.get('/siguiendo', social.siguiendo);
router.get('/seguidores', social.seguidores);
router.get('/red/resumen', social.resumenRed);
router.get('/perfil/:id', social.perfil);
router.get('/perfil/:id/estadisticas', social.estadisticas);
router.get('/comparar/:id', async (req, res) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(400).json({ exito: false, mensaje: 'Usuario no válido.' });
  }
  const { data, error } = await req.supabase.rpc('comparar_criterios_v1', { p_otro: req.params.id });
  if (error) return res.status(error.code === '42501' ? 403 : 503).json({
    exito: false, mensaje: error.code === '42501' ? 'Necesitáis seguir a la otra persona mutuamente o compartir un grupo.' : 'No se pudo comparar el criterio.'
  });
  return res.json({ exito: true, datos: data });
});
router.post('/seguir/:id', social.seguir);
router.delete('/seguir/:id', social.dejarDeSeguir);
module.exports = router;
