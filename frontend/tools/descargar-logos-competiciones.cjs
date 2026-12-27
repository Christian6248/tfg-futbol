// Descarga los escudos públicos del catálogo para que estén disponibles también sin conexión.
const fs = require('node:fs/promises');
const path = require('node:path');
const catalogo = require('../../backend/config/catalogoCompeticiones.json');
const carpeta = path.resolve(__dirname, '../public/competiciones');

async function main() {
  await fs.mkdir(carpeta, { recursive: true });
  for (const { id_competicion: id } of catalogo) {
    const respuesta = await fetch('https://media.api-sports.io/football/leagues/' + id + '.png',
      { signal: AbortSignal.timeout(15000) });
    const datos = Buffer.from(await respuesta.arrayBuffer());
    if (!respuesta.ok || datos.length < 8 || datos.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') {
      throw new Error('No se pudo obtener el escudo ' + id);
    }
    await fs.writeFile(path.join(carpeta, id + '.png'), datos);
    console.log('Escudo ' + id + ' guardado.');
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
