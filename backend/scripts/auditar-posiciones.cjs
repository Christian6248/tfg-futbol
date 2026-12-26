// Contrasta identificadores de jugadores con los perfiles de API-Football. No modifica la base.
require('dotenv').config({ quiet: true });
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { values } = parseArgs({ options: { ids: { type: 'string' } } });
const ids = [...new Set((values.ids || '').split(',').map(Number))];
const posiciones = { Goalkeeper: 'G', Defender: 'D', Midfielder: 'M', Attacker: 'F', Forward: 'F' };
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  if (!process.env.API_FOOTBALL_KEY || !ids.length || ids.length > 75 || ids.some(id => !Number.isSafeInteger(id) || id < 1)) {
    throw new Error('Configura API_FOOTBALL_KEY e indica de 1 a 75 identificadores válidos con --ids.');
  }
  const headers = { 'x-apisports-key': process.env.API_FOOTBALL_KEY };
  const base = 'https://v3.football.api-sports.io';
  const estado = await fetch(base + '/status', { headers }).then(r => r.json());
  const cuota = estado.response?.requests;
  if (!cuota || cuota.limit_day - cuota.current < ids.length + 5) throw new Error('Cuota insuficiente con la reserva de cinco solicitudes.');
  const carpeta = path.join(__dirname, '../.datos-api-football');
  fs.mkdirSync(carpeta, { recursive: true });
  const resultados = [];
  let ultima = 0;
  for (const id of ids) {
    const archivo = path.join(carpeta, `posicion-${id}.json`);
    let perfil;
    if (fs.existsSync(archivo)) perfil = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    else {
      await esperar(Math.max(0, 6500 - (Date.now() - ultima)));
      ultima = Date.now();
      const r = await fetch(base + '/players/profiles?player=' + id, { headers });
      const cuerpo = await r.json();
      if (!r.ok || Object.keys(cuerpo.errors || {}).length) throw new Error('La API no pudo completar la consulta.');
      perfil = cuerpo.response?.find(p => p.player?.id === id)?.player;
      if (perfil) fs.writeFileSync(archivo, JSON.stringify(perfil));
    }
    if (posiciones[perfil?.position]) resultados.push({ id, posicion: posiciones[perfil.position] });
    console.log(`Perfil ${id} comprobado.`);
  }
  fs.writeFileSync(path.join(carpeta, 'posiciones-verificadas.json'), JSON.stringify(resultados));
  console.log(`Posiciones verificadas ${resultados.length} de ${ids.length}.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
