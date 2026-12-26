import { httpServerHandler } from 'cloudflare:node';
import { crearEnrutador } from './enrutamiento.mjs';

const servidor = httpServerHandler({ port: 3000 });
let inicio;

async function obtenerApi(env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_KEY) return null;
  if (!inicio) {
    inicio = import('../backend/server.js').then(({ default: app }) => {
      app.listen(3000);
      return servidor;
    }).catch(error => {
      inicio = undefined;
      console.error('No se pudo iniciar la API.', error.message);
      return null;
    });
  }
  return inicio;
}

export default crearEnrutador(obtenerApi);
