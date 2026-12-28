require('dotenv').config({ quiet: true });
const express = require('express');// Importamos los servicios
const cors = require('cors');
const { limitarPeticiones } = require('./middleware/limitarPeticiones');
const { cacheRankings } = require('./middleware/cacheRankings');
const { ORIGENES, protegerOrigen } = require('./config/sesiones');

//Inicializamos la aplicación de Express
const app = express();

//Middlewares (Configuraciones de seguridad y formato JSON)
app.use(cors({ origin: (origen, callback) => callback(null, !origen || ORIGENES.has(origen)), credentials: true }));
app.use('/api', protegerOrigen);
app.use('/api', (req, res, next) => {
  if (req.headers.cookie || req.headers.authorization) res.set('Cache-Control', 'private, no-store');
  next();
});
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '100kb' }));
app.use('/api', limitarPeticiones({ maximo: 300, ventanaMs: 60000 }));
const limiteEstadisticas = limitarPeticiones({ maximo: 30, ventanaMs: 60000 });
app.use(['/api/estadisticas-comunidad', '/api/analitica'], limiteEstadisticas);
const cacheComunidad = cacheRankings();
app.use('/api/estadisticas-comunidad', cacheComunidad);
app.use('/api/votaciones', (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
    res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) cacheComunidad.invalidar(); });
  }
  next();
});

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
const competicionesRoutes = require('./routes/competicionesRoutes');
const inicioRoutes = require('./routes/inicioRoutes');
const busquedaRoutes = require('./routes/busquedaRoutes');
const gruposRoutes = require('./routes/gruposRoutes');
const personalizacionRoutes = require('./routes/personalizacionRoutes');

app.use('/api/partidos', partidoRoutes);
app.use('/api/equipos', equipoRoutes);
app.use('/api/jugadores', jugadorRoutes);
app.use('/api/votaciones', votacionRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/estadisticas', estadisticasRoutes);
app.use('/api/estadisticas-comunidad', estadisticasComunidadRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/analitica', analiticaRoutes);
app.use('/api/competiciones', competicionesRoutes);
app.use('/api/inicio', inicioRoutes);
app.use('/api/busqueda', busquedaRoutes);
app.use('/api/grupos', gruposRoutes);
app.use('/api/personalizacion', personalizacionRoutes);

app.get('/api/salud', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const db = require('./config/supabaseClient');
    const { error } = await db.from('competicion').select('id_competicion').limit(1);
    if (error) throw error;
    return res.json({ exito: true });
  } catch {
    return res.status(503).json({ exito: false, mensaje: 'La base de datos no está disponible.' });
  }
});

//Ruta base de prueba 
app.get('/', (req, res) =>{
    res.send('¡Hola, mundo! El servidor está funcionando correctamente.');
})

// Los errores del lector JSON y los fallos no controlados no deben revelar datos internos.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const estado = error.type === 'entity.too.large' ? 413 : error.type === 'entity.parse.failed' ? 400 : 500;
  const mensaje = estado === 413 ? 'La solicitud es demasiado grande.'
    : estado === 400 ? 'El contenido JSON no es válido.' : 'No se pudo completar la solicitud.';
  return res.status(estado).json({ exito: false, mensaje });
});

module.exports = app;

if (require.main === module) {
  const PORT = process.env.PORT || 4000;
  const HOST = process.env.HOST;
  const alEscuchar = () => console.log(`Servidor escuchando en el puerto ${PORT}...`);
  if (HOST) app.listen(PORT, HOST, alEscuchar);
  else app.listen(PORT, alEscuchar);
}
