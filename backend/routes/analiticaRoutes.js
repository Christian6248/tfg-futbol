const router = require('express').Router();
const analitica = require('../services/analiticaService');
const verificarToken = require('../middleware/authMiddleware');
const db = require('../config/supabaseClient');
const { resolverAmbito } = require('../services/competiciones');

async function ambitoSolicitado(req) {
  if (req.query.ambito === undefined && req.query.competicion === undefined && req.query.temporada === undefined) return undefined;
  return resolverAmbito(db, req.query);
}

function idValido(valor) {
  return /^\d+$/.test(String(valor)) && Number.isSafeInteger(Number(valor)) && Number(valor) > 0;
}

function ejecutar(fn) {
  return async (req, res) => {
    try {
      if (req.params.id && !idValido(req.params.id)) return res.status(400).json({ mensaje: 'Identificador inválido.' });
      const datos = await fn(req);
      if (datos == null) return res.status(404).json({ mensaje: 'No se encontró el elemento.' });
      res.json({ exito: true, datos });
    } catch (error) {
      if (error.codigo === 400 || error.estado) return res.status(error.estado || 400).json({ mensaje: error.message });
      console.error('Error de analítica', error);
      res.status(500).json({ mensaje: 'No se pudieron cargar las estadísticas.' });
    }
  };
}

router.get('/equipos/:id', ejecutar(async req => analitica.equipo(Number(req.params.id), await ambitoSolicitado(req))));
router.get('/jugadores/:id', ejecutar(async req => analitica.jugador(Number(req.params.id), await ambitoSolicitado(req))));
router.get('/partidos/:id', ejecutar(req => analitica.partido(Number(req.params.id))));
router.get('/comunidad', ejecutar(() => analitica.comunidad()));
router.get('/mi-perfil', verificarToken, ejecutar(req => analitica.perfil(req.usuario.id, req.supabase)));
router.get('/buscar-jugadores', ejecutar(req => {
  const texto = String(req.query.q || '').trim().slice(0, 60).replace(/[%_\\]/g, '');
  return texto.length >= 2 ? analitica.buscarJugadores(texto) : [];
}));
router.get('/comparar', ejecutar(async req => {
  const ids = String(req.query.ids || '').split(',');
  if (ids.length !== 2 || !ids.every(idValido) || Number(ids[0]) === Number(ids[1])) {
    const error = new Error('Selecciona dos jugadores distintos.');
    error.codigo = 400;
    throw error;
  }
  const ambito = await ambitoSolicitado(req);
  const jugadores = await Promise.all(ids.map(id => analitica.jugador(Number(id), ambito)));
  return jugadores.every(Boolean) ? jugadores : null;
}));

module.exports = router;
