const { createClient } = require('@supabase/supabase-js');
const { esClaveServicio } = require('./supabaseKeys');

let cliente;

// Solo lo utilizan los procesos de importación ejecutados en el servidor.
function obtenerClienteSincronizacion() {
  if (cliente) return cliente;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!esClaveServicio(clave)) throw new Error('Configura SUPABASE_SERVICE_ROLE_KEY solo en el servidor para sincronizar.');
  cliente = createClient(process.env.SUPABASE_URL, clave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  return cliente;
}

module.exports = { obtenerClienteSincronizacion };
