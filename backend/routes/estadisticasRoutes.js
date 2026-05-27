const express = require('express');
const router = express.Router();
const { getRankingGoleadores } = require('../controllers/estadisticasController');

// Ruta para obtener el ranking de goleadores
router.get('/goleadores', getRankingGoleadores);

module.exports = router;