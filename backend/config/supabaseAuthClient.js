const { createClient } = require('@supabase/supabase-js');
const { esClavePublica } = require('./supabaseKeys');

// Cada operación de Auth usa su propio cliente para evitar compartir sesiones entre peticiones.
function crearClienteAuth(token) {
  if (!esClavePublica(process.env.SUPABASE_KEY)) throw new Error('SUPABASE_KEY debe contener una clave pública de Supabase.');
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    ...(token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : {})
  });
}

module.exports = { crearClienteAuth };
