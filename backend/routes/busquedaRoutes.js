const router = require('express').Router();
const supabase = require('../config/supabaseClient');

const posiciones = {
  Goalkeeper: ['G', 'GK', 'Goalkeeper', 'goalkeeper', 'Portero'],
  Defender: ['D', 'Defender', 'defender', 'Defensa'],
  Midfielder: ['M', 'Midfielder', 'midfielder', 'Centrocampista'],
  Attacker: ['F', 'A', 'Attacker', 'Forward', 'attacker', 'forward', 'Delantero']
};
const texto = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const entero = v => typeof v === 'string' && /^\d{1,10}$/.test(v) && Number(v) > 0 && Number(v) <= 2147483647 ? Number(v) : null;
const logo = id => `https://media.api-sports.io/football/teams/${id}.png`;
const etiquetaPosicion = p => Object.entries(posiciones).find(([, variantes]) => variantes.includes(p))?.[0];
const etiquetas = { Goalkeeper: 'Portero', Defender: 'Defensa', Midfielder: 'Centrocampista', Attacker: 'Delantero' };

router.get('/filtros', async (req, res) => {
  const { data, error } = await supabase.rpc('filtros_busqueda_v2');
  if (error) return res.status(503).json({ exito: false, mensaje: 'No se pudieron cargar los filtros.' });
  res.set('Cache-Control', 'public, max-age=300');
  return res.json({ exito: true, datos: data });
});

router.get('/:tipo', async (req, res) => {
  const { tipo } = req.params;
  if (!['equipos', 'jugadores'].includes(tipo)) return res.status(404).json({ exito: false });
  const q = req.query;
  const limite = Math.min(100, entero(q.limite) || 15);
  const args = { p_texto: texto(q.texto, 80).replace(/[%_]/g, ''), p_pais: texto(q.pais, 100) || null,
    p_competicion: entero(q.competicion), p_ultimo: entero(q.ultimo) || 0, p_limite: limite + 1 };
  if (tipo === 'jugadores') {
    args.p_equipo = entero(q.equipo);
    args.p_posiciones = posiciones[texto(q.posicion, 30)] || null;
  }
  const { data, error } = await supabase.rpc('buscar_' + tipo + '_v2', args);
  if (error) return res.status(503).json({ exito: false, mensaje: 'No se pudo completar la búsqueda.' });
  const filas = data || [];
  const resultados = filas.slice(0, limite).map(f => tipo === 'equipos'
    ? { ...f, logo_url: f.logo_url || logo(f.id_equipo) }
    : { ...f, posicion: etiquetas[etiquetaPosicion(f.posicion)] || 'Sin demarcación',
      equipo_logo: f.id_equipo ? f.equipo_logo || logo(f.id_equipo) : null,
      foto_url: f.foto_url || `https://media.api-sports.io/football/players/${f.id_jugador}.png` });
  return res.json({ exito: true, datos: { [tipo]: resultados, hayMas: filas.length > limite } });
});
module.exports = router;
