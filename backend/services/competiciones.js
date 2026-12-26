// Los identificadores de competición y partido proceden de API-Football.
const erroresEsquema = new Set(['42P01', '42703', 'PGRST204', 'PGRST205']);
const catalogoInicial = require('../config/catalogoCompeticiones.json');

function errorAmbito(mensaje, estado = 400) {
  return Object.assign(new Error(mensaje), { estado });
}

async function consultarCatalogo(db) {
  const [competencias, temporadas, sinAsignar] = await Promise.all([
    db.from('competicion').select('id_competicion,nombre,pais,categoria').order('nombre'),
    db.from('competicion_temporada').select('id_competicion,temporada,fecha_inicio,fecha_fin,cobertura,sincronizada_en').order('temporada', { ascending: false }),
    db.from('partido').select('id_partido', { count: 'exact', head: true }).is('id_competicion', null)
  ]);
  const error = [competencias.error, temporadas.error, sinAsignar.error].find(Boolean);
  if (error) {
    if (erroresEsquema.has(error.code)) return { disponible: false,
      competiciones: catalogoInicial.map(c => ({ ...c, temporadas: [] })), haySinAsignar: true,
      predeterminado: { competicion: null, temporada: null } };
    throw error;
  }
  const porCompeticion = new Map((temporadas.data || []).map(t => [t.id_competicion, []]));
  for (const t of temporadas.data || []) porCompeticion.get(t.id_competicion).push(t);
  const lista = (competencias.data || []).map(c => ({ ...c, temporadas: porCompeticion.get(c.id_competicion) || [] }));
  const preferida = lista.find(c => c.id_competicion === 140 && c.temporadas.some(t => t.sincronizada_en));
  const primera = preferida || lista.find(c => c.temporadas.some(t => t.sincronizada_en)) ||
    lista.find(c => c.temporadas.length);
  const haySinAsignar = (sinAsignar.count || 0) > 0;
  const predeterminado = primera && primera.temporadas.some(t => t.sincronizada_en)
    ? { competicion: primera.id_competicion, temporada: primera.temporadas.find(t => t.sincronizada_en).temporada }
    : haySinAsignar ? { competicion: null, temporada: null }
    : primera ? { competicion: primera.id_competicion, temporada: primera.temporadas[0].temporada } : null;
  return { disponible: true, competiciones: lista, haySinAsignar, predeterminado };
}

// El catálogo es público y cambia al sincronizar competiciones, no al votar.
const catalogos = new WeakMap();
async function obtenerCatalogo(db) {
  const anterior = catalogos.get(db);
  if (anterior && anterior.hasta > Date.now()) return anterior.promesa;
  const entrada = { hasta: Date.now() + 60000, promesa: consultarCatalogo(db) };
  catalogos.set(db, entrada);
  try { return await entrada.promesa; }
  catch (error) {
    if (catalogos.get(db) === entrada) catalogos.delete(db);
    throw error;
  }
}

function entero(valor) {
  return typeof valor === 'string' && /^\d+$/.test(valor) && Number.isSafeInteger(Number(valor)) ? Number(valor) : NaN;
}

async function resolverAmbito(db, parametros = {}) {
  const { competicion, temporada, ambito } = parametros;
  if (ambito !== undefined && (ambito !== 'legado' || competicion !== undefined || temporada !== undefined)) {
    throw errorAmbito('El ámbito de competición no es válido.');
  }
  if (competicion !== undefined || temporada !== undefined) {
    if (entero(competicion) < 1 || !Number.isFinite(entero(competicion)) ||
        !Number.isFinite(entero(temporada)) || entero(temporada) < 1900 || entero(temporada) > 9999) {
      throw errorAmbito('Indica una competición y una temporada válidas.');
    }
  }
  const catalogo = await obtenerCatalogo(db);
  if (!catalogo.disponible && competicion !== undefined) {
    throw errorAmbito('Falta aplicar la migración de competiciones.', 503);
  }
  const seleccion = competicion !== undefined ? { competicion: entero(competicion), temporada: entero(temporada) }
    : ambito === 'legado' ? { competicion: null, temporada: null } : catalogo.predeterminado;
  return { ...seleccion, migrado: catalogo.disponible, vacio: !seleccion };
}

// ruta permite filtrar una relación de PostgREST, por ejemplo «partido».
function aplicarAmbito(consulta, ambito, ruta = '') {
  if (!ambito || !ambito.migrado) return consulta;
  const prefijo = ruta ? ruta + '.' : '';
  if (ambito.vacio) return consulta.eq(prefijo + 'id_competicion', -1);
  if (ambito.competicion == null) return consulta.is(prefijo + 'id_competicion', null);
  return consulta.eq(prefijo + 'id_competicion', ambito.competicion).eq(prefijo + 'temporada', ambito.temporada);
}

async function leerPaginado(db, tabla, columnas, orden, preparar = q => q) {
  const filas = [];
  const paso = 1000;
  for (let desde = 0; ; desde += paso) {
    let consulta = db.from(tabla).select(columnas);
    consulta = preparar(consulta).order(orden, { ascending: true }).range(desde, desde + paso - 1);
    const { data, error } = await consulta;
    if (error) throw error;
    filas.push(...(data || []));
    if (!data || data.length < paso) return filas;
  }
}

function middlewareAmbito(db) {
  return async (req, res, next) => {
    try { req.ambito = await resolverAmbito(db, req.query); next(); }
    catch (error) { res.status(error.estado || 500).json({ exito: false, mensaje: error.estado ? error.message : 'No se pudo cargar la competición.' }); }
  };
}

async function leerEventosRanking(db, ambito, tipos) {
  const relacion = ambito?.migrado ? ', partido:partido!inner(id_competicion,temporada)' : '';
  return leerPaginado(db, 'evento_partido', `id_jugador,tipo_evento,jugador:id_jugador(nombre,posicion)${relacion}`,
    'id_evento', q => aplicarAmbito(q.in('tipo_evento', tipos), ambito, 'partido'));
}

function claveRonda(p) {
  return p.ronda ? 'r:' + p.ronda : p.jornada != null ? 'j:' + p.jornada : 'sin-ronda';
}

function etiquetaRonda(p) {
  const regular = p.ronda?.match(/^Regular Season\s*-\s*(\d+)$/i);
  if (regular) return 'Jornada ' + regular[1];
  const fase = p.ronda?.match(/^(League Stage|Group Stage)\s*-\s*(\d+)$/i);
  if (fase) return (fase[1].toLowerCase() === 'league stage' ? 'Fase de liga' : 'Fase de grupos') + ' · Jornada ' + fase[2];
  const nombres = { 'Round of 16': 'Octavos de final', 'Quarter-finals': 'Cuartos de final',
    'Semi-finals': 'Semifinales', Final: 'Final' };
  return nombres[p.ronda] || p.ronda || (p.jornada != null ? 'Jornada ' + p.jornada : 'Sin ronda');
}

// Las fechas importadas se guardan en UTC en la columna histórica sin zona horaria.
function fechaImportada(fecha, idCompeticion) {
  if (!fecha || idCompeticion == null || typeof fecha !== 'string') return fecha;
  const iso = fecha.replace(' ', 'T');
  return /(?:Z|[+-]\d\d:\d\d)$/i.test(iso) ? iso : iso + 'Z';
}

module.exports = { obtenerCatalogo, resolverAmbito, aplicarAmbito, leerPaginado, middlewareAmbito,
  leerEventosRanking, claveRonda, etiquetaRonda, fechaImportada };
