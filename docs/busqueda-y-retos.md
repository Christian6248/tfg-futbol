# Búsqueda y retos con amigos

## Equipos y jugadores

El buscador filtra clubes por país y competición. Para jugadores permite filtrar por nacionalidad, competición, último club registrado y demarcación. La búsqueda se pagina en PostgreSQL y el club mostrado procede de la última participación pasada disponible. Esa información puede quedar desactualizada si el catálogo no se sincroniza.

Las nacionalidades y las fotos verificadas proceden de API-Football. Cuando falta una foto se intenta la imagen pública asociada al identificador y se muestra un avatar si falla. Los nombres de país se mantienen visibles si la bandera no carga. Las banderas se sirven desde [Flagcdn](https://flagcdn.com/).

La base incluye perfiles históricos sin nacionalidad confirmada. El script `backend/scripts/generar-perfiles-jugadores.cjs` prepara SQL con perfiles públicos y reutiliza su caché local. La opción `--catalogo` consulta el catálogo del proveedor con una reserva mínima de 50 solicitudes diarias. `--peticiones=N` permite completar páginas de las ligas configuradas. El SQL generado requiere revisión y una migración aplicada por un administrador. No se escriben claves en el código ni se concede acceso de escritura al navegador.

## Reglas de los retos

Desde Comunidad se accede a los grupos y a las invitaciones pendientes. Al crear un grupo se pueden seleccionar hasta 20 personas de la red o buscarlas por su nombre público. Las invitaciones directas requieren aceptación. También se puede compartir un enlace privado, válido durante siete días y revocable desde Miembros. Cualquier persona con el enlace puede unirse tras iniciar sesión.

El selector separa las personas que sigues, tus seguidores y el seguimiento mutuo. La pestaña Comunidad permite buscar por nombre a otras personas. Cada lista se carga por páginas y la selección se conserva al cambiar de pestaña.

La administración se encuentra en Miembros. Quien administra puede retirar invitaciones, quitar miembros, transferir la administración o eliminar el grupo. La transferencia y la expulsión revocan el enlace anterior. Los miembros pueden salir del grupo. Los pronósticos aún abiertos se eliminan al salir o ser expulsado.

Quien administra puede elegir un partido próximo del catálogo y los miembros pueden modificar su pronóstico hasta el inicio. La clasificación y los miembros tienen sus propias pestañas.

La nota objetivo es la media de los votos del partido disponibles exactamente 24 horas después del inicio registrado. Se conserva el historial necesario para que una edición posterior no cambie el resultado. La tarea de cierre se ejecuta cada minuto y también al consultar los retos. Las predicciones ajenas permanecen ocultas hasta el inicio. Si no hay votos, no se conceden puntos. Si se cancela o aplaza el encuentro, el reto se cancela. Una reprogramación anterior al inicio actualiza el horario del reto.

Cada acierto obtiene 100 puntos. Se descuentan 20 puntos por cada punto de distancia, hasta un mínimo de cero. Las personas más cercanas comparten el distintivo de mejor pronóstico. Los puntos se acumulan en la clasificación del grupo y no tienen valor monetario.

Las recompensas del perfil usan puntos permanentes por partido. Cuenta el primer pronóstico de cada persona para ese partido, aunque participe en varios grupos. Sus ediciones en el grupo de origen actualizan la predicción de recompensa. Los temas, campos y adornos se desbloquean al alcanzar sus umbrales y se guardan en la cuenta. El catálogo inicial ofrece temas Matrix, Navidad, Halloween, Pascua y Verano.

La comparación de criterios aparece en el perfil de otra persona cuando existe seguimiento mutuo o un grupo compartido. Suma las diferencias absolutas entre notas compartidas de partidos, árbitros y jugadores. También muestra la media y el desglose por categoría. Cada valoración comparable cuenta una vez.

## Datos disponibles

El catálogo de partida contiene encuentros históricos. Para crear retos reales hay que sincronizar partidos futuros de una competición y temporada disponibles en el proveedor. El plan gratuito de API-Football consultado solo permite las temporadas 2022–2024. La sincronización existente está documentada en el script `backend/scripts/sincronizar-competicion.cjs` y requiere las credenciales privadas de sincronización.

Las migraciones habilitan dos tareas de Supabase Cron para resolver retos y eliminar historial antiguo que ya no afecta a retos pendientes. Los grupos y el historial se mantienen en un esquema privado. Las operaciones expuestas comprueban la identidad y la pertenencia al grupo.
