# FutVote en Cloudflare Workers

El Worker sirve Angular y ejecuta la API Express mediante `httpServerHandler`. Los datos y las sesiones se gestionan en Supabase. Si se configura `API_ORIGIN`, se utiliza el servidor HTTPS externo existente en su lugar.

## Configuración

En Workers & Pages, abre `tfg-futbol` y configura Workers Builds en Settings > Build.

- Root directory `/`
- Build command `npm ci --prefix frontend && npm run build --prefix frontend`
- Deploy command `npx wrangler deploy`
- Production branch `main`

El comando de compilación de Wrangler instala las dependencias del backend cuando faltan. `.node-version` fija la versión de Node compatible con Angular.

En Settings > Variables and Secrets del Worker configura estos valores de ejecución.

- `SUPABASE_URL` con la URL del proyecto Supabase.
- `SUPABASE_KEY` con la clave **publishable** o **anon** del proyecto. Puede guardarse como secreto. Nunca uses una clave `service_role` o `sb_secret_`.
- `FRONTEND_ORIGINS` con el origen HTTPS exacto del Worker o dominio propio, sin barra final. Para varios orígenes, sepáralos por comas.

Si existe `API_ORIGIN`, el Worker seguirá enviando las peticiones al servidor externo. Elimínala si quieres utilizar Express dentro del Worker. Los secretos de sincronización de datos no son necesarios para servir la aplicación y deben quedarse fuera del Worker.

Después de guardar, vuelve a desplegar y comprueba `/api/salud`. Una respuesta 200 confirma que la API puede consultar Supabase. Verifica también el inicio de sesión y un ranking desde el móvil.

## Datos y caché

Las migraciones de rankings y resúmenes guardan sumas y recuentos en PostgreSQL. Los disparadores mantienen los resúmenes al insertar, modificar o borrar votos. Los rankings consultan estos resúmenes y respetan la competición y temporada seleccionadas.

Los rankings públicos se almacenan hasta 30 segundos en la caché de Cloudflare por ubicación y hasta 60 segundos en memoria por instancia de Express. Una votación invalida el caché de la instancia que la atendió. Otras instancias y ubicaciones pueden mostrar valores anteriores hasta que caduquen sus entradas. Los perfiles y sesiones no se almacenan en la caché pública.

El límite de acceso de Cloudflare se aplica por dirección IP y ubicación de forma aproximada. El identificador de su espacio de nombres debe ser único dentro de la cuenta. Si ya está ocupado, cambia `namespace_id` en `wrangler.jsonc`.

## Comprobaciones locales

```sh
node --test cloudflare/worker.test.mjs cloudflare/enrutamiento.test.mjs
node backend/tests/rankings-db.integration.cjs
```

Con el frontend compilado, `npx wrangler dev` permite probar el Worker. Configura las variables locales en `.dev.vars`, que no debe subirse al repositorio.
