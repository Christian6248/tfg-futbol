const express = require('express');
const router = express.Router();
const votacionController = require('../controllers/votacionController');

// Ruta POST para enviar un voto
router.post('/', votacionController.enviarVotacion);

module.exports = router;