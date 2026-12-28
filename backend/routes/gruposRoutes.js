const router = require('express').Router();
const verificarToken = require('../middleware/authMiddleware');
router.use(verificarToken);
const gestion = new Set(['listar', 'crear', 'responder', 'detalle', 'invitar', 'buscar', 'revocar', 'salir',
  'expulsar', 'transferir', 'eliminar', 'enlace_crear', 'enlace_revocar', 'enlace_ver', 'enlace_unirse', 'crear_reto']);
const acciones = new Set([...gestion, 'crear_reto', 'pronosticar', 'partidos', 'opciones_reto', 'buscar_red', 'panel']);
const errores = new Set([
  'Sesión requerida', 'El nombre debe tener entre 2 y 60 caracteres', 'Grupo no válido', 'Grupo requerido',
  'Invitación no disponible', 'No perteneces a este grupo', 'Solo quien creó el grupo puede hacer esto',
  'Usuario no disponible', 'Esta persona ya pertenece al grupo', 'Partido no válido', 'El partido ya no está disponible',
  'Pronóstico no válido', 'La predicción debe estar entre 0 y 10 con un decimal como máximo',
  'El plazo del pronóstico ha terminado', 'Acción desconocida', 'Enlace no válido o caducado',
  'Persona no válida', 'Selecciona hasta 20 personas', 'Transfiere la propiedad o elimina el grupo antes de salir',
  'El nombre de confirmación no coincide', 'Este partido ya tiene un reto en el grupo',
  'El grupo ya ha creado sus dos retos esta semana', 'Filtros no válidos'
]);
router.post('/accion', async (req, res) => {
  const { accion, datos = {} } = req.body || {};
  if (!acciones.has(accion) || !datos || typeof datos !== 'object' || Array.isArray(datos)) {
    return res.status(400).json({ exito: false, mensaje: 'Solicitud no válida.' });
  }
  let llamada;
  if (accion === 'panel') {
    llamada = req.supabase.rpc('panel_retos_v1');
  } else if (accion === 'buscar_red') {
    const relaciones = ['siguiendo', 'seguidores', 'mutuos', 'comunidad'];
    const grupoValido = datos.grupo == null || (typeof datos.grupo === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(datos.grupo));
    if (!relaciones.includes(datos.relacion) || !grupoValido || typeof (datos.texto ?? '') !== 'string' ||
        !Number.isInteger(datos.offset) || datos.offset < 0 || datos.offset > 1000000) {
      return res.status(400).json({ exito: false, mensaje: 'Filtros no válidos.' });
    }
    llamada = req.supabase.rpc('buscar_invitables_v1', {
      p_texto: (datos.texto || '').slice(0, 80), p_grupo: datos.grupo || null,
      p_relacion: datos.relacion, p_offset: datos.offset
    });
  } else if (accion === 'opciones_reto') {
    const grupoValido = typeof datos.grupo === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(datos.grupo);
    if (!grupoValido || typeof (datos.texto ?? '') !== 'string' || (datos.texto || '').length > 80 ||
        !['sugeridos', 'todos', 'cupo'].includes(datos.modo) || !Number.isInteger(datos.offset) ||
        datos.offset < 0 || datos.offset > 10000 ||
        (datos.fecha != null && (typeof datos.fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha)))) {
      return res.status(400).json({ exito: false, mensaje: 'Filtros no válidos.' });
    }
    llamada = req.supabase.rpc('opciones_retos_v2', {
      p_grupo: datos.grupo, p_texto: (datos.texto || '').trim(), p_fecha: datos.fecha || null,
      p_modo: datos.modo, p_offset: datos.offset
    });
  } else if (accion === 'partidos') {
    const fechaValida = v => v == null || (typeof v === 'string' && v.length <= 32 && Number.isFinite(Date.parse(v)));
    if (!fechaValida(datos.desde) || !fechaValida(datos.hasta) || typeof (datos.texto ?? '') !== 'string') {
      return res.status(400).json({ exito: false, mensaje: 'Filtros de fecha no válidos.' });
    }
    llamada = req.supabase.rpc('partidos_para_retos_v1', {
      p_texto: (datos.texto || '').slice(0, 80), p_desde: datos.desde || null, p_hasta: datos.hasta || null
    });
  } else llamada = req.supabase.rpc(gestion.has(accion) ? 'grupos_v2' : 'pronosticos_v1', { p_accion: accion, p_datos: datos });
  const { data, error } = await llamada;
  if (error) {
    const estado = error.code === '42501' ? 403 : ['22023', '22P02', '22007', '22008'].includes(error.code) ? 400 : 503;
    return res.status(estado).json({ exito: false, mensaje: errores.has(error.message) ? error.message : 'No se pudo completar la operación.' });
  }
  return res.json({ exito: true, datos: data });
});
module.exports = router;
