const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const verificarToken = require('../middleware/authMiddleware');
const { limitarPeticiones } = require('../middleware/limitarPeticiones');
const limiteAcceso = limitarPeticiones({ maximo: 20, ventanaMs: 15 * 60 * 1000 });
const limiteSesion = limitarPeticiones({ maximo: 120, ventanaMs: 60000 });
const limiteCredenciales = limitarPeticiones({ maximo: 5, ventanaMs: 15 * 60 * 1000 });

router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.post('/registro', limiteAcceso, authController.registrarUsuario);
router.post('/login', limiteAcceso, authController.loginUsuario);
router.post('/sesion', limiteSesion, authController.restaurarSesion);
router.post('/logout', limiteSesion, authController.cerrarSesion);
router.post('/equipo-favorito', verificarToken, authController.actualizarEquipoFavorito);
router.patch('/perfil', verificarToken, authController.actualizarNickname);
router.get('/cuenta', verificarToken, authController.obtenerCuenta);
router.post('/credenciales', limiteCredenciales, verificarToken, authController.actualizarCredenciales);
router.get('/stats/:id_usuario', verificarToken, authController.obtenerEstadisticasUsuario);

module.exports = router;
