const express = require('express');
const router = express.Router();
const votacionController = require('../controllers/votacionController');

// Ruta GET para recuperar las notas previas puestas por el usuario
router.get('/usuario/:id_usuario/partido/:id_partido', votacionController.obtenerVotosPreviosUsuario);
// Ruta POST para enviar un voto
router.post('/', votacionController.enviarVotacion);
//Ruta POST para enviar votos de forma masiva
router.post('/jugadores/masiva', votacionController.enviarVotacionesMasivas);
// Ruta GET para obtener jugadores de un partido
router.get('/partido/:id_partido', votacionController.obtenerJugadoresPartido);
// Ruta POST para votar por un partido
router.post('/partido', votacionController.votarPartido);


module.exports = router;