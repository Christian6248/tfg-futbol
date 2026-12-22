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
const socialRoutes = require('./routes/socialRoutes');
const analiticaRoutes = require('./routes/analiticaRoutes');

app.use('/api/partidos', partidoRoutes);
app.use('/api/equipos', equipoRoutes);
app.use('/api/jugadores', jugadorRoutes);
app.use('/api/votaciones', votacionRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/estadisticas', estadisticasRoutes);
app.use('/api/estadisticas-comunidad', estadisticasComunidadRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/analitica', analiticaRoutes);

//Ruta base de prueba 
app.get('/', (req, res) =>{
    res.send('¡Hola, mundo! El servidor está funcionando correctamente.');
})

//Encendemos el servidor en el puerto 4000
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
    console.log(`Servidor escuchando en el puerto ${PORT}...`);
});
