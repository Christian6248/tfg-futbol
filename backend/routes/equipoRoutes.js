const express = require('express');
const router = express.Router();
const equipoController = require('../controllers/equipoController');

router.get('/', equipoController.obtenerEquipos);
router.get('/:id', equipoController.obtenerDetalleEquipo);

module.exports = router;