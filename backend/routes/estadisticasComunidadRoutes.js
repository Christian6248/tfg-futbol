const express = require('express');
const router = express.Router();
const estadisticasComunidadController = require('../controllers/estadisticasComunidadController');
const { middlewareAmbito } = require('../services/competiciones');
const supabase = require('../config/supabaseClient');
router.use(middlewareAmbito(supabase));

// Definición de las tres rutas para los rankings de la comunidad
router.get('/jugadores', estadisticasComunidadController.getMejoresJugadoresComunidad);
router.get('/arbitros', estadisticasComunidadController.getMejoresArbitrosComunidad);
router.get('/partidos', estadisticasComunidadController.getMejoresPartidosComunidad);
router.get('/equipos', estadisticasComunidadController.getMejoresEquiposComunidad);
router.get('/once-ideal', estadisticasComunidadController.getOnceIdealJornada);

module.exports = router;
