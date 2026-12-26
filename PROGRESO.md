# FutVote — Seguimiento del desarrollo

## Instrucciones para cualquier IA o colaborador

1. Lee este archivo y revisa `git status` antes de editar.
2. Inspecciona el código relevante y conserva los cambios existentes.
3. Continúa la primera tarea pendiente del objetivo activo que sea viable.
4. Implementa y ejecuta las verificaciones disponibles.
5. Actualiza las casillas, el registro y los bloqueos en este archivo al terminar. Distingue las pruebas ejecutadas de las pendientes.
6. Si el usuario cambia el objetivo, añade una sección nueva y conserva el historial. No amplíes el alcance sin una razón vinculada al objetivo.

## Objetivo activo — Vista móvil de la landing

### Corrección de los controles de navegación

- [x] Establecer la conexión entre la landing y el móvil sin depender de la dirección de referencia del navegador.
- [x] Confirmar cada navegación y descartar respuestas antiguas cuando se pulsan varias flechas.
- [x] Verificar las pruebas de navegación de la aplicación y la landing en Chrome.
- [ ] Comprobar visualmente las flechas en el navegador integrado cuando vuelva a estar disponible su conexión de red.

- [x] Reutilizar los componentes, estilos y navegación reales de la aplicación en el teléfono de la landing.
- [x] Aislar el almacenamiento y bloquear peticiones al servidor en la vista previa.
- [x] Sincronizar las secciones y el tema con los controles de la landing.
- [x] Verificar las pantallas de feed, partidos, puntuación y rankings con pruebas de integración.
- [x] Compilar ambos proyectos y superar 60 pruebas de la aplicación y 20 de la landing en Chrome Headless.
- [x] Comprobar la respuesta HTTP local de ambos proyectos y de la ruta de vista previa.
- [ ] Revisar visualmente el conjunto en escritorio y móvil. El complemento del navegador sigue bloqueando la inspección por su política de red.

La vista previa se abre en `/vista-previa/app/feed`. Los datos son ilustrativos y se descartan al recargar. La landing requiere que la aplicación esté disponible en la URL configurada. El despliegue debe permitir la inserción desde el dominio de la landing y resolver las rutas de Angular.

## Histórico — Repositorios separados y preparación de commits

La aplicación y su backend permanecen en `C:\Users\Christian\tfg-futbol`. La landing tiene su propio proyecto y Git en `C:\Users\Christian\futvote-landing`, con documentación y seguimiento propios.

- [x] Respaldar los cambios rastreados y los archivos nuevos antes de la extracción.
- [x] Crear la rama local `codex/preparacion-repos` para organizar los cambios de la aplicación.
- [x] Extraer la landing con sus recursos, estilos, demo y recorrido al deslizar.
- [x] Configurar la URL de la aplicación en `public/app-config.json` de la landing.
- [x] Configurar los enlaces a la web pública en `frontend/src/app/enlaces-publicos.ts` de la app.
- [x] Llevar la instalación de la versión web al origen de la aplicación mediante `/instalar`.
- [x] Configurar el inicio de la PWA en `/explorar` para que una instalación nueva pueda abrir los partidos como invitado.
- [x] Preparar la documentación y los bloques de cambios en `README.md` y `COMMITS.md`.
- [x] Superar 30 pruebas del backend y 55 pruebas del frontend de la aplicación.
- [x] Compilar la landing independiente, superar 20 pruebas en Chrome Headless y crear el primer commit.
- [x] Crear y cargar el [repositorio privado de la landing](https://github.com/Christian6248/futvote-landing).
- [x] Crear los commits locales de aplicación, backend y organización del repositorio en `codex/preparacion-repos`.
- [ ] Elegir los dominios definitivos y sustituir las URLs locales antes del despliegue.

La app utiliza el puerto 4200 y la landing el 4300 durante el desarrollo. Los originales de la landing se conservan en `scratch/repo-preparacion/landing-original` y sus fuentes en `scratch/repo-preparacion/fonts-original`. Esa carpeta es local y no se versiona. La preparación de repositorios no aplica migraciones a Supabase ni despliega la aplicación.

### Resultado de esta preparación

- `83a8723` organiza documentación y exclusiones y retira la cobertura del índice sin borrar los informes locales.
- `c3a7fc9` incorpora el trabajo acumulado del backend, sus migraciones y herramientas locales.
- `c248e50` incorpora la interfaz, servicios y pruebas de la aplicación y la separación de la web pública.
- La rama de preparación de la aplicación permanece local. `main` conserva el commit de partida `26a03e5`.
- La landing tiene dos commits subidos a su propio remoto privado, `36172b5` y `17c1986`.
- Se comprobaron las compilaciones de producción de ambos proyectos, 30 pruebas del backend, 55 de la aplicación y 20 de la landing.
- La revisión de archivos candidatos no detectó los patrones comprobados de claves privadas, tokens de GitHub, claves secretas de Supabase ni JWT literales. Esta revisión no equivale a una auditoría completa de seguridad.
- Las URL de producción y la comprobación visual en el complemento siguen pendientes. El error de política de red del complemento se conserva documentado en el historial.

## Histórico — Landing pública integrada

Crear una landing moderna para FutVote con formas abstractas difuminadas, una presentación interactiva de la aplicación en un iPhone y respuesta visual clara. Las capturas definitivas se incorporarán más adelante.

### Alcance

Frontend Angular en `frontend/`. La landing ocupa `/` y mantiene acceso a registro, login y las rutas internas existentes. La demo utiliza datos locales ilustrativos.

### Tareas

- [x] Revisar rutas, estructura y estilos existentes.
- [x] Crear la landing y conectarla a la ruta inicial.
- [x] Diseñar el teléfono y las pantallas de campo, ranking y perfil.
- [x] Añadir navegación de pantallas, selección de jugador y notas de ejemplo con feedback accesible.
- [x] Incorporar diseño adaptable, navegación móvil y preferencias de movimiento reducido.
- [x] Añadir enlaces a registro, login y secciones informativas.
- [x] Compilar en producción y comprobar el estado de la demo con Node.
- [ ] Verificar visualmente en navegador de escritorio y móvil. La conexión del complemento del navegador falló por su política de red.
- [ ] Ejecutar las pruebas Jasmine de la landing en un entorno con ChromeHeadless funcional.
- [ ] Incorporar capturas definitivas cuando estén disponibles.

### Archivos principales

- `frontend/src/app/components/landing/landing.ts` contiene el estado de la demo y las rutas de capturas.
- `landing.html` contiene la estructura y las interacciones.
- `landing.css` contiene el diseño general y los puntos de adaptación.
- `landing-phone.css` contiene los estilos del teléfono.
- `landing.spec.ts` contiene pruebas Jasmine del estado.
- `frontend/src/app/app.routes.ts` define la ruta inicial.
- `frontend/src/app/app.ts` controla la navegación inferior.

### Sustituir las pantallas por capturas

1. Guarda las imágenes WebP en `frontend/public/landing-capturas/`. El archivo `.gitignore` permite versionarlas.
2. En `landing.ts`, cambia `capturas` a una lista de rutas públicas, por ejemplo `['landing-capturas/campo.webp', 'landing-capturas/ranking.webp', 'landing-capturas/perfil.webp']`.
3. Usa capturas de la pantalla de la app sin marco de teléfono. La imagen se recorta desde arriba para encajar. Comprueba el encuadre en móvil.
4. Cada ruta sustituye la demo interactiva de esa pantalla por una imagen. Deja `null` en la posición que deba seguir siendo interactiva. Si se reemplaza el campo, revisa también el mensaje y el botón de demo.
5. Recompila y verifica las tres pantallas.

### Decisiones

- Paleta azul basada en el azul principal de la aplicación (`#2b6cb0`), fondos claros con formas desenfocadas y teléfono construido con HTML y CSS.
- Verde césped como acento en detalles y logo original de `frontend/public/logo.png` en cabecera, teléfono y pie. El recorte visual conserva el archivo original.
- La demo usa datos ficticios y conserva las notas durante la visita. No envía votos al servidor.
- La navegación inferior permanece en las pantallas internas.
- La landing funciona sin depender del backend.

### Verificación y registro

- 16/12/2026 — Se incorporaron acentos verdes y el logo original de FutVote.

- 16/12/2026 — Se cambió la paleta violeta de la landing y del teléfono a tonos azules de FutVote. Se mantiene el verde del campo.

- 16/12/2026 — Compilación de producción correcta con `npm.cmd run build` desde `frontend/`.
- 16/12/2026 — Comprobación del estado con Node correcta para navegación, notas y menú.
- 16/12/2026 — Jasmine compila, pero ChromeHeadless no pudo iniciarse en este entorno. La inspección visual mediante el complemento del navegador quedó bloqueada por su política de red.
- 16/12/2026 — Servidor de desarrollo iniciado en `http://127.0.0.1:4200/`. Para iniciarlo de nuevo, ejecuta `npm.cmd start` desde `frontend/`.

## Próximo paso

Revisar la landing a 1440 px y 390 px de ancho. Comprobar el teléfono, las notas, los controles de pantalla, el menú móvil, los enlaces y el foco de teclado. Registrar los resultados aquí antes de cerrar la revisión.

- 16/12/2026 — Se reinició Angular fuera del entorno aislado, limitado a 127.0.0.1:4200. La respuesta HTTP se verificó con estado 200. Se solicitó reabrir la vista previa en Codex; la pestaña anterior mostraba un error de conexión.

## Histórico — Rediseño del registro

- [x] Rediseñar `/registro` con dos pasos, diseño adaptable y colores de FutVote.
- [x] Añadir validación, visibilidad de contraseña e indicador orientativo.
- [x] Incorporar búsqueda y selección opcional de club desde el catálogo completo.
- [x] Manejar envío, errores y confirmación de correo sin sesión activa.
- [x] Añadir pruebas Jasmine del flujo y comprobar compilación TypeScript.
- [ ] Verificar visualmente el registro en escritorio y móvil con el backend disponible.

### Decisiones y verificación

- El club es opcional y se puede elegir después desde el perfil.
- El catálogo usa `GET /api/equipos` para incluir equipos sin votos.
- 16/12/2026 — Compilación de producción y comprobación TypeScript de pruebas correctas. Las pruebas Jasmine quedan pendientes de ejecución en navegador.
- Se eliminó el degradado del registro. La cabecera móvil usa un fondo claro y el panel lateral de escritorio usa azul uniforme.
- Se ajustó el panel del registro con una transición azul–verde. En móvil se usan tonos pastel con texto oscuro.
- Se aumentó la saturación del degradado azul–verde del registro, especialmente en móvil.

## Histórico — Identidad azul–verde

- [x] Definir degradados compartidos en los estilos globales.
- [x] Aplicarlos al registro y al inicio de sesión.
- [x] Destacar cabecera y progreso del perfil.
- [x] Destacar MVP de la jornada en rankings.
- [x] Aplicar al marcador de partidos y a la cabecera de votación.
- [x] Reforzar acentos en la landing y selección de jugadores.
- [ ] Revisar visualmente contraste y adaptación en móvil.

Se conservan los colores de las notas y las coronas para mantener su significado.
- 16/12/2026 — Compilación de producción correcta tras aplicar la paleta compartida. La revisión visual sigue pendiente.

## Separación de landing y aplicación

- [x] Mantener la presentación pública en `/`, con registro en `/registro` e inicio de sesión en `/login`.
- [x] Agrupar las pantallas de la aplicación bajo `/app`, con navegación propia y protección de acceso.
- [x] Añadir `/demo` y enlaces públicos para entrar como «Aficionado de prueba» sin credenciales.
- [x] Incluir datos ficticios locales para partidos, votaciones, rankings, búsqueda, fichas y perfil. Las valoraciones de prueba se conservan en el navegador.
- [x] Añadir acceso a la instalación como PWA y ayuda según el navegador.
- [x] Compilar producción y comprobar TypeScript de pruebas. Verificar por prueba de ejecución la lectura de partidos y el guardado y recuperación de votos locales.
- [x] Comprobar respuesta HTTP 200 de `/`, `/demo` y `/app` en el servidor de desarrollo.
- [ ] Revisar visualmente el recorrido completo en escritorio y móvil.
- [ ] Resolver la conexión del backend con la base de datos y verificar registro e inicio de sesión reales.
- [ ] Verificar instalación de la PWA en un despliegue HTTPS y dispositivos compatibles.

La landing y la aplicación comparten el proyecto Angular y se separan por rutas. La demo utiliza datos ficticios y no publica votos. Entrar en la demo cierra la sesión local previa. Las medias comunitarias de ejemplo son estáticas. La instalación ofrece una PWA cuando el navegador la admite. No se ha generado un instalador nativo.

Para continuar, leer este archivo y revisar los puntos pendientes. Registrar aquí los cambios y las verificaciones de cada sesión.

## Revisión visual de la aplicación

- [x] Crear navegación lateral para escritorio y navegación inferior para móvil, con sección activa y acceso al sitio web.
- [x] Añadir cabecera contextual, acceso al perfil e indicador de modo prueba.
- [x] Unificar títulos, superficies, bordes y espaciado de partidos, búsqueda, rankings, perfil y fichas.
- [x] Reorganizar el perfil con cabecera, rango, club favorito y actividad. Mostrar el resultado del cambio de club.
- [x] Pulir la pantalla de votación, el campo y el botón de guardado adaptable.
- [x] Mejorar el uso por teclado de los selectores y la selección de notas en el campo. Respetar la preferencia de movimiento reducido.
- [x] Compilar producción y comprobar TypeScript de pruebas el 16/12/2026.
- [ ] Revisar visualmente todas las pantallas en escritorio y móvil. El complemento del navegador bloqueó la inspección por su política de red.

Se mantuvieron la landing pública y los datos de demostración existentes. La navegación cambia según el ancho de pantalla a partir de 900 px.

## Barra móvil flotante

- [x] Redondear y separar la barra inferior de los bordes, con fondo translúcido y sombra.
- [x] Añadir sombras suaves a tarjetas y secciones en pantallas pequeñas.
- [x] Ajustar el espacio inferior y el botón de guardar para respetar la barra y las áreas seguras de iOS.
- [ ] Confirmar el aspecto en un dispositivo móvil real.

## Feed social y MVP

- [x] Añadir la sección Feed y búsqueda de personas para seguir o dejar de seguir.
- [x] Mostrar una tarjeta por persona y partido con nota, MVP y notas de jugadores desplegables.
- [x] Permitir un único MVP entre los dos equipos, con distintivo dorado y opción para cambiarlo o quitarlo.
- [x] Validar el MVP en la API y mostrar el recuento comunitario, incluido el empate.
- [x] Incorporar datos y seguimiento locales en la demo.
- [x] Ejecutar pruebas del backend y comprobar el flujo social de demo.
- [ ] Aplicar `backend/migrations/20261216_feed_social_mvp.sql` en Supabase y verificar el flujo con cuentas reales.
- [ ] Revisar visualmente el feed y la selección MVP en móvil y escritorio.

La migración añade seguimiento, el MVP y funciones de consulta con acceso autenticado. Si hay votos duplicados históricos, revisar los duplicados antes de crear los índices únicos. La actividad antigua sin fecha se muestra al final. No se ha ejecutado la migración en la base remota.

## Vista de ejemplos del feed

- [x] Mostrar tres tarjetas ficticias al abrir el feed en desarrollo.
- [x] Permitir desplegar notas y probar el seguimiento local de perfiles ficticios.
- [x] Separar la vista de ejemplos de la actividad real y evitar escrituras en la API con perfiles ficticios.
- [x] Mantener el feed real como vista predeterminada en producción para cuentas reales.

## Detalle de valoraciones sociales

- [x] Aplicar al recuadro del partido el color de la nota con un degradado suave.
- [x] Rediseñar la moneda MVP con borde dorado claro y letras en tonos oro.
- [x] Abrir una pantalla de puntuación del autor con campo por equipo, notas y círculos vacíos.
- [x] Añadir «Puntuar partido» y conservar las puntuaciones de ejemplo únicamente en el navegador.
- [x] Añadir la API de detalle con comprobación de seguimiento y verificar la compilación y el flujo local.
- [ ] Aplicar `backend/migrations/20261216_detalle_valoracion_social.sql` después de la migración social inicial y verificar con cuentas reales.

## Escala de colores por décimas

- [x] Definir 101 colores entre 0 y 10 mediante interpolación HSL.
- [x] Aplicar la escala compartida a feed, campo, votaciones, partidos, rankings y fichas.
- [x] Añadir contraste de texto y distinguir el cero de la ausencia de puntuación.
- [x] Incorporar un explorador de décimas en el feed y el detalle.
- [x] Comprobar los 101 colores distintos y el contraste de texto mediante una prueba local.

## Ajustes visuales de notas y eventos

- [x] Mostrar las cifras de las notas siempre en blanco con sombra.
- [x] Intensificar la escala y el degradado de las tarjetas de partido.
- [x] Ampliar los círculos y separar el distintivo MVP de los eventos.
- [x] Mostrar goles, asistencias y tarjetas en el campo social y añadir eventos a la demo.
- [x] Preparar la migración de eventos del detalle social.
- [ ] Aplicar 20261216_detalle_eventos_social.sql en Supabase y verificar con datos reales.
- [ ] Confirmar visualmente el resultado en el navegador cuando esté disponible.

### Eventos alrededor de la nota

- [x] Distribuir goles, asistencias y tarjetas en las cuatro esquinas del círculo.
- [x] Mantener fijas las posiciones de notas y nombres en el campo social y de votación.
- [x] Reservar espacio para MVP y nota comunitaria.
- [x] Incluir un jugador de ejemplo con gol, asistencia y tarjeta.

### Coherencia del color en el feed

- [x] Mostrar la nota del partido en un círculo.
- [x] Iniciar el degradado con el RGB exacto de la nota y aclararlo hacia blanco.
- [x] Aplicar el mismo degradado al detalle social y mantener legibles los textos.

- [x] Reforzar el círculo del feed con dimensiones iguales y clase propia.
- [x] Generar el degradado desde el RGB exacto de la nota y aclararlo hacia blanco.
- [x] Añadir una prueba de coincidencia del color inicial.

### Tarjetas sin fondos en las etiquetas

- [x] Integrar jornada, marcador y enlace directamente en el degradado.
- [x] Adaptar el texto al fondo y animar la flecha con foco o cursor.
- [x] Retirar el explorador de colores del feed y del detalle social.

### Tema oscuro de la aplicación

- [x] Añadir un selector claro/oscuro en la cabecera de la aplicación.
- [x] Recordar la elección localmente y mantener la landing independiente.
- [x] Adaptar superficies, navegación, formularios, tarjetas y gráficos.
- [x] Conservar los colores de las notas, el MVP y el césped.
- [x] Generar estilos oscuros al iniciar y compilar mediante npm run theme:generate.
- [x] Compilar la aplicación y comprobar los tipos de las pruebas.
- [ ] Revisar visualmente todas las pantallas en móvil y escritorio.


### Actividad parcial y tarjetas compactas

- [x] Compactar el feed y abrir el detalle desde la tarjeta.
- [x] Resumir votos de jugadores con el mejor valorado y el total.
- [x] Mostrar votos exclusivos del árbitro y permitir notas globales opcionales.
- [x] Añadir ejemplos de un jugador, varios jugadores y árbitro.
- [x] Preparar la migración de actividad parcial y probar la API.
- [ ] Aplicar backend/migrations/20261216_actividad_parcial.sql en Supabase y verificar con cuentas reales.

- [x] Reducir la cabecera del autor a una línea discreta y dar protagonismo al bloque de color del partido.

- [x] Quitar «Ver →» del feed y colocar la nota junto a su etiqueta.
- [x] Reservar espacio para los escudos y preparar la consulta de logo_url.
- [ ] Aplicar backend/migrations/20261216_escudos_feed.sql después de la migración de actividad parcial.

- [x] Ampliar los escudos del feed y situarlos siempre encima del nombre con tipografía más pequeña.

- [x] Unificar en blanco el texto de las fichas de partido y añadir sombra para legibilidad.

- [x] Reducir la tipografía de equipos, jornada y etiquetas del feed.

- [x] Quitar la negrita de la ficha del feed y rediseñar la medalla MVP.

- [x] Cambiar a negro el borde del círculo de puntuación del feed.


- [x] Integrar las fichas del feed en el tema oscuro con superficies neutras y degradados de nota más suaves.


- [x] Aplicar una superficie marfil suave a las tarjetas del feed en modo claro.


- [x] Unificar el modo claro del feed con una paleta gris azulada en fondo, navegación, cabecera y tarjetas.


- [x] Usar borde blanco en las notas del feed y azul para selección y búsqueda, verde para seguir perfiles en ambos temas.


- [x] Retirar del feed el aviso «Vista de ejemplo» y el botón «Ver actividad real».


- [x] Ajustar el encuadre del logo en la cabecera y la navegación, con fondo legible en modo oscuro.


- [x] Quitar el fondo del logo de la aplicación y añadir un contorno luminoso en modo oscuro.


- [x] Probar fondo negro en el modo oscuro, incluida la cabecera y la navegación.


- [x] Adaptar el tema oscuro al fondo negro con superficies carbón, bordes grises y acentos azul y verde.


- [x] Extender la prioridad y las superficies del tema oscuro a Partidos, Buscar, selectores y demás pantallas de la aplicación.


- [x] Unificar las pestañas de Buscar y Feed social con estilos compartidos en ambos temas.


- [x] Reservar el espacio de la barra de scroll para evitar cambios de ancho entre pantallas.


- [x] Colocar la nota y el MVP en la misma fila del feed, con ajuste en pantallas estrechas.


- [x] Igualar el círculo de la nota del feed a los 30 px de la medalla MVP.


- [x] Situar la medalla MVP a la derecha del nombre en el feed.


- [x] Adaptar la valoración social al modo oscuro, unificar la medalla MVP y separar las líneas del campo.


- [x] Ampliar ligeramente los números y círculos del campo de valoración social.


- [x] Añadir una prueba pública de puntuación desde la landing, con votos locales aislados de las cuentas reales.


- [x] Sustituir los selectores flotantes por una hoja inferior con foto, notas, MVP y navegación entre titulares. Los suplentes se puntúan desde su lista.
- [x] Rediseñar la presentación del MVP de la comunidad y su medalla en votaciones.


- [x] Mostrar todas las notas de 10 a 0 sin desplazamiento, centrar el botón verde de MVP y retirar los controles redundantes de la pantalla de puntuación.


- [x] Restaurar las notas de partido y árbitro bajo el campo, conservando el MVP único en la ficha del jugador.

- [x] Añadir `/explorar` para abrir partidos reales como invitado y conservar las sesiones existentes.
- [x] Verificar la lectura de 380 partidos y las alineaciones y medias de un encuentro desde Supabase.
- [x] Compatibilizar la lectura de medias con la ausencia de la columna de MVP en la base actual. La escritura de MVP requiere la migración correspondiente.

- [x] Colocar los nombres bajo los escudos y aplicar degradados de nota en partidos y fichas de jugadores.
- [x] Igualar el espacio de las posiciones del ranking y mejorar el contraste de las notas.
- [x] Añadir resumen de victorias, empates, derrotas y goles a la ficha del equipo y revisar su gráfica.
- [x] Corregir las posiciones de alineaciones con códigos G, D, M y F.
- [x] Incorporar los 20 escudos locales y mostrar actividad de comunidad y seguidos, búsqueda y perfiles públicos para usuarios autenticados.
- [x] Aplicar la migración social autorizada `perfiles_y_actividad_social`. Hay 9 cuentas con actividad histórica; se reutilizan sus valoraciones.
- [x] Compilación de producción correcta y comprobación HTTP de la ficha del Villarreal y su escudo.
- [ ] Verificar el recorrido social con una sesión real. La revisión automática bloqueó simular la identidad de otra cuenta.
- [ ] Habilitar el almacenamiento de MVP mediante una migración adicional cuando se autorice.
- [x] Unificar Comunidad, Siguiendo y Personas en una barra compacta del feed.
- [x] Mover la nota junto a la jornada en la cabecera de las tarjetas y reducir su espacio vertical.
- [x] Usar una insignia cuadrada redondeada para las notas del feed.
- [x] Igualar la insignia del feed a la de Partidos y abrir el encuentro al pulsar su tarjeta completa.
- [x] Alinear las tarjetas de Partidos con los colores y el contraste del feed en ambos temas.
- [x] Añadir ondas circulares ampliadas a las tarjetas del feed, partidos y jugadores con nota, con intensidad adaptada a cada tema.
- [x] Suavizar las ondas y añadir grano fino para un acabado mate.
- [x] Desaturar los colores de las tarjetas hacia tonos pastel en ambos temas.
- [x] Probar una transparencia ligera en el fondo de las tarjetas.
- [x] Rediseñar la ficha de equipo con podio visual, balance de resultados, barras de goles y gráfica por jornada con selector de periodo.
- [x] Suavizar y desaturar el degradado de las tarjetas hacia tonos pastel.
- [x] Sustituir las camisetas del podio por medallas de nota y escalones de posición, con nombres completos.
- [x] Rehacer el resumen de temporada con un anillo de resultados y una comparación de goles.
- [x] Afinar la gráfica por jornada con una cuadrícula más discreta y ayudas visuales al señalar las barras.
- [x] Renovar la ficha del jugador con cabecera, estadísticas, notas recientes y gráfica por jornadas con selector de periodo.
- [x] Utilizar la foto guardada del jugador cuando exista y mostrar sus iniciales si falta.
- [x] Actualizar la landing con la identidad azul y verde de la app y una vista interactiva de feed, partidos, valoración, ranking y perfil.
- [x] Aplicar arcos amplios de luz y grano suave a las tarjetas de partidos y valoraciones en ambos temas.
- [x] Difuminar los arcos y reforzar el grano de las tarjetas sin afectar al texto ni a los escudos.
- [x] Añadir ondas azules y verdes discretas con grano al fondo negro del área de la aplicación.
- [x] Añadir textura al fondo claro y reforzar el contraste suave de las ondas de las tarjetas en ese tema.
- [x] Extender la paleta azul y verde a paneles, navegación, filtros y controles en ambos temas.
- [x] Completar superficies interiores del perfil, listados, estados vacíos, suplentes y contraste de controles.

## Analítica y estadísticas

- [x] Comprobar la cobertura de Supabase. Hay 380 partidos de agosto de 2022 a junio de 2023, 91.683 notas de jugadores y 2.284 votos de partido.
- [x] Añadir evolución de forma, comparación local y visitante y clasificación calculada por jornada a las fichas de equipo.
- [x] Añadir distribución, regularidad, comparación con goles y asistencias y comparador de jugadores a las fichas de jugador.
- [x] Añadir cronología, distribución, mapa de notas y valoración arbitral a la pantalla de partido.
- [x] Añadir partidos polémicos y comparación de árbitros y tarjetas a Rankings.
- [x] Añadir comparación de las notas propias con las de otras personas al perfil autenticado.
- [x] Comprobar las rutas públicas con datos reales, la protección del perfil y las pruebas de cálculo.
- [x] Añadir datos locales de ejemplo para explorar las gráficas en el modo demostración.
- [x] Corregir la configuración de los servicios HTTP y del enrutador en las pruebas de interfaz.
- [x] Superar las 39 pruebas de interfaz y las 24 pruebas del servidor.
- [ ] Revisar visualmente las gráficas en el navegador cuando vuelva a funcionar la conexión del complemento.

La clasificación se reconstruye cuando el calendario forma una liga completa de ida y vuelta. Usa puntos, diferencia de goles y goles a favor. Los desempates oficiales pueden diferir. El esquema actual carece de identificadores de temporada y competición.

## Revisión visual y movimiento

- [x] Compartir la tarjeta de partido entre el listado y la ficha de club.
- [x] Renovar el campo del once ideal y colocar la corona junto al título del MVP.
- [x] Adaptar textos, insignias, filtros y listas de rankings al tema oscuro.
- [x] Revisar superficies compartidas, perfiles públicos y pantallas de acceso.
- [x] Aplicar una opacidad del 70 % al fondo de las tarjetas de partido, conservando el texto legible.
- [x] Hacer translúcido el navbar en los temas claro y oscuro.
- [x] Añadir transiciones de navegación y animaciones de controles, menús y contenido con soporte de movimiento reducido.
- [x] Verificar la transparencia y las superficies en Chrome. Las 45 pruebas y la compilación de producción pasan.
- [ ] Revisar visualmente las pantallas en el navegador integrado cuando se restablezca su conexión.
Las comparaciones de eventos incluyen partidos con goles registrados que coinciden con el marcador. Esa coincidencia no garantiza que estén registradas todas las asistencias y tarjetas. La comparación personal excluye el voto propio de la media de la comunidad.


## Estado de partidos y transparencia

- [x] Mostrar Por jugar, En juego y Finalizado en las tarjetas de partidos, el buscador y las valoraciones sociales.
- [x] Distinguir incidencias y estados desconocidos. Mostrar «vs» cuando el encuentro está pendiente o falta el marcador.
- [x] Obtener los estados del feed en una consulta por página y conservar la actividad si falla esa consulta.
- [x] Quitar los fondos opacos del navbar, incluidos los estados activos y de paso del cursor, en ambos temas.
- [x] Extender el fondo de la aplicación bajo el navbar lateral.
- [x] Verificar la compilación, 46 pruebas de interfaz en Chrome y 26 pruebas del servidor.
- [x] Comprobar la API local con Supabase. Los 380 partidos guardados aparecen como finalizados.

Los indicadores reflejan el estado almacenado. La sincronización existente descarga la temporada 2022 y la interfaz no consulta cambios en directo de forma periódica.

- [x] Sustituir el fondo de la sección activa por un círculo alrededor del icono y eliminar las sombras del navbar.

- [x] Sustituir el aro anterior por una cápsula translúcida de selección al estilo de iOS, con movimiento entre pestañas y sin sombras negras.

- [x] Dar al navbar un fondo más opaco y eliminar el desenfoque en ambos temas.

- [x] Hacer opaco el fondo del navbar para evitar que se vean jugadores y nombres a través de la barra. Reservar espacio inferior para la acción de guardar en móvil.

- [x] Ajustar el fondo del navbar al 95 % de opacidad en ambos temas, sin desenfoque ni transparencia del texto.
- [x] Reiniciar el servidor local tras detectar que servía la configuración anterior de estilos. Verificada la hoja CSS en el puerto 4200.

- [x] Ajustar la opacidad del fondo del navbar al 50 % en ambos temas. Conservar los textos e iconos opacos.

- [x] Ajustar la opacidad del fondo del navbar al 70 % en ambos temas.

- [x] Ajustar el navbar al 80 % de opacidad y reducir la barra móvil a 60 px de alto y 400 px de ancho máximo.

- [x] Ajustar la opacidad del fondo del navbar al 85 % en ambos temas.

- [x] Unificar el modo oscuro de Rankings y retirar los fondos grises fijos de sus paneles y controles.

## Plan pendiente — Datos y analítica

- [x] Revisar el código y los datos agregados de Supabase en modo de solo lectura.
- [x] Consultar la documentación de API-Football y documentar propuestas en [DATOS_Y_ANALITICA.md](DATOS_Y_ANALITICA.md).
- [x] Priorizar permisos y procedencia de datos con el usuario.
- [x] Preparar RLS, permisos por rol, privacidad de perfiles y registro seguro en una migración local.
- [x] Adaptar el backend para sesiones aisladas y sincronización con una clave privada de servidor.
- [x] Verificar 30 pruebas del servidor y los permisos en PostgreSQL local, incluidos el feed y la validación del MVP.
- [x] Actualizar dependencias compatibles. La auditoría de producción de npm no muestra avisos conocidos. Quedan avisos moderados en herramientas de desarrollo.
- [x] Probar desde cero en Supabase local con Docker la migración, el registro con confirmación de correo, el inicio de sesión, los votos, el seguimiento, el feed y los permisos.
- [x] Añadir un comando reutilizable en `tools/supabase-local/probar.ps1` que detiene los contenedores que inicia y advierte si Docker publica puertos en otras interfaces.
- [ ] Revisar el plan de activación en `TFG Futbol` antes de aplicar la migración y desplegar el backend. La base remota sigue sin cambios.
- [ ] Acordar la siguiente fase de datos con el usuario. El plan de activación está en [DATOS_Y_ANALITICA.md](DATOS_Y_ANALITICA.md).

## Cabecera de la landing — composición de escudos

La ilustración de la chilena se descartó a petición del usuario. La cabecera utiliza ahora una composición ovalada con los veinte escudos locales de Primera División de la temporada 2022/23, correspondiente a los datos cargados en la aplicación.

- [x] Retirar la ilustración, sus dos archivos públicos y las excepciones de seguimiento de Git.
- [x] Completar los veinte equipos con los escudos existentes de Real Madrid, Real Betis, Barcelona, Villarreal, Athletic Club, Real Sociedad, Atlético de Madrid, Celta de Vigo, Valencia, Sevilla, Girona, Osasuna, Espanyol, Getafe, Real Valladolid, Almería, Cádiz, Rayo Vallecano, Elche y Mallorca.
- [x] Acentuar la perspectiva según la posición vertical. Los escudos del fondo se reducen y los del primer plano llegan a verse unas tres veces más grandes, con cambios suaves de opacidad.
- [x] Separar más los escudos del primer plano y adaptar el tamaño base al ancho de la composición para dar cabida a los veinte equipos.
- [x] Mostrar el escudo y el nombre del equipo elegido en el centro. Pulsar el mismo escudo restablece la composición general.
- [x] Añadir respuesta suave al cursor, nombre del equipo al apuntar y estados de selección y foco.
- [x] Retirar el botón y la lógica de pausa manual. La órbita continúa al apuntar, seleccionar o dar foco a un escudo.
- [x] Respetar la preferencia del dispositivo de reducir el movimiento y mantener la selección disponible.
- [x] Pausar la animación al salir de la vista o cambiar de pestaña y liberar los observadores y eventos al abandonar la landing.
- [x] Añadir entradas suaves al hacer scroll por las secciones y conservar la demo interactiva debajo de la cabecera.
- [x] Superar ocho pruebas en Edge, incluidas selección, movimiento continuo al interactuar, movimiento reducido, veinte equipos únicos, perspectiva superior a 2,8 veces y disposición en un contenedor de 320 px.
- [x] Verificar la compilación de producción con los veinte escudos y actualizar el servidor de desarrollo.
- [x] Eliminar la línea antes de la demo del móvil y compartir el fondo de la cabecera con esa sección para que el degradado verde continúe y se desvanezca suavemente.
- [x] Reiniciar el servidor local fuera del aislamiento de ejecución y verificar una respuesta HTTP 200 en el puerto 4200.
- [ ] Completar la revisión visual de escritorio y móvil en el navegador integrado, incluidos los nuevos botones, tipografías y recorrido posterior al teléfono. El complemento impide la comprobación porque no proporciona la política de red requerida.

La selección de escudos es una vista previa visual y no guarda el equipo favorito del usuario. La lista se define en `frontend/src/app/components/landing/landing-clubs.ts` y utiliza imágenes de `frontend/public/escudos/`, sin llamadas adicionales a la API. La animación se ejecuta fuera de la detección de cambios de Angular y mueve los escudos mediante transformaciones.

La composición está en `landing-clubs.html` y `landing-clubs.css`. Las entradas de las secciones se gestionan con `landing-reveal.ts`. El servidor de desarrollo utiliza [la landing local](http://127.0.0.1:4200/).

## Tipografía y botones de la landing

- [x] Utilizar Barlow Condensed para titulares, acciones y marca, con mayúsculas y una variante de peso 800 en cursiva para el mensaje principal.
- [x] Utilizar Barlow para párrafos, navegación y textos auxiliares. La demo del móvil conserva la tipografía de la aplicación.
- [x] Guardar cuatro variantes WOFF2 y su licencia OFL en `frontend/public/fonts/`. Las fuentes se sirven localmente con `font-display: swap`.
- [x] Rediseñar los botones principales con fondos azules inclinados, flechas sobre verde césped y estados al apuntar, pulsar y enfocar con el teclado.
- [x] Actualizar los botones de demo, acceso, instalación, exploración, tarjetas de funciones y controles del móvil para compartir colores y acabados.
- [x] Adaptar la distribución y los tamaños de las acciones a pantallas pequeñas. Los botones principales mantienen alturas entre 51 y 58 px.
- [x] Separar los estilos de acciones en `landing-actions.css` y las declaraciones de fuentes en `landing-fonts.css` para mantener los tamaños de CSS dentro del presupuesto existente.
- [x] Verificar la compilación de producción sin avisos de tamaño y comprobar la copia de las cuatro fuentes y su licencia al resultado.

Las familias proceden de [Barlow](https://github.com/google/fonts/tree/main/ofl/barlow) y [Barlow Condensed](https://github.com/google/fonts/tree/main/ofl/barlowcondensed). Las declaraciones se cargan con el componente de la landing y los nombres se comparten mediante `--landing-body` y `--landing-display`. La revisión visual en el complemento continúa pendiente por el bloqueo descrito arriba.

## Recorrido posterior a la demo del teléfono

- [x] Sustituir las tarjetas de funciones y el bloque de pasos anteriores por un recorrido de tres capítulos sobre puntuación, rankings y comunidad.
- [x] Añadir un panel visual que permanece a la vista durante el scroll y cambia de escena con cada explicación, tanto al avanzar como al retroceder.
- [x] Crear vistas de ejemplo con tarjeta de partido, campo con notas y MVP, podio, evolución gráfica y feed social. Las notas reutilizan la paleta de la aplicación y las vistas indican que contienen datos de ejemplo.
- [x] Añadir transiciones de opacidad y posición, indicadores de avance y dibujo progresivo de la gráfica según el desplazamiento.
- [x] Mantener el desplazamiento nativo. Los eventos son pasivos y se agrupan por fotograma fuera de la detección de cambios de Angular.
- [x] Adaptar el panel a la parte superior en móvil y ajustar su contenido para contenedores estrechos y ventanas bajas.
- [x] Respetar el movimiento reducido y liberar los eventos y observadores al abandonar la landing.
- [x] Añadir enlaces a puntuación, rankings y comunidad. La entrada `/explorar` admite el parámetro `seccion` con una lista limitada a partidos, rankings, feed y búsqueda. Conserva las sesiones iniciadas y utiliza el acceso de invitado existente cuando corresponde.
- [x] Rediseñar el bloque de registro, las preguntas frecuentes y el pie de página con los colores, degradados y tipografías de la landing.
- [x] Reutilizar los estilos de botones y retirar los estilos de los apartados sustituidos.
- [x] Superar 19 pruebas en Edge que cubren la landing, la órbita, el cambio de escenas al deslizar, el movimiento reducido, los enlaces, la navegación de invitado y el ajuste de las tres vistas previas en un contenedor de 320 px.
- [x] Verificar la compilación de producción con los presupuestos de tamaño existentes.

El componente `landing-tour.ts` gestiona el capítulo activo y el progreso. Su presentación está en `landing-tour.html`, `landing-tour.css` y `landing-tour-visuals.css`. Las vistas promocionales utilizan datos de ejemplo locales y los enlaces llevan a las pantallas funcionales de la aplicación. La cabecera y la demo del teléfono conservan su diseño. La revisión visual mediante el complemento sigue pendiente por el bloqueo indicado arriba.

## Competiciones y temporadas

- [x] Preparar un catálogo de las cinco grandes ligas y ocho competiciones internacionales.
- [x] Crear la migración local con temporadas, rondas, penaltis, integridad referencial y permisos de lectura.
- [x] Verificar los identificadores, equipos y fechas de los 380 partidos históricos y asignarlos a LaLiga 2022/23 conservando sus votos.
- [x] Incorporar selectores en partidos, búsqueda y rankings. Separar también las fichas y la analítica de equipos y jugadores.
- [x] Preparar la sincronización manual con simulación, límites de llamadas, comprobaciones de identidad y descarga opcional de alineaciones y eventos.
- [x] Comprobar el catálogo y los 380 partidos históricos mediante consultas de solo lectura al proyecto remoto.
- [x] Probar localmente la migración de competiciones y aplicarla en TFG Futbol con autorización.
- [x] Consultar el plan gratuito de API-Football e importar los 8.876 partidos disponibles de 32 combinaciones de competición y temporada entre 2022 y 2024.
- [x] Completar dos muestras por cada una de las 32 combinaciones de competición y temporada. Incorporar detalles de 62 partidos y conservar los de dos que ya tenían datos.
- [x] Verificar en Supabase las 64 muestras, sus 2.791 participaciones y 631 eventos. Limitar por defecto las próximas descargas a muestras y exigir una opción explícita para ampliarlas.
- [x] Preparar una descarga reanudable con control de cuota y lotes SQL que validan las identidades.
- [ ] Valorar una suscripción y ampliar los detalles cuando se decida publicar la aplicación. Mantener por ahora las muestras de prueba.
- [x] Revisar los permisos de escritura de las tablas antiguas y aplicar la migración de seguridad autorizada.
- [ ] Definir la actualización periódica y el procedimiento para corregir eventos ya importados.

La guía de funcionamiento, límites y comandos está en [COMPETICIONES.md](COMPETICIONES.md). La migración de competiciones y los datos indicados están aplicados en el proyecto remoto. La actualización periódica sigue pendiente.

## Comunidad, seguimiento y perfiles

- [x] Unificar la búsqueda de personas, las sugerencias por club favorito y la lista paginada de cuentas seguidas en la sección Personas del feed.
- [x] Añadir búsqueda con espera breve, estados de carga y error, confirmación de seguimiento y actualización de la lista al dejar de seguir.
- [x] Mostrar perfiles públicos con club favorito, actividad reciente paginada y acciones para seguir o dejar de seguir.
- [x] Añadir edición del nombre público en Mi perfil y accesos directos a la búsqueda y a la lista de seguidos.
- [x] Incorporar actualización manual del feed y distinguir la actividad de la comunidad de la de las cuentas seguidas.
- [x] Mantener el recorrido de prueba aislado de las cuentas y los votos reales.
- [x] Verificar la compilación de producción y las pruebas automáticas de la aplicación y del servidor.
- [ ] Comprobar el seguimiento y la edición con una cuenta real autorizada. En esta revisión no se han escrito perfiles ni seguimientos en Supabase.
- [x] Revisar y aplicar posteriormente la migración de seguridad autorizada.

El seguimiento es unilateral y utiliza la tabla `seguimiento` existente. La sección de personas sugiere primero cuentas del mismo club que aún no se siguen. La vista previa se abre en [Personas](http://127.0.0.1:4200/vista-previa/app/feed?seccion=personas) y utiliza datos locales de ejemplo. La revisión visual mediante el navegador integrado quedó limitada por su política de red.

## Estadísticas de perfil y tarjetas de partidos

- [x] Corregir el encabezado del perfil en móvil con una distribución que reserva espacio al nombre y coloca la acción de edición en otra fila.
- [x] Añadir a perfiles propios y públicos los recuentos y medias de partidos, jugadores y árbitros, además de los tres partidos, jugadores y clubes mejor valorados.
- [x] Calcular los tops de jugadores y clubes a partir de las notas individuales de la cuenta. Mostrar cuántas notas respaldan cada media.
- [x] Compartir la tarjeta de partido entre listados, búsqueda, feed, perfiles y detalle de valoraciones. Adaptar la cabecera de puntuación a la misma escala de colores y textura.
- [x] Usar la media comunitaria del partido para el color de fondo. Mostrar por separado la nota personal de la actividad.
- [x] Añadir escudos alternativos si una imagen no está disponible y estados de carga y error para las estadísticas.
- [x] Verificar la compilación, las pruebas automáticas y las relaciones de jugadores y clubes mediante consultas de solo lectura.
- [ ] Revisar visualmente el perfil con una cuenta real en móvil. El navegador integrado no permitió la inspección por su política de red.

Las estadísticas se calculan sobre las valoraciones existentes mediante consultas paginadas. No se aplicaron migraciones ni se modificaron datos de Supabase durante esta tarea. La vista previa utiliza sus propios datos de ejemplo y votos locales.

## Etiqueta de club en los partidos

- [x] Sustituir la estrella dorada por un escudo con estrella y una etiqueta verde compacta.
- [x] Adaptar el contraste a las tarjetas con nota y a los modos claro y oscuro.
- [x] Incluir el club favorito en el nombre accesible de la tarjeta y comprobar su aparición condicional.
- [x] Compilar la aplicación y ejecutar las 71 pruebas de interfaz.

## Corrección de la auditoría de seguridad

- [x] Contrastar los permisos reales de Supabase y aplicar la migración autorizada.
- [x] Confirmar RLS en las nueve tablas, privacidad de correos y bloqueo de las vistas antiguas.
- [x] Corregir la identidad de las operaciones, limitar peticiones y separar las estadísticas de las vistas antiguas.
- [x] Actualizar Angular 20 y el parche de Vite, y verificar las dependencias de producción.
- [x] Probar las políticas en PostgreSQL local, compilar y ejecutar las pruebas de servidor e interfaz.
- [x] Migrar las sesiones del navegador a cookies HttpOnly y revisar los avisos restantes de herramientas de desarrollo.
- [x] Restringir los orígenes de las escrituras y las credenciales del cliente a la API propia. Añadir renovación de sesión y caché breve para rankings.
- [x] Preparar la configuración de producción para servir la API bajo el mismo origen y documentar los requisitos de alojamiento.
- [ ] Elegir alojamiento y desplegar cuando se decida publicar. El usuario ha pospuesto el despliegue durante el desarrollo.
- [x] Actualizar Angular 22 y corregir los avisos de dependencias de desarrollo del frontend y del backend.
- [x] Probar el flujo autenticado con Supabase local temporal y añadir validación local de contraseñas previsibles.
- [ ] Revisar la protección de contraseñas filtradas del proyecto remoto cuando su plan y la fase de publicación lo permitan.

La revisión y las limitaciones se detallan en [Seguridad](SEGURIDAD.md).

## Revisión durante el desarrollo

- [x] Migrar Angular 20 a 22 por etapas, conservar la detección de cambios existente y añadir Node 24 local para las herramientas.
- [x] Verificar 73 pruebas de servidor y auditorías de dependencias sin avisos.
- [x] Resolver las diferencias visuales del feed, rankings y navegación. Las 76 pruebas de Chrome pasan con las comprobaciones del diseño actual.
- [x] Compilar la aplicación con la configuración de producción tras la actualización.
- [x] Verificar políticas, competiciones, importación histórica y sesiones con pruebas locales.
- [x] Probar registro, cookies, renovación, cierre, votos y seguimiento con Supabase local en una instancia temporal independiente.
- [x] Evitar reconstruir la base local persistente durante las pruebas temporales.
- [ ] Revisar la configuración de Auth del proyecto remoto antes de publicar. No se ha modificado en esta revisión.

## Segunda auditoría de seguridad y rendimiento

- [x] Revisar en modo lectura los permisos, políticas, vistas y funciones del proyecto compartido.
- [x] Corregir la exposición de errores internos de la API y añadir pruebas de solicitudes JSON inválidas y demasiado grandes.
- [x] Preparar y probar localmente la migración de cuatro índices para las claves foráneas señaladas por Supabase.
- [x] Repetir las pruebas de interfaz, servidor, sesiones y base de datos local, la compilación y las auditorías de dependencias.
- [ ] Aplicar los índices al proyecto compartido cuando se autorice. La migración todavía es local.
- [ ] Revisar la protección contra contraseñas filtradas antes de publicar. Sigue desactivada en Supabase remoto.
