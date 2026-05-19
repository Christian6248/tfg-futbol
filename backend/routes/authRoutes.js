const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');

//rutas post porque vamos a enviar informacion secreta (contraseña) y no queremos que quede en la url
router.post('/registro', authController.registrarUsuario);
router.post('/login', authController.loginUsuario);

module.exports = router;