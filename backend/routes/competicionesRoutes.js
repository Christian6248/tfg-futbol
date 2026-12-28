const router = require('express').Router();
const supabase = require('../config/supabaseClient');
const { obtenerCatalogo, middlewareAmbito, aplicarAmbito, leerPaginado, claveRonda, etiquetaRonda } = require('../services/competiciones');

const fichas = new Map();
router.get('/:id/temporadas/:temporada', async (req, res) => {
  const id = Number(req.params.id), temporada = Number(req.params.temporada);
  if (!/^\d+$/.test(req.params.id) || !/^\d{4}$/.test(req.params.temporada) ||
      !Number.isSafeInteger(id) || id < 1 || id > 2147483647 || temporada < 1900) {
    return res.status(400).json({ exito: false, mensaje: 'Competición o temporada no válida.' });
  }
  const clave = id + ':' + temporada;
  try {
    let entrada = fichas.get(clave);
    if (!entrada || entrada.hasta < Date.now()) {
      if (fichas.size >= 64) fichas.delete(fichas.keys().next().value);
      entrada = { hasta: Date.now() + 30000, promesa: Promise.resolve(
        supabase.rpc('ficha_competicion_v1', { p_competicion: id, p_temporada: temporada })) };
      fichas.set(clave, entrada);
    }
    const { data, error } = await entrada.promesa;
    if (error) throw error;
    if (!data) return res.status(404).json({ exito: false, mensaje: 'Temporada no disponible.' });
    res.set('Cache-Control', 'public, max-age=30');
    return res.json({ exito: true, datos: data });
  } catch {
    fichas.delete(clave);
    return res.status(503).json({ exito: false, mensaje: 'No se pudo cargar la competición.' });
  }
});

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
