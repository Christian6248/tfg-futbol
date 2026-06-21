const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

//rutas post porque vamos a enviar informacion secreta (contraseña) y no queremos que quede en la url
router.post('/registro', authController.registrarUsuario);
router.post('/login', authController.loginUsuario);
router.post('/equipo-favorito', authController.actualizarEquipoFavorito);
router.get('/stats/:id_usuario', authController.obtenerEstadisticasUsuario);

module.exports = router;