# FutVote — Aplicación

Aplicación de fútbol con partidos, puntuaciones, MVP, rankings, estadísticas y actividad social. El frontend utiliza Angular y el backend Express y Supabase.

## Proyectos separados

- Esta carpeta contiene la aplicación y su backend.
- La web pública tiene su propio proyecto y [repositorio privado futvote-landing](https://github.com/Christian6248/futvote-landing). Se puede desarrollar y desplegar de forma independiente.
- Durante el desarrollo local se abren [la aplicación](http://127.0.0.1:4200) y [la landing](http://127.0.0.1:4300) en puertos separados.
- El registro y el inicio de sesión siguen perteneciendo a la aplicación. La landing enlaza a esas pantallas.

## Desarrollo local

Desde `frontend/`, instala las dependencias con `npm ci` e inicia la aplicación con `npm start -- --host 127.0.0.1 --port 4200`.

Desde `backend/`, instala las dependencias con `npm ci` y arranca el servidor con `node server.js`. Utiliza la configuración privada de entorno existente y revisa `backend/config/supabaseKeys.js` para los nombres de las variables. Las credenciales se mantienen fuera de Git.

La URL de la web pública se configura en `frontend/src/app/enlaces-publicos.ts`. Sustituye la dirección local por el dominio definitivo al preparar un despliegue. Los enlaces de la landing a la app se configuran en `public/app-config.json` dentro de su propio repositorio.

## Verificaciones

- Compila el frontend con `npm run build` desde `frontend/`.
- Ejecuta las pruebas del frontend con `npm test -- --watch=false --browsers=ChromeHeadless`. Se puede indicar un ejecutable de Chromium compatible mediante `CHROME_BIN`.
- Ejecuta las pruebas del backend con `npm test -- --runInBand` desde `backend/`.
- La infraestructura y las pruebas de Supabase local están descritas en `DATOS_Y_ANALITICA.md` y `tools/supabase-local/`.

## Continuar el trabajo

Lee `PROGRESO.md` para el estado y las decisiones del proyecto y `COMMITS.md` para la organización de los cambios acumulados. Las migraciones guardadas en el repositorio y las aplicadas a la base remota se documentan por separado. Preparar commits no aplica migraciones ni despliega servicios.
