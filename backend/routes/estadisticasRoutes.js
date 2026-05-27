const express = require('express');
const router = express.Router();
const { getRankingGoleadores, getRankingTarjetas } = require('../controllers/estadisticasController');

// Ruta para obtener el ranking de goleadores
router.get('/goleadores', getRankingGoleadores);

// Ruta para obtener el ranking de tarjetas
router.get('/tarjetas', getRankingTarjetas);

module.exports = router;