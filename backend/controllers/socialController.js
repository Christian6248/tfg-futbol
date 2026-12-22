const { conEstadosPartido } = require('../services/estadosPartido');

const validarId = id => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

const feed = async (req, res) => {
  try {
    const limite = Math.min(50, Math.max(1, Number.parseInt(req.query.limite, 10) || 20));
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const { data, error } = await req.supabase.rpc('actividad_social_v2', {
      p_limite: limite, p_offset: offset, p_seguidos: req.query.seguidos === 'true'
    });
    if (error) throw error;
    res.json({ exito: true, datos: await conEstadosPartido(req.supabase, data || []) });
  } catch (error) {
    console.error('Error al cargar el feed:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar el feed.' });
  }
};

const buscar = async (req, res) => {
  const texto = String(req.query.q || '').trim().slice(0, 60);
  if (texto.length < 2) return res.json({ exito: true, datos: [] });
  try {
    const { data, error } = await req.supabase.from('usuario')
      .select('id_usuario,nickname,id_equipo_favorito')
      .ilike('nickname', '%' + texto.replace(/[\\%_]/g, '\\$&') + '%').limit(20);
    if (error) throw error;
    const { data: seguidos, error: errorSeguidos } = await req.supabase.from('seguimiento')
      .select('id_seguido').eq('id_seguidor', req.usuario.id);
    if (errorSeguidos) throw errorSeguidos;
    const ids = new Set((seguidos || []).map(s => s.id_seguido));
    res.json({ exito: true, datos: (data || []).filter(p => p.id_usuario !== req.usuario.id)
      .map(p => ({ ...p, siguiendo: ids.has(p.id_usuario) })) });
  } catch (error) {
    console.error('Error al buscar perfiles:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo buscar perfiles.' });
  }
};

const detalle = async (req, res) => {
  if (!validarId(req.params.id)) return res.status(400).json({ exito: false, mensaje: 'Valoración no válida.' });
  try {
    const { data, error } = await req.supabase.rpc('detalle_actividad_social_v2', { p_id: req.params.id });
    if (error) throw error;
    if (!data) return res.status(404).json({ exito: false, mensaje: 'Valoración no disponible.' });
    const [valoracion] = await conEstadosPartido(req.supabase, [data]);
    res.json({ exito: true, datos: valoracion });
  } catch (error) {
    console.error('Error al cargar la valoración:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar la valoración.' });
  }
};

const perfil = async (req, res) => {
  const id = req.params.id;
  if (!validarId(id)) return res.status(400).json({ exito: false, mensaje: 'Perfil no válido.' });
  try {
    const { data, error } = await req.supabase.from('usuario')
      .select('id_usuario,nickname,id_equipo_favorito').eq('id_usuario', id).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ exito: false, mensaje: 'Perfil no disponible.' });
    const { data: seguimiento, error: err } = await req.supabase.from('seguimiento')
      .select('id_seguido').eq('id_seguidor', req.usuario.id).eq('id_seguido', id).maybeSingle();
    if (err) throw err;
    const { data: actividad, error: errorActividad } = await req.supabase.rpc('actividad_social_v2', {
      p_usuario: id, p_limite: 20, p_offset: 0
    });
    if (errorActividad) throw errorActividad;
    res.json({ exito: true, datos: { ...data, siguiendo: !!seguimiento, propio: id === req.usuario.id, actividad: await conEstadosPartido(req.supabase, actividad || []) } });
  } catch (error) {
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar el perfil.' });
  }
};

const cambiarSeguimiento = seguir => async (req, res) => {
  const id = req.params.id;
  const usuario = req.usuario.id;
  if (!validarId(id) || id === usuario) return res.status(400).json({ exito: false, mensaje: 'Perfil no válido.' });
  try {
    const consulta = seguir
      ? req.supabase.from('seguimiento').upsert({ id_seguidor: usuario, id_seguido: id }, { onConflict: 'id_seguidor,id_seguido', ignoreDuplicates: true })
      : req.supabase.from('seguimiento').delete().eq('id_seguidor', usuario).eq('id_seguido', id);
    const { error } = await consulta;
    if (error) throw error;
    res.json({ exito: true, siguiendo: seguir });
  } catch (error) {
    console.error('Error al cambiar seguimiento:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo actualizar el seguimiento.' });
  }
};

module.exports = { feed, buscar, detalle, perfil, seguir: cambiarSeguimiento(true), dejarDeSeguir: cambiarSeguimiento(false) };
