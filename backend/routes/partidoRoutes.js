const express = require('express');
const router = express.Router();

//importamos el controlador de partidos
const partidoController = require('../controllers/partidoController');
const { middlewareAmbito } = require('../services/competiciones');
const supabase = require('../config/supabaseClient');

//definimos la ruta principal
//Como en el server.js le diremos que esta rta es '/api/partidos, aqui solo ponemos '/'
router.get('/', middlewareAmbito(supabase), partidoController.obtenerPartidos);
// ruta para buscar partidos con filtros
router.get('/buscar', (req, res, next) => {
  if (req.query.competicion !== undefined || req.query.temporada !== undefined || req.query.ambito !== undefined) {
    return middlewareAmbito(supabase)(req, res, next);
  }
  next();
}, partidoController.buscarPartidosFiltrados);
// ruta para recuperar las medias de un partido especifico
router.get('/:id_partido/medias', partidoController.obtenerEstadisticasMediasPartido);
//ruta para un partido concreto
router.get('/:id', partidoController.obtenerDetallePartido);

module.exports = router;
