const router = require('express').Router();
const verificarToken = require('../middleware/authMiddleware');
router.use(verificarToken);

router.post('/accion', async (req, res) => {
  const { accion, preferencias } = req.body || {};
  if (!['obtener', 'guardar'].includes(accion) ||
      (accion === 'guardar' && (!preferencias || typeof preferencias !== 'object' || Array.isArray(preferencias)))) {
    return res.status(400).json({ exito: false, mensaje: 'Solicitud no válida.' });
  }
  const datos = accion === 'guardar' ? {
    tema: preferencias.tema, campo: preferencias.campo, adorno: preferencias.adorno
  } : {};
  const { data, error } = await req.supabase.rpc('personalizacion_v1', { p_accion: accion, p_datos: datos });
  if (error) {
    const bloqueado = error.message === 'Personalización bloqueada';
    const estado = error.code === '42501' ? 403 : error.code === '22023' ? 400 : 503;
    return res.status(estado).json({ exito: false, mensaje: bloqueado
      ? 'Todavía no tienes suficientes puntos para esta opción.' : 'No se pudo guardar la personalización.' });
  }
  return res.json({ exito: true, datos: data });
});
module.exports = router;
