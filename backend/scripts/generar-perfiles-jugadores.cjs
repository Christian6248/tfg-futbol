// Genera SQL a partir de perfiles públicos verificados. No escribe en la base.
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { nombrePais } = require('../utils/paisesEquipos');
const { values } = parseArgs({ options: {
  peticiones: { type: 'string', default: '0' },
  catalogo: { type: 'boolean', default: false },
  excluir: { type: 'string' },
  salida: { type: 'string', default: 'sql/perfiles-generados.sql' }
} });
const carpeta = path.join(__dirname, '../.datos-api-football');
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
const literal = s => "'" + s.replace(/'/g, "''") + "'";
const perfiles = new Map();
function guardarPerfil(p) {
  if (!Number.isSafeInteger(p?.id) || p.id < 1) return;
  const pais = nombrePais(p.nationality);
  if (!pais || !/^[\p{L}\p{M} .'-]{2,100}$/u.test(pais)) return;
  const foto = typeof p.photo === 'string' && /^https:\/\/media\.api-sports\.io\/football\/players\/\d+\.png$/.test(p.photo)
    ? p.photo : null;
  perfiles.set(p.id, { pais, foto });
}
async function main() {
  const max = Number(values.peticiones);
  if (!Number.isInteger(max) || max < 0 || max > 30) throw new Error('Indica entre 0 y 30 peticiones.');
  fs.mkdirSync(carpeta, { recursive: true });
  for (const archivo of fs.readdirSync(carpeta)) {
    if (/^posicion-\d+\.json$/.test(archivo)) guardarPerfil(JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8')));
    if (/^perfiles-liga-\d+-\d+-\d+\.json$/.test(archivo)) {
      JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8')).forEach(guardarPerfil);
    }
    if (/^perfiles-catalogo-\d+\.json$/.test(archivo)) {
      JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8')).forEach(guardarPerfil);
    }
  }
  if (values.catalogo) {
    if (!process.env.API_FOOTBALL_KEY) throw new Error('Falta API_FOOTBALL_KEY.');
    const headers = { 'x-apisports-key': process.env.API_FOOTBALL_KEY };
    const base = 'https://v3.football.api-sports.io';
    const estado = await fetch(base + '/status', { headers }).then(r => r.json());
    const cuota = estado.response?.requests;
    if (!cuota || cuota.limit_day - cuota.current < 53) throw new Error('La cuota no conserva la reserva de 50 solicitudes.');
    const paginas = String(estado.response?.subscription?.plan).toLowerCase() === 'free' ? 3 : 10;
    for (let pagina = 1; pagina <= paginas; pagina++) {
      const archivo = path.join(carpeta, `perfiles-catalogo-${pagina}.json`);
      if (fs.existsSync(archivo)) continue;
      await esperar(8000);
      const respuesta = await fetch(`${base}/players/profiles?page=${pagina}`, { headers });
      const cuerpo = await respuesta.json();
      if (!respuesta.ok || Object.keys(cuerpo.errors || {}).length) throw new Error('La API rechazó el catálogo de perfiles.');
      const lista = (cuerpo.response || []).map(x => x.player).filter(Boolean);
      fs.writeFileSync(archivo, JSON.stringify(lista));
      lista.forEach(guardarPerfil);
      if (pagina >= (cuerpo.paging?.total || 1)) break;
    }
  }
  if (max) {
    if (!process.env.API_FOOTBALL_KEY) throw new Error('Falta API_FOOTBALL_KEY.');
    const headers = { 'x-apisports-key': process.env.API_FOOTBALL_KEY };
    const base = 'https://v3.football.api-sports.io';
    const estado = await fetch(base + '/status', { headers }).then(r => r.json());
    const cuota = estado.response?.requests;
    if (!cuota || cuota.limit_day - cuota.current < max + 50) throw new Error('La cuota no conserva la reserva de 50 solicitudes.');
    const maxPaginas = String(estado.response?.subscription?.plan).toLowerCase() === 'free' ? 3 : 100;
    // Primera página de cada competición del catálogo, antes de ampliar páginas.
    const ligas = [140, 39, 135, 61, 78, 2, 3, 848, 13, 5];
    let realizadas = 0;
    const agotadas = new Set();
    for (let pagina = 1; pagina <= maxPaginas && realizadas < max && agotadas.size < ligas.length; pagina++) {
      for (const liga of ligas) {
        if (realizadas >= max) break;
        if (agotadas.has(liga)) continue;
        const archivo = path.join(carpeta, `perfiles-liga-${liga}-2024-${pagina}.json`);
        if (fs.existsSync(archivo)) {
          if (!JSON.parse(fs.readFileSync(archivo, 'utf8')).length) agotadas.add(liga);
          continue;
        }
        await esperar(6500);
        const respuesta = await fetch(`${base}/players?league=${liga}&season=2024&page=${pagina}`, { headers });
        const cuerpo = await respuesta.json();
        realizadas++;
        if (!respuesta.ok || Object.keys(cuerpo.errors || {}).length) throw new Error('La API rechazó una consulta de perfiles.');
        const lista = (cuerpo.response || []).map(x => x.player).filter(Boolean);
        fs.writeFileSync(archivo, JSON.stringify(lista));
        lista.forEach(guardarPerfil);
        if (!lista.length || pagina >= (cuerpo.paging?.total || Infinity)) agotadas.add(liga);
      }
    }
  }
  if (!perfiles.size) throw new Error('No hay perfiles verificados.');
  const anteriores = new Set((values.excluir || '').split(',').filter(Boolean).flatMap(archivo =>
    [...fs.readFileSync(path.resolve(__dirname, '..', archivo), 'utf8').matchAll(/^\((\d+),/gm)].map(m => Number(m[1]))));
  const filas = [...perfiles].filter(([id]) => !anteriores.has(id)).sort(([a], [b]) => a - b).map(([id, p]) =>
    `(${id}, ${literal(p.pais)}, ${p.foto ? literal(p.foto) : 'null'}::text)`);
  if (!filas.length) throw new Error('No hay perfiles nuevos para exportar.');
  const sql = '\n-- Perfiles públicos verificados mediante API-Football.\n' +
    'update public.jugador j set nacionalidad = v.pais, foto_url = coalesce(j.foto_url, v.foto)\n' +
    'from (values\n' + filas.join(',\n') + '\n) as v(id, pais, foto)\n' +
    'where j.id_jugador = v.id and j.nacionalidad is null;\n';
  fs.writeFileSync(path.resolve(__dirname, '..', values.salida), sql);
  console.log(`Perfiles verificados preparados: ${filas.length}.`);
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
