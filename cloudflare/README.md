# Despliegue de FutVote en Cloudflare Workers

En Workers & Pages, abre `tfg-futbol` y configura Workers Builds en Settings > Build.

- Root directory `/`
- Build command `npm ci --prefix frontend && npm run build --prefix frontend`
- Deploy command `npx wrangler deploy`
- Production branch `main`, si esa es la rama que quieres publicar.

La configuración `wrangler.jsonc` sirve la compilación de Angular y permite abrir rutas de la aplicación directamente. `.node-version` fija la versión de Node compatible con el frontend.

Para usar datos y sesiones reales, despliega también `backend/` en un servidor HTTPS compatible con Node.js. Configura `API_ORIGIN` como variable del Worker con el origen del servidor, por ejemplo `https://api.ejemplo.com`, sin `/api/` al final. El servidor debe tener `NODE_ENV=production`, `FRONTEND_ORIGINS` con el origen HTTPS exacto del Worker y las variables privadas de Supabase que utiliza el backend. Guarda los secretos en el alojamiento del servidor. Las peticiones a `/api/` se reenviarán al backend conservando las cookies de sesión.

Sin `API_ORIGIN`, la interfaz se sirve y las peticiones a la API responden con 503. Publicar el Worker no despliega Express ni aplica migraciones de Supabase.

Para probar el reenvío localmente, ejecuta `node --test cloudflare/worker.test.mjs` desde la raíz.
