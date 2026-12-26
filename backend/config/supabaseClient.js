require('dotenv').config({ quiet: true });
const { createClient } = require('@supabase/supabase-js');
const { esClavePublica } = require('./supabaseKeys');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
if (!esClavePublica(supabaseKey)) throw new Error('SUPABASE_KEY debe contener una clave pública de Supabase.');
//unica instancia del cliente para usarla en todo el proyecto
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

// Exportar el cliente de Supabase para usarlo en otros archivos
module.exports = supabase;
