require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parseArgs } = require('node:util');
const axios = require('axios');
const catalogo = require('../config/catalogoCompeticiones.json');
const { prepararCarga } = require('../services/importarCompeticion');

const raiz = path.resolve(__dirname, '../.datos-api-football');

function guardar(ruta, datos) {
  const archivo = path.join(raiz, ruta);
  fs.writeFileSync(archivo + '.tmp', JSON.stringify(datos));
  fs.renameSync(archivo + '.tmp', archivo);
}
function leer(ruta) {
  const archivo = path.join(raiz, ruta);
  return fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, 'utf8')) : null;
}

// Alterna las competiciones para que los primeros detalles no pertenezcan todos a una sola liga.
function intercalar(grupos) {
  const salida = [];
  const longitud = Math.max(0, ...grupos.map(g => g.length));
  for (let i = 0; i < longitud; i++) for (const grupo of grupos) if (grupo[i]) salida.push(grupo[i]);
  return salida;
}

// Limita las muestras por competición y temporada, contando los detalles ya guardados.
function seleccionarPendientes(cargas, detalles, limite = 2) {
  const guardados = new Set(detalles.map(f => f.fixture.id));
  const cantidades = new Map();
  for (const f of detalles) {
    const clave = f.league.id + ':' + f.league.season;
    cantidades.set(clave, (cantidades.get(clave) || 0) + 1);
  }
  return intercalar(cargas.filter(c => c.datosTemporada.coverage?.fixtures?.lineups ||
    c.datosTemporada.coverage?.fixtures?.events).map(c => {
    const clave = c.liga.id + ':' + c.datosTemporada.year;
    const restantes = Math.max(0, limite - (cantidades.get(clave) || 0));
    return c.partidos.filter(p => p.estado === 2 && !guardados.has(p.id_partido))
      // Prioriza partidos con goles para facilitar la prueba de eventos.
      .sort((a, b) => Number((b.goles_local || 0) + (b.goles_visitante || 0) > 0) -
        Number((a.goles_local || 0) + (a.goles_visitante || 0) > 0) || a.id_partido - b.id_partido)
      .slice(0, restantes).map(p => ({ id: p.id_partido, competicion: p.id_competicion, temporada: p.temporada }));
  }));
}

function reducirDetalle(f) {
  return {
    fixture: { id: f.fixture.id }, league: { id: f.league.id, season: f.league.season },
    teams: { home: { id: f.teams.home.id }, away: { id: f.teams.away.id } }, goals: f.goals,
    lineups: Array.isArray(f.lineups) ? f.lineups.map(l => ({ team: { id: l.team?.id },
      startXI: l.startXI || [], substitutes: l.substitutes || [] })) : null,
    events: Array.isArray(f.events) ? f.events.map(e => ({ type: e.type, detail: e.detail,
      player: e.player, assist: e.assist, time: e.time })) : null
  };
}

async function main() {
  const { values } = parseArgs({ options: {
    help: { type: 'boolean', default: false },
    temporadas: { type: 'string', default: '2022,2023,2024' },
    'max-peticiones': { type: 'string', default: '95' },
    reserva: { type: 'string', default: '5' },
    muestras: { type: 'string', default: '2' },
    detalles: { type: 'boolean', default: false },
    'detalles-completos': { type: 'boolean', default: false }
  } });
  if (values.help) {
    console.log('Uso: node scripts/descargar-historico.cjs [--temporadas 2022,2023,2024] [--detalles] ' +
      '[--muestras 2] [--max-peticiones 95] [--reserva 5] [--detalles-completos]');
    return;
  }
  const temporadas = [...new Set(values.temporadas.split(',').map(Number))];
  const maximo = Number(values['max-peticiones']);
  const reserva = Number(values.reserva), muestras = Number(values.muestras);
  if (!temporadas.length || temporadas.some(t => !Number.isInteger(t) || t < 1900 || t > 9999) ||
      !Number.isInteger(maximo) || maximo < 1 || maximo > 95 ||
      !Number.isInteger(reserva) || reserva < 0 || reserva > 95 ||
      !Number.isInteger(muestras) || muestras < 1 || muestras > 10) {
    throw new Error('Indica temporadas válidas, 1–95 peticiones, 0–95 de reserva y 1–10 muestras.');
  }
  if (!process.env.API_FOOTBALL_KEY) throw new Error('Falta API_FOOTBALL_KEY.');
  const intervalo = Number(process.env.API_FOOTBALL_INTERVALO_MS || 6500);
  if (!Number.isInteger(intervalo) || intervalo < 6500) throw new Error('El intervalo mínimo de esta descarga es 6500 ms.');
  const api = axios.create({ baseURL: 'https://v3.football.api-sports.io', timeout: 45000,
    headers: { 'x-apisports-key': process.env.API_FOOTBALL_KEY } });
  const { data: estado } = await api.get('/status');
  const cuota = estado.response?.requests;
  if (!cuota || !estado.response?.subscription?.active) throw new Error('No se pudo verificar una suscripción activa.');
  const presupuesto = Math.min(maximo, Math.max(0, Number(cuota.limit_day) - Number(cuota.current) - reserva));
  if (!Number.isFinite(presupuesto)) throw new Error('No se pudo verificar la cuota.');
  let usadas = 0, ultima = 0;
  fs.mkdirSync(raiz, { recursive: true });
  async function consultar(ruta, params) {
    const resultados = [];
    for (let pagina = 1, total = 1; pagina <= total; pagina++) {
      if (usadas >= presupuesto) return null;
      const espera = Math.max(0, intervalo - (Date.now() - ultima));
      if (espera) await new Promise(resolve => setTimeout(resolve, espera));
      ultima = Date.now();
      usadas++;
      const { data } = await api.get(ruta, { params: pagina === 1 ? params : { ...params, page: pagina } });
      if (Object.keys(data.errors || {}).length || !Array.isArray(data.response)) {
        throw new Error('API-Football rechazó la consulta. Comprueba el plan y la cobertura.');
      }
      total = Number(data.paging?.total || 1);
      if (!Number.isInteger(total) || total < pagina || total > 100) throw new Error('Paginación inesperada.');
      resultados.push(...data.response);
    }
    return resultados;
  }
  const cargas = [];
  for (const temporada of temporadas) {
    const nombre = 'catalogo-' + temporada + '.json';
    let ligas = leer(nombre);
    if (!ligas) {
      const respuesta = await consultar('/leagues', { season: temporada });
      if (!respuesta) break;
      ligas = respuesta.filter(l => catalogo.some(c => c.id_competicion === l.league?.id) &&
        l.seasons?.some(t => t.year === temporada));
      guardar(nombre, ligas);
      console.log('Catálogo ' + temporada + ' guardado. Competiciones ' + ligas.length + '.');
    }
    for (const entrada of catalogo) {
      const liga = ligas.find(l => l.league.id === entrada.id_competicion);
      if (!liga) continue;
      const archivo = 'partidos-' + entrada.id_competicion + '-' + temporada + '.json';
      let carga = leer(archivo);
      if (!carga) {
        const respuesta = await consultar('/fixtures', { league: entrada.id_competicion, season: temporada });
        if (!respuesta) break;
        carga = prepararCarga(liga, temporada, respuesta);
        guardar(archivo, carga);
        console.log(entrada.nombre + ' ' + temporada + ' · ' + carga.partidos.length + ' partidos.');
      }
      cargas.push(carga);
    }
  }
  if ((values.detalles || values['detalles-completos']) && usadas < presupuesto) {
    const archivos = fs.readdirSync(raiz).filter(n => /^detalles-[a-f0-9]+\.json$/.test(n));
    const detalles = archivos.flatMap(n => leer(n));
    const pendientes = seleccionarPendientes(cargas, detalles, values['detalles-completos'] ? Infinity : muestras);
    console.log('Detalles pendientes según el límite elegido ' + pendientes.length + '.');
    const tamanoLote = String(estado.response.subscription.plan).toLowerCase() === 'free' ? 1 : 20;
    for (let i = 0; i < pendientes.length && usadas < presupuesto; i += tamanoLote) {
      const lote = pendientes.slice(i, i + tamanoLote);
      const parametros = tamanoLote === 1 ? { id: lote[0].id } : { ids: lote.map(p => p.id).join('-') };
      const respuesta = await consultar('/fixtures', parametros);
      if (!respuesta) break;
      const porId = new Map(respuesta.map(f => [f.fixture?.id, f]));
      if (porId.size !== lote.length || lote.some(p => {
        const f = porId.get(p.id);
        return !f || f.league?.id !== p.competicion || f.league?.season !== p.temporada ||
          f.teams?.home?.id == null || f.teams?.away?.id == null;
      })) throw new Error('La API devolvió detalles incompletos o de otra competición.');
      const reducido = lote.map(p => reducirDetalle(porId.get(p.id)));
      const hash = crypto.createHash('sha256').update(lote.map(p => p.id).join('-')).digest('hex').slice(0, 20);
      guardar('detalles-' + hash + '.json', reducido);
      if (tamanoLote > 1 || (i + 1) % 10 === 0) {
        console.log('Detalles guardados ' + Math.min(i + tamanoLote, pendientes.length) + ' de ' + pendientes.length + '.');
      }
    }
  }
  console.log('Descarga terminada. Peticiones utilizadas ' + usadas + ' de ' + presupuesto +
    '. Los archivos quedan en backend/.datos-api-football/.');
}

if (require.main === module) main().catch(error => {
  console.error('Descarga interrumpida. ' + (error.response?.status
    ? 'API-Football respondió HTTP ' + error.response.status + '.'
    : error.code ? 'Error de conexión ' + error.code + '.' : error.message));
  process.exitCode = 1;
});

module.exports = { intercalar, reducirDetalle, seleccionarPendientes };
