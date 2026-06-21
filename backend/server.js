require('dotenv').config();
const express = require('express');// Importamos los servicios
const cors = require('cors');

//Inicializamos la aplicación de Express
const app = express();

//Middlewares (Configuraciones de seguridad y formato JSON)
app.use(cors()); // Permite solicitudes desde cualquier origen (ajusta esto en producción)
app.use(express.json()); // Permite que Express entienda JSON en el cuerpo de las solicitudes

//importamos las rutas de partidos
const partidoRoutes = require('./routes/partidoRoutes');
const equipoRoutes = require('./routes/equipoRoutes');
const jugadorRoutes = require('./routes/jugadorRoutes');
const authRoutes = require('./routes/authRoutes');
const votacionRoutes = require('./routes/votacionRoutes');
const estadisticasRoutes = require('./routes/estadisticasRoutes');
const estadisticasComunidadRoutes = require('./routes/estadisticasComunidadRoutes');

// Usamos las rutas de partidos. Todas las rutas definidas en partidoRoutes.js estarán bajo el prefijo /api/partidos
app.use('/api/partidos', partidoRoutes);
app.use('/api/equipos', equipoRoutes);
app.use('/api/jugadores', jugadorRoutes);
app.use('/api/votaciones', votacionRoutes);
app.use('/api/auth', authRoutes);
app.use(cors({
    origin: 'http://localhost:4200', // Cambia esto al dominio de tu frontend en producción
    credentials: true
}));
app.use(express.json());
app.use('/api/estadisticas', estadisticasRoutes);
app.use('/api/estadisticas-comunidad', estadisticasComunidadRoutes);

//Ruta base de prueba 
app.get('/', (req, res) =>{
    res.send('¡Hola, mundo! El servidor está funcionando correctamente.');
})

//Encendemos el servidor en el puerto 4000
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}...`);
});
