const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const verificarToken = require('../middleware/authMiddleware');

router.post('/registro', authController.registrarUsuario);
router.post('/login', authController.loginUsuario);
router.post('/equipo-favorito', verificarToken, authController.actualizarEquipoFavorito);
router.get('/stats/:id_usuario', verificarToken, authController.obtenerEstadisticasUsuario);

module.exports = router;