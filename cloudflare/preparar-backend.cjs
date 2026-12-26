const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Workers Builds instala las dependencias de la raíz. El backend tiene su propio lockfile.
if (!fs.existsSync(path.join(__dirname, '../backend/node_modules/express/package.json'))) {
  const resultado = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['ci', '--prefix', 'backend', '--omit=dev'], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (resultado.error || resultado.status !== 0) process.exit(resultado.status || 1);
}
