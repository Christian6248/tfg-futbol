// Consulta países de competiciones existentes y guarda una copia local sin escribir en Supabase.
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const { nombrePais } = require('../utils/paisesEquipos');

const solicitudes = [
  ...[2, 3, 13, 848].flatMap(id => [2022, 2023, 2024].map(temporada => [id, temporada])),
  [1, 2022], [4, 2024], [5, 2022], [5, 2024], [9, 2024]
];
const carpeta = path.join(__dirname, '../.datos-api-football');
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  if (!process.env.API_FOOTBALL_KEY) throw new Error('Falta API_FOOTBALL_KEY.');
  fs.mkdirSync(carpeta, { recursive: true });
  const cabeceras = { 'x-apisports-key': process.env.API_FOOTBALL_KEY };
  const estado = await fetch('https://v3.football.api-sports.io/status', { headers: cabeceras }).then(r => r.json());
  const cuota = estado.response?.requests;
  if (!cuota || cuota.limit_day - cuota.current < solicitudes.length + 5) {
    throw new Error('La cuota disponible no permite consultar las competiciones con la reserva de cinco peticiones.');
  }
  const paises = new Map(), conflictos = new Set();
  let ultima = 0;
  for (const [id, temporada] of solicitudes) {
    const archivo = path.join(carpeta, `paises-${id}-${temporada}.json`);
    let equipos;
    if (fs.existsSync(archivo)) equipos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    else {
      await esperar(Math.max(0, 6500 - (Date.now() - ultima)));
      ultima = Date.now();
      const respuesta = await fetch(`https://v3.football.api-sports.io/teams?league=${id}&season=${temporada}`, { headers: cabeceras });
      const cuerpo = await respuesta.json();
      if (!respuesta.ok || Object.keys(cuerpo.errors || {}).length || !Array.isArray(cuerpo.response)) {
        console.log(`Sin datos para ${id}/${temporada}.`);
        continue;
      }
      equipos = cuerpo.response.map(r => ({ id: r.team?.id, pais: nombrePais(r.team?.country) }))
        .filter(e => Number.isSafeInteger(e.id) && e.pais);
      fs.writeFileSync(archivo, JSON.stringify(equipos));
    }
    for (const equipo of equipos) {
      if (paises.has(equipo.id) && paises.get(equipo.id) !== equipo.pais) conflictos.add(equipo.id);
      paises.set(equipo.id, equipo.pais);
    }
    console.log(`Consultada ${id}/${temporada}.`);
  }
  for (const id of conflictos) paises.delete(id);
  fs.writeFileSync(path.join(carpeta, 'paises-equipos.json'), JSON.stringify([...paises].sort((a, b) => a[0] - b[0])));
  console.log(`Países identificados para ${paises.size} equipos. Conflictos omitidos ${conflictos.size}.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
