require('dotenv').config();
const { createClient } = require('@Supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;
//unica instancia del cliente para usarla en todo el proyecto
const supabase = createClient(supabaseUrl, supabaseKey);

// Exportar el cliente de Supabase para usarlo en otros archivos
module.exports = supabase;
