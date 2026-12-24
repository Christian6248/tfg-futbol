const express = require('express');
const router = express.Router();
const { getRankingGoleadores, getRankingTarjetas, getRankingAsistencias } = require('../controllers/estadisticasController');
const { middlewareAmbito } = require('../services/competiciones');
const supabase = require('../config/supabaseClient');
router.use(middlewareAmbito(supabase));

// Ruta para obtener el ranking de goleadores
router.get('/goleadores', getRankingGoleadores);

// Ruta para obtener el ranking de tarjetas
router.get('/tarjetas', getRankingTarjetas);
    
// Ruta para obtener el ranking de asistencias
router.get('/asistencias', getRankingAsistencias);

module.exports = router;
