# Preparación de commits y separación de proyectos

El trabajo acumulado se organiza por bloques funcionales sobre una rama local `codex/preparacion-repos`. La rama `main` conserva su historial de partida. La landing tiene su propio historial Git.

## Aplicación

1. `chore(repo): ordenar documentación y excluir artefactos locales`
   - Reglas para dependencias, cachés, entornos, cobertura y archivos del agente.
   - Documentación del proyecto y seguimiento.
   - Retirada de informes de cobertura del índice de Git conservando los archivos locales.
2. `feat(backend): integrar seguridad, actividad social y analítica`
   - Clientes de Supabase por finalidad, sesiones y validaciones.
   - Votos, actividad social, estadísticas, migraciones y pruebas.
   - Herramientas de verificación con Supabase local.
3. `feat(app): integrar datos reales y renovar la experiencia de FutVote`
   - Interfaz, temas, navegación, puntuación, MVP, feed, perfiles y estadísticas.
   - Servicios, modo de invitado, demo y pruebas del frontend.
   - Separación de la web pública y pantalla de instalación en el origen de la aplicación.
4. `docs(repo): registrar la separación y las verificaciones`
   - Resultado de las pruebas, estado de los repositorios y tareas de despliegue pendientes.
5. `fix(pwa): abrir la aplicación instalada desde el acceso público`
   - Arranque de la PWA por `/explorar`, conservando las sesiones y permitiendo el acceso de invitado.

Los cambios pertenecen al desarrollo actual. La división agrupa su estado presente y no pretende reconstruir fechas o pasos intermedios que no se guardaron antes en Git.

## Revisión de seguridad y sesiones

La rama `codex/seguridad-y-sesiones` reúne los cambios pendientes de competiciones, comunidad, perfiles y seguridad sobre los cinco commits anteriores. Se agrupan porque comparten servicios, componentes y migraciones. Se propone revisarlos mediante una solicitud de cambios antes de integrarlos en `main`.

Las migraciones locales se alinearon con los identificadores registrados en Supabase. La rama incluye sesiones mediante cookies seguras, límites de peticiones, pruebas y documentación de despliegue. La integración autenticada en un entorno de pruebas y el alojamiento de producción siguen pendientes.

## Landing

Primer commit guardado `36172b5`, `feat(landing): crear proyecto independiente de FutVote`.

Incluye la web actual, la órbita de veinte escudos, la demo del teléfono, el recorrido al deslizar, tipografías locales, activos, configuración pública de enlaces, documentación y pruebas.

El segundo commit `17c1986` registra las verificaciones y normaliza los finales de archivo. Ambos están subidos a la rama `main` de la landing.

El [repositorio remoto de la landing](https://github.com/Christian6248/futvote-landing) es privado. La publicación de los commits de la aplicación y el despliegue de ambos proyectos son pasos posteriores a esta preparación.

## Respaldo

Antes de separar los archivos se guardó una copia de los cambios sin seguimiento y un parche de los cambios rastreados en `scratch/repo-preparacion/`. Esa carpeta es local y no se incluye en los commits.
