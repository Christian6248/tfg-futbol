const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parseArgs } = require('node:util');
const { prepararDetalles } = require('../services/importarDetalles');

const raiz = path.resolve(__dirname, '../.datos-api-football');
const salida = path.join(raiz, 'sql');

function generarSql(tipo, datos) {
  if (!['competicion', 'detalles'].includes(tipo)) throw new Error('Tipo de carga inválido.');
  const json = JSON.stringify(datos);
  if (json.includes('$futvote$')) throw new Error('Delimitador SQL inesperado en los datos.');
  const hash = crypto.createHash('sha256').update(json).digest('hex');
  const marca = '$datos_' + hash + '$';
  if (json.includes(marca)) throw new Error('Delimitador de datos inesperado.');
  const plantilla = fs.readFileSync(path.resolve(__dirname, '../sql/importar-' + tipo + '.sql'), 'utf8');
  const sql = plantilla.replace('__CARGA__', () => marca + json + marca + '::jsonb');
  if (Buffer.byteLength(sql) > 800000) throw new Error('La carga excede el tamaño permitido.');
  return sql;
}

function main() {
  const { values } = parseArgs({ options: {
    base: { type: 'boolean', default: false }, detalles: { type: 'boolean', default: false },
    ids: { type: 'string' }
  } });
  if (!values.base && !values.detalles) throw new Error('Indica --base, --detalles o ambos.');
  let seleccion = null;
  if (values.ids !== undefined) {
    const ids = values.ids.split(',').map(Number);
    if (!values.detalles || ids.some(id => !Number.isSafeInteger(id) || id < 1) || new Set(ids).size !== ids.length) {
      throw new Error('--ids requiere --detalles y una lista de identificadores únicos válidos.');
    }
    seleccion = new Set(ids);
  }
  fs.mkdirSync(salida, { recursive: true });
  const archivos = fs.readdirSync(raiz);
  const cargas = archivos.filter(n => /^partidos-\d+-\d{4}\.json$/.test(n))
    .map(n => JSON.parse(fs.readFileSync(path.join(raiz, n), 'utf8')));
  const porPartido = new Map();
  for (const c of cargas) {
    for (const p of c.partidos) {
      if (porPartido.has(p.id_partido)) throw new Error('Partido duplicado entre cargas: ' + p.id_partido);
      porPartido.set(p.id_partido, c);
    }
    if (values.base && c.partidos.length) {
      const datos = { id_competicion: c.liga.id, temporada: c.datosTemporada.year,
        fecha_inicio: c.datosTemporada.start, fecha_fin: c.datosTemporada.end,
        cobertura: c.datosTemporada.coverage, equipos: c.equipos, arbitros: c.arbitros, partidos: c.partidos };
      fs.writeFileSync(path.join(salida, 'base-' + c.liga.id + '-' + c.datosTemporada.year + '.sql'),
        generarSql('competicion', datos));
    }
  }
  let partidos = 0, lotes = 0;
  if (values.detalles) {
    const detalles = archivos.filter(n => /^detalles-[a-f0-9]+\.json$/.test(n))
      .flatMap(n => JSON.parse(fs.readFileSync(path.join(raiz, n), 'utf8')));
    const vistos = new Set();
    const preparados = detalles.map(f => {
      const c = porPartido.get(f.fixture?.id);
      if (!c || f.league?.id !== c.liga.id || f.league?.season !== c.datosTemporada.year ||
          vistos.has(f.fixture.id)) throw new Error('Detalle duplicado o sin partido de origen.');
      vistos.add(f.fixture.id);
      return { id_partido: f.fixture.id, id_competicion: c.liga.id, temporada: c.datosTemporada.year,
        ...prepararDetalles(f, c.datosTemporada.coverage || {}) };
    }).filter(p => !seleccion || seleccion.has(p.id_partido));
    if (seleccion && preparados.length !== seleccion.size) throw new Error('Faltan detalles de algún identificador solicitado.');
    const archivosDetalle = [];
    for (let i = 0; i < preparados.length; i += 20) {
      const lote = preparados.slice(i, i + 20);
      const nombre = crypto.createHash('sha256').update(lote.map(p => p.id_partido).join('-')).digest('hex').slice(0, 20);
      const archivo = 'detalle-' + nombre + '.sql';
      fs.writeFileSync(path.join(salida, archivo), generarSql('detalles', lote));
      archivosDetalle.push(archivo);
      partidos += lote.length; lotes++;
    }
    fs.writeFileSync(path.join(salida, 'manifiesto-detalles.json'), JSON.stringify(archivosDetalle, null, 2));
  }
  console.log('Preparación terminada. Temporadas ' + cargas.length + ', detalles ' + partidos + ', lotes de detalle ' + lotes + '.');
}

if (require.main === module) {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { generarSql };
