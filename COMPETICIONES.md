# Competiciones y temporadas

## Calendario para retos de grupo

Los retos solo muestran partidos futuros con estado pendiente y competición asignada. Las sugerencias ordenan primero las competiciones seguidas por todos los miembros, después las del administrador y las de otros miembros. Si nadie sigue competiciones, se muestran los próximos partidos disponibles del catálogo. La búsqueda permite consultar todas las competiciones por club, país, nombre o fecha en España.

Cada grupo puede crear dos retos por semana natural, de lunes a las 00:00 al lunes siguiente en horario de Madrid. El cupo se aplica a la fecha de creación y se comprueba en la base de datos. Los retos antiguos sin fecha de creación se contabilizan según su inicio, limitado a la fecha de migración.

Si el catálogo solo contiene temporadas históricas, no habrá sugerencias ni partidos en la búsqueda. Para habilitarlos hay que sincronizar una temporada futura con el procedimiento de importación de esta guía y una cuenta del proveedor con acceso a esa temporada. El plan gratuito consultado no permite la temporada 2026. Conviene actualizar regularmente los horarios y estados de los partidos.

FutVote puede separar los partidos, rankings y estadísticas por competición y temporada. El catálogo inicial incluye LaLiga, Premier League, Serie A, Bundesliga, Ligue 1, Champions League, Europa League, Conference League, Libertadores, Mundial, Eurocopa, Liga de Naciones UEFA y Copa América.

## Cómo se organiza

- `competicion` identifica la competición con el ID de API-Football.
- `competicion_temporada` guarda el año de inicio, fechas, cobertura anunciada y fecha de sincronización.
- `partido` conserva su identificador y añade competición, temporada, ronda, estado original y penaltis. Una clave foránea impide asociar una temporada a la competición equivocada.
- Los partidos anteriores se contrastaron con la API antes de asignarlos. Sus votos y sus identificadores se conservaron.
- Los índices facilitan las consultas por competición, equipo, jugador y participación al crecer los datos.
- Partidos, búsqueda y rankings comparten la selección. Las fichas de equipos y jugadores ofrecen los historiales disponibles para cada entidad. Las rondas de copa pueden tener nombres y no siempre son números.

## Estado actual

La migración `supabase/migrations/20261223233127_competiciones_y_temporadas.sql` está aplicada en TFG Futbol. Se importaron 8.876 partidos de 32 combinaciones de competición y temporada entre 2022 y 2024. Los 380 partidos existentes se asignaron a LaLiga 2022/23 tras comprobar identificadores, equipos y fechas. Se añadieron 8.496 partidos sin borrar votos.

Se revisaron detalles de 64 partidos, dos por cada una de las 32 combinaciones de competición y temporada. Se incorporaron alineaciones y eventos para 62 y se conservaron los de dos partidos que ya los tenían. La muestra contiene 2.791 participaciones y 631 eventos. El resto puede carecer de detalles. La cobertura depende de cada competición y temporada.

El catálogo nuevo tiene RLS y lectura pública. La migración `20261224102937_proteger_accesos.sql` se aplicó al proyecto compartido tras revisar los permisos y probar las políticas en PostgreSQL local. Protege las tablas antiguas y retira el acceso directo a las vistas anteriores de rankings.

## Descarga histórica con el plan gratuito

Desde `backend/`, el siguiente comando consulta el plan y la cuota, guarda los resultados localmente y reanuda las descargas ya realizadas.

```powershell
npm run descargar:historico -- --temporadas 2022,2023,2024
npm run descargar:historico -- --temporadas 2022,2023,2024 --detalles
```

El plan gratuito consultado permitía 100 peticiones diarias y el acceso disponible a 2022, 2023 y 2024. La descarga reserva cinco peticiones y espera al menos 6,5 segundos entre consultas. Las condiciones del proveedor pueden cambiar. Para los detalles, el plan gratuito no permite consultar varios identificadores en una sola petición. Se descarga un partido por petición y se alternan las competiciones. Los torneos que no se celebraron ese año no generan una temporada.

Con `--detalles` se guardan por defecto hasta dos muestras por competición y temporada, contando las ya presentes en la caché. `--muestras` permite elegir entre 1 y 10. `--detalles-completos` habilita expresamente la descarga de más partidos. `--max-peticiones` limita las llamadas y `--reserva` permite ajustar la cuota que se conserva. La carga de prueba agotó las 100 peticiones del día.

Los datos se guardan en `backend/.datos-api-football/`, carpeta excluida de Git. Para preparar los lotes SQL locales se utiliza `node scripts/preparar-importacion-historica.cjs --base --detalles`. Se puede añadir `--ids` con una lista de partidos separados por comas para preparar solo esos detalles. El archivo `sql/manifiesto-detalles.json` de esa carpeta identifica los lotes vigentes. Preparar los lotes no modifica Supabase. Su aplicación remota requiere autorización para los datos y un acceso de servidor adecuado o el conector de Supabase. Los lotes comprueban las identidades y conservan los votos y detalles existentes.

## Importar una temporada

La sincronización se ejecuta desde `backend/`. Configura en el entorno privado del servidor:

- `API_FOOTBALL_KEY` con la clave de API-Football.
- `SUPABASE_URL` con la URL del proyecto.
- `SUPABASE_SERVICE_ROLE_KEY` con la clave privada de servidor, necesaria para escribir.
- `API_FOOTBALL_INTERVALO_MS` de forma opcional, con un mínimo de 1000 ms. El valor predeterminado es 6500 ms.

Guarda estas claves fuera de Git y del frontend. La simulación hace consultas a API-Football y consume cuota. No escribe en Supabase.

```powershell
npm run sincronizar:competicion -- --competicion 140 --temporada 2022
```

Después de revisar la simulación y activar la migración correspondiente en el entorno elegido, `--aplicar` guarda equipos, árbitros y partidos.

```powershell
npm run sincronizar:competicion -- --competicion 140 --temporada 2022 --aplicar
```

Para traer alineaciones y eventos, añade `--detalles`. Por defecto se mantienen hasta dos muestras de la temporada. `--muestras` cambia ese objetivo entre 1 y 10 y `--limite-detalles` limita cada ejecución entre 1 y 200. `--detalles-completos` permite continuar más allá del objetivo de muestras. En el plan gratuito se utiliza una petición por partido, dentro de la cuota disponible.

```powershell
npm run sincronizar:competicion -- --competicion 2 --temporada 2024 --aplicar --detalles --muestras 2
```

Se pueden repetir las ejecuciones para completar las muestras pendientes. `--reintentar-sin-datos` vuelve a intentar también los detalles que el proveedor no ofreció. Cada ejecución vuelve a consultar y actualizar los partidos de la temporada. La importación comprueba identificadores y detiene la escritura si encuentra un partido histórico con equipos o fecha incompatibles. Conserva las alineaciones y eventos existentes. La comprobación de eventos exige cobertura del proveedor y que los goles cuadren con el marcador.

API-Football puede ofrecer distinta cobertura por competición y temporada. Revisa la cuota de tu plan antes de descargar muchas temporadas. La importación es manual, por lotes y sin actualización automática en directo. Conviene definir después la frecuencia de actualización y una política para corregir eventos ya importados.

## Verificación

Desde `backend/`, ejecuta `npm test -- --runInBand`, `npm run test:competiciones-db` y `npm run test:importacion-historica-db`. Las pruebas de base de datos comprueban localmente la migración, la conservación de datos y el rechazo de identificadores incompatibles. Desde `frontend/`, ejecuta `npm run build` y `npm test -- --watch=false --browsers=ChromeHeadless`.

La documentación de [API-Football](https://www.api-football.com/documentation-v3) describe los recursos y su [cobertura](https://www.api-football.com/coverage/).
