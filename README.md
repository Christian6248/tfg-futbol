# FutVote — Aplicación

Aplicación de fútbol con partidos, puntuaciones, MVP, rankings, estadísticas y actividad social. El frontend utiliza Angular y el backend Express y Supabase.

## Proyectos separados

- Esta carpeta contiene la aplicación y su backend.
- La web pública tiene su propio proyecto y [repositorio privado futvote-landing](https://github.com/Christian6248/futvote-landing). Se puede desarrollar y desplegar de forma independiente.
- Durante el desarrollo local se abren [la aplicación](http://127.0.0.1:4200) y [la landing](http://127.0.0.1:4300) en puertos separados.
- El registro y el inicio de sesión siguen perteneciendo a la aplicación. La landing enlaza a esas pantallas.
- La landing incorpora la vista móvil de la app desde `/vista-previa/app/feed`. Esta ruta utiliza los componentes reales con datos de ejemplo en memoria y bloquea las peticiones al servidor.

Al desplegar ambos proyectos, configura la URL de la app en la landing. El alojamiento de la app debe servir su `index.html` para las rutas de vista previa y permitir que el dominio de la landing la inserte en un marco mediante la directiva CSP `frame-ancestors`.

## Desarrollo local

Desde `frontend/`, instala las dependencias con `npm ci` e inicia la aplicación con `npm start -- --host 127.0.0.1 --port 4200`.

La interfaz utiliza Angular 22 y TypeScript 6. Se recomienda Node 24.24.0, indicado en `frontend/.nvmrc`. También se instala una copia local de Node como herramienta de desarrollo para que los comandos de npm funcionen sin cambiar la instalación del sistema. Si el Node global es anterior al mínimo de Angular, npm puede mostrar avisos al instalar. Puedes usar la versión indicada en `.nvmrc` para evitarlos.

Desde `backend/`, instala las dependencias con `npm ci` y arranca el servidor con `node server.js`. Utiliza la configuración privada de entorno existente y revisa `backend/config/supabaseKeys.js` para los nombres de las variables. Las credenciales se mantienen fuera de Git.

La URL de la web pública en desarrollo se configura en `frontend/src/app/enlaces-publicos.ts`. En producción se lee de la etiqueta `futvote-landing-url` de `frontend/src/index.html`. Sustituye su valor por el dominio definitivo antes de compilar. Los enlaces de la landing a la app se configuran en `public/app-config.json` dentro de su propio repositorio.

## Preparación del despliegue

1. Compila el frontend con `npm ci` y `npm run build` desde `frontend/`. Sirve la carpeta de salida y redirige las rutas de la aplicación a `index.html`.
2. Ejecuta `npm ci` y `node server.js` desde `backend/`. Configura `NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_KEY` con la clave pública y `FRONTEND_ORIGINS` con el origen HTTPS exacto de la aplicación. Mantén las claves privadas fuera del repositorio y del navegador.
3. Configura HTTPS y dirige `/api/` del dominio de la aplicación al servidor Express. El navegador recibe las sesiones mediante cookies seguras del mismo origen.
4. Comprueba el registro, el inicio y cierre de sesión, la renovación de sesión y los votos en un entorno de pruebas de Supabase antes de abrir el servicio al público. El despliegue y esta comprobación todavía requieren un alojamiento elegido.

## Verificaciones

La preparación del catálogo, el procedimiento de importación y sus límites se explican en [Competiciones y temporadas](COMPETICIONES.md).

- Compila el frontend con `npm run build` desde `frontend/`.
- Ejecuta las pruebas del frontend con `npm test -- --watch=false --browsers=ChromeHeadless`. Se puede indicar un ejecutable de Chromium compatible mediante `CHROME_BIN`.
- Ejecuta las pruebas del backend con `npm test -- --runInBand` desde `backend/`.
- Ejecuta `npm run test:sesiones-http` desde `backend/` para comprobar las cookies y la renovación por HTTP con Auth simulado. No utiliza cuentas reales.
- Con Docker Desktop iniciado, ejecuta `./tools/supabase-local/probar.ps1 -Temporal` desde la raíz para comprobar Auth, permisos y votaciones en una instancia local independiente que se elimina al terminar.
- La infraestructura y las pruebas de Supabase local están descritas en `DATOS_Y_ANALITICA.md` y `tools/supabase-local/`.

## Continuar el trabajo

Lee `PROGRESO.md` para el estado y las decisiones del proyecto y `COMMITS.md` para la organización de los cambios acumulados. Las migraciones guardadas en el repositorio y las aplicadas a la base remota se documentan por separado. Preparar commits no aplica migraciones ni despliega servicios.
