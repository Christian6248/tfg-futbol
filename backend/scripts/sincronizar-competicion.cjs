require('dotenv').config();
const { parseArgs } = require('node:util');
const axios = require('axios');
const { prepararCarga, guardarCarga, validarCategoria, asignarPaisesEquipos } = require('../services/importarCompeticion');
const { guardarDetalles } = require('../services/importarDetalles');

async function main() {
  const { values } = parseArgs({ options: {
    competicion: { type: 'string' }, temporada: { type: 'string' },
    categoria: { type: 'string' }, aplicar: { type: 'boolean', default: false },
    detalles: { type: 'boolean', default: false }, 'limite-detalles': { type: 'string', default: '20' },
    muestras: { type: 'string', default: '2' }, 'detalles-completos': { type: 'boolean', default: false },
    'reintentar-sin-datos': { type: 'boolean', default: false }
  } });
  const id = Number(values.competicion), temporada = Number(values.temporada);
  if (!Number.isSafeInteger(id) || id < 1 || !Number.isInteger(temporada) || temporada < 1900 || temporada > 9999) {
    throw new Error('Indica --competicion ID --temporada AÑO. Sin --aplicar se realiza una simulación.');
  }
  validarCategoria(values.categoria);
  const limite = Number(values['limite-detalles']);
  const muestras = Number(values.muestras);
  if (!Number.isInteger(limite) || limite < 1 || limite > 200 ||
      !Number.isInteger(muestras) || muestras < 1 || muestras > 10 ||
      (values.detalles && !values.aplicar) ||
      ((values['reintentar-sin-datos'] || values['detalles-completos']) && !values.detalles)) {
    throw new Error('Los detalles requieren --aplicar, un límite de 1 a 200 y entre 1 y 10 muestras.');
  }
  if (!process.env.API_FOOTBALL_KEY) throw new Error('Configura API_FOOTBALL_KEY en el entorno privado del servidor.');
  const intervalo = Number(process.env.API_FOOTBALL_INTERVALO_MS || 6500);
  if (!Number.isInteger(intervalo) || intervalo < 1000) throw new Error('API_FOOTBALL_INTERVALO_MS debe ser al menos 1000.');
  const api = axios.create({ baseURL: 'https://v3.football.api-sports.io', timeout: 30000,
    headers: { 'x-apisports-key': process.env.API_FOOTBALL_KEY } });
  let ultimaSolicitud = 0;
  async function consultar(ruta, params) {
    const resultados = [];
    for (let pagina = 1, total = 1; pagina <= total; pagina++) {
      const espera = Math.max(0, intervalo - (Date.now() - ultimaSolicitud));
      if (espera) await new Promise(resolve => setTimeout(resolve, espera));
      ultimaSolicitud = Date.now();
      const { data } = await api.get(ruta, { params: pagina === 1 ? params : { ...params, page: pagina } });
      if (Object.keys(data.errors || {}).length || !Array.isArray(data.response)) {
        throw new Error('API-Football devolvió un error. Revisa la clave, la cuota y la cobertura.');
      }
      total = Number(data.paging?.total || 1);
      if (!Number.isInteger(total) || total < pagina || total > 100) throw new Error('Paginación inesperada de API-Football.');
      resultados.push(...data.response);
    }
    return resultados;
  }
  const ligas = await consultar('/leagues', { id, season: temporada });
  const liga = ligas.find(l => l.league?.id === id);
  if (!liga) throw new Error('No se encontró la competición para esa temporada.');
  const fixtures = await consultar('/fixtures', { league: id, season: temporada });
  const carga = prepararCarga(liga, temporada, fixtures);
  console.log(`${carga.liga.name} · ${temporada}: ${carga.partidos.length} partidos, ${carga.equipos.length} equipos, ${carga.arbitros.length} árbitros.`);
  if (!values.aplicar) {
    console.log('Simulación terminada. No se escribió en Supabase.');
    return;
  }
  const { obtenerClienteSincronizacion } = require('../config/supabaseSyncClient');
  const db = obtenerClienteSincronizacion();
  asignarPaisesEquipos(carga, await consultar('/teams', { league: id, season: temporada }));
  await guardarCarga(db, carga, values.categoria);
  console.log('Importación de partidos y equipos completada. Alineaciones y eventos se sincronizan por separado.');
  if (!values.detalles) return;
  const { data: estado } = await api.get('/status');
  if (!estado.response?.subscription?.active || !estado.response?.requests) {
    throw new Error('No se pudo verificar el plan y la cuota de API-Football.');
  }
  const gratuito = String(estado.response.subscription.plan).toLowerCase() === 'free';
  const cuota = Math.max(0, Number(estado.response.requests.limit_day) - Number(estado.response.requests.current) - 5);
  if (!Number.isFinite(cuota)) throw new Error('No se pudo verificar la cuota de API-Football.');
  const finalizados = carga.partidos.filter(p => p.estado === 2).map(p => p.id_partido);
  const pendientes = [], reintentos = [];
  let procesados = 0;
  for (let i = 0; i < finalizados.length; i += 100) {
    const { data, error } = await db.from('partido').select('id_partido,detalles_sincronizados_en,estado_detalles')
      .in('id_partido', finalizados.slice(i, i + 100));
    if (error) throw error;
    for (const p of data) {
      const sinDatos = Object.values(p.estado_detalles || {}).includes('sin_datos');
      if (p.detalles_sincronizados_en) {
        procesados++;
        if (values['reintentar-sin-datos'] && sinDatos) reintentos.push(p.id_partido);
      } else pendientes.push(p.id_partido);
    }
  }
  const tamanoLote = gratuito ? 1 : 20;
  const nuevos = values['detalles-completos'] ? pendientes.length : Math.max(0, muestras - procesados);
  const tanda = [...reintentos, ...pendientes.slice(0, nuevos)].slice(0, Math.min(limite, Math.floor(cuota) * tamanoLote));
  for (let i = 0; i < tanda.length; i += tamanoLote) {
    const ids = tanda.slice(i, i + tamanoLote);
    const detalles = await consultar('/fixtures', gratuito ? { id: ids[0] } : { ids: ids.join('-') });
    const recibidos = new Set(detalles.map(f => f.fixture?.id));
    if (recibidos.size !== ids.length || ids.some(id => !recibidos.has(id)) ||
        detalles.some(f => f.league?.id !== id || f.league?.season !== temporada)) {
      throw new Error('La API devolvió detalles incompletos o de otra competición.');
    }
    await guardarDetalles(db, detalles, carga.datosTemporada.coverage || {});
    console.log(`Detalles procesados: ${i + ids.length} de ${tanda.length}.`);
  }
  console.log(`Lote de detalles terminado. Partidos procesados: ${tanda.length}.`);
}

main().catch(error => {
  console.error('No se completó la sincronización:', error.message || 'Error de base de datos.');
  process.exitCode = 1;
});
