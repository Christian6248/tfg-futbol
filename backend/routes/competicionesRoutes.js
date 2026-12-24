const router = require('express').Router();
const supabase = require('../config/supabaseClient');
const { obtenerCatalogo, middlewareAmbito, aplicarAmbito, leerPaginado, claveRonda, etiquetaRonda } = require('../services/competiciones');

router.get('/rondas', middlewareAmbito(supabase), async (req, res) => {
  try {
    const campos = 'id_partido,jornada,fecha' + (req.ambito.migrado ? ',ronda' : '');
    const partidos = await leerPaginado(supabase, 'partido', campos, 'id_partido', q => aplicarAmbito(q, req.ambito));
    const rondas = new Map();
    for (const p of partidos.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))) {
      if (!rondas.has(claveRonda(p))) rondas.set(claveRonda(p), { valor: claveRonda(p), etiqueta: etiquetaRonda(p) });
    }
    res.json({ exito: true, rondas: [...rondas.values()] });
  } catch { res.status(500).json({ exito: false, mensaje: 'No se pudieron cargar las rondas.' }); }
});

router.get('/', async (req, res) => {
  try { res.json({ exito: true, ...(await obtenerCatalogo(supabase)) }); }
  catch { res.status(500).json({ exito: false, mensaje: 'No se pudo cargar el catálogo de competiciones.' }); }
});

module.exports = router;
