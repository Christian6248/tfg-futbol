const { conEstadosPartido } = require('../services/estadosPartido');
const { CAMPOS, escaparBusqueda, seguidosDe, decorarPerfiles } = require('../services/perfilesSociales');
const { estadisticasPerfil } = require('../services/estadisticasPerfil');
const { conMediaComunidad } = require('../services/mediaPartidos');

async function prepararActividad(db, datos) {
  return conMediaComunidad(db, await conEstadosPartido(db, datos));
}

const validarId = id => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

const feed = async (req, res) => {
  try {
    const limite = Math.min(50, Math.max(1, Number.parseInt(req.query.limite, 10) || 20));
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const { data, error } = await req.supabase.rpc('actividad_social_v2', {
      p_limite: limite, p_offset: offset, p_seguidos: req.query.seguidos === 'true'
    });
    if (error) throw error;
    res.json({ exito: true, datos: await prepararActividad(req.supabase, data || []) });
  } catch (error) {
    console.error('Error al cargar el feed:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar el feed.' });
  }
};

const buscar = async (req, res) => {
  const texto = String(req.query.q || '').trim().slice(0, 60);
  if (texto.length === 1) return res.json({ exito: true, datos: [], hayMas: false });
  const offset = Math.min(100000, Math.max(0, Number.parseInt(req.query.offset, 10) || 0));
  try {
    const [seguidos, propio] = await Promise.all([
      seguidosDe(req.supabase, req.usuario.id),
      req.supabase.from('usuario').select('id_equipo_favorito').eq('id_usuario', req.usuario.id).maybeSingle()
    ]);
    if (propio.error) throw propio.error;
    const favorito = propio.data?.id_equipo_favorito ?? null;
    const consultaBase = () => req.supabase.from('usuario').select(CAMPOS).neq('id_usuario', req.usuario.id)
      .order('nickname').order('id_usuario');
    let perfiles, hayMas = false;
    if (texto) {
      const { data, error } = await consultaBase().ilike('nickname', '%' + escaparBusqueda(texto) + '%').range(offset, offset + 20);
      if (error) throw error;
      hayMas = (data || []).length > 20;
      perfiles = (data || []).slice(0, 20);
    } else {
      const delClub = favorito == null ? { data: [], error: null }
        : await consultaBase().eq('id_equipo_favorito', favorito).limit(24);
      if (delClub.error) throw delClub.error;
      const candidatos = new Map((delClub.data || []).filter(p => !seguidos.has(p.id_usuario)).map(p => [p.id_usuario, p]));
      for (let desde = 0; candidatos.size < 12; desde += 40) {
        const general = await consultaBase().range(desde, desde + 39);
        if (general.error) throw general.error;
        for (const p of general.data || []) if (!seguidos.has(p.id_usuario)) candidatos.set(p.id_usuario, p);
        if ((general.data || []).length < 40) break;
      }
      perfiles = [...candidatos.values()].slice(0, 12);
    }
    res.json({ exito: true, datos: await decorarPerfiles(req.supabase, perfiles, seguidos, favorito), hayMas, total: seguidos.size });
  } catch (error) {
    console.error('Error al buscar perfiles:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo buscar perfiles.' });
  }
};

const siguiendo = async (req, res) => {
  const offset = Math.min(100000, Math.max(0, Number.parseInt(req.query.offset, 10) || 0));
  try {
    const { data, count, error } = await req.supabase.from('seguimiento')
      .select('id_seguido,created_at', { count: 'exact' }).eq('id_seguidor', req.usuario.id)
      .order('created_at', { ascending: false }).order('id_seguido').range(offset, offset + 19);
    if (error) throw error;
    const ids = (data || []).map(s => s.id_seguido);
    if (!ids.length) return res.json({ exito: true, datos: [], total: count || 0, hayMas: false });
    const { data: usuarios, error: err } = await req.supabase.from('usuario').select(CAMPOS).in('id_usuario', ids);
    if (err) throw err;
    const mapa = new Map((usuarios || []).map(p => [p.id_usuario, p]));
    const ordenados = ids.map(id => mapa.get(id)).filter(Boolean);
    res.json({ exito: true, datos: await decorarPerfiles(req.supabase, ordenados, new Set(ids)),
      total: count || 0, hayMas: offset + ids.length < (count || 0) });
  } catch (error) {
    console.error('Error al cargar seguidos:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar tu lista.' });
  }
};

const seguidores = async (req, res) => {
  const offset = Math.min(100000, Math.max(0, Number.parseInt(req.query.offset, 10) || 0));
  try {
    const { data, count, error } = await req.supabase.from('seguimiento')
      .select('id_seguidor,created_at', { count: 'exact' }).eq('id_seguido', req.usuario.id)
      .order('created_at', { ascending: false }).order('id_seguidor').range(offset, offset + 19);
    if (error) throw error;
    const ids = (data || []).map(s => s.id_seguidor);
    if (!ids.length) return res.json({ exito: true, datos: [], total: count || 0, hayMas: false });
    const [{ data: usuarios, error: err }, seguidos] = await Promise.all([
      req.supabase.from('usuario').select(CAMPOS).in('id_usuario', ids),
      seguidosDe(req.supabase, req.usuario.id)
    ]);
    if (err) throw err;
    const mapa = new Map((usuarios || []).map(p => [p.id_usuario, p]));
    const ordenados = ids.map(id => mapa.get(id)).filter(Boolean);
    res.json({ exito: true, datos: await decorarPerfiles(req.supabase, ordenados, seguidos),
      total: count || 0, hayMas: offset + ids.length < (count || 0) });
  } catch (error) {
    console.error('Error al cargar seguidores:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudieron cargar tus seguidores.' });
  }
};

const resumenRed = async (req, res) => {
  try {
    const [entrantes, salientes] = await Promise.all([
      req.supabase.from('seguimiento').select('*', { count: 'exact', head: true }).eq('id_seguido', req.usuario.id),
      req.supabase.from('seguimiento').select('*', { count: 'exact', head: true }).eq('id_seguidor', req.usuario.id)
    ]);
    if (entrantes.error || salientes.error) throw entrantes.error || salientes.error;
    res.json({ exito: true, datos: { seguidores: entrantes.count || 0, siguiendo: salientes.count || 0 } });
  } catch (error) {
    console.error('Error al cargar el resumen de red:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudo cargar tu red.' });
  }
};

const detalle = async (req, res) => {
  if (!validarId(req.params.id)) return res.status(400).json({ exito: false, mensaje: 'Valoración no válida.' });
  try {
    const { data, error } = await req.supabase.rpc('detalle_actividad_social_v2', { p_id: req.params.id });
    if (error) throw error;
    if (!data) return res.status(404).json({ exito: false, mensaje: 'Valoración no disponible.' });
    const [valoracion] = await prepararActividad(req.supabase, [data]);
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
    const offset = Math.min(100000, Math.max(0, Number.parseInt(req.query.offset, 10) || 0));
    const { data: actividad, error: errorActividad } = await req.supabase.rpc('actividad_social_v2', {
      p_usuario: id, p_limite: 21, p_offset: offset
    });
    if (errorActividad) throw errorActividad;
    const [decorado] = await decorarPerfiles(req.supabase, [data], new Set(seguimiento ? [id] : []));
    res.json({ exito: true, datos: { ...decorado, propio: id === req.usuario.id,
      hayMas: (actividad || []).length > 20, actividad: await prepararActividad(req.supabase, (actividad || []).slice(0, 20)) } });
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

const estadisticas = async (req, res) => {
  if (!validarId(req.params.id)) return res.status(400).json({ exito: false, mensaje: 'Perfil no válido.' });
  try {
    const { data, error } = await req.supabase.from('usuario').select('id_usuario').eq('id_usuario', req.params.id).maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ exito: false, mensaje: 'Perfil no disponible.' });
    res.json({ exito: true, datos: await estadisticasPerfil(req.supabase, req.params.id) });
  } catch (error) {
    console.error('Error al cargar estadísticas de perfil:', error.message);
    res.status(500).json({ exito: false, mensaje: 'No se pudieron cargar las estadísticas.' });
  }
};

module.exports = { feed, buscar, siguiendo, seguidores, resumenRed, detalle, perfil, estadisticas, seguir: cambiarSeguimiento(true), dejarDeSeguir: cambiarSeguimiento(false) };
