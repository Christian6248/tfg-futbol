const express = require('express');
const router = express.Router();
const votacionController = require('../controllers/votacionController');
const verificarToken = require('../middleware/authMiddleware');

router.get('/usuario/:id_usuario/partido/:id_partido', verificarToken, votacionController.obtenerVotosPreviosUsuario);
router.post('/', verificarToken, votacionController.enviarVotacion);
router.post('/jugadores/masiva', verificarToken, votacionController.enviarVotacionesMasivas);
router.get('/partido/:id_partido', votacionController.obtenerJugadoresPartido);
router.post('/partido', verificarToken, votacionController.votarPartido);

module.exports = router;