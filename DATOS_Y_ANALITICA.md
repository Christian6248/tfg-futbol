# FutVote — Datos y analítica

## Punto de partida

Inspección de solo lectura de Supabase y del código, 18/12/2026.

- 380 partidos entre agosto de 2022 y junio de 2023, 20 equipos, 817 jugadores y 20 árbitros.
- 16.725 participaciones registradas, de ellas 8.360 titulares y 8.365 suplentes. Estar en el banquillo no confirma que se haya jugado.
- 3.655 registros de eventos. Incluyen goles, asistencias, tarjetas, algunas entradas y marcas de sincronización.
- 2.284 filas de valoración de partido y 91.683 de jugadores, procedentes de 9 cuentas con votos. Hay un script que genera votos simulados. Falta identificar su procedencia antes de publicar conclusiones sobre la comunidad.
- Los goles registrados coinciden en cantidad con el marcador en 369 de 380 partidos. Los otros 11 requieren revisión. La coincidencia por sí sola no acredita todos los detalles.
- El esquema consultado carece de identificador de temporada y de la columna de MVP que espera el código. Hay una migración local relacionada. No se ha aplicado ningún cambio remoto durante esta revisión.

## Riesgo prioritario

En la revisión inicial, nueve tablas públicas tenían RLS desactivado y el rol `anon` tenía permisos de lectura y escritura. La migración de protección se aplicó a TFG Futbol el 24/12/2026. La revisión posterior confirmó RLS activo y ausencia de escritura anónima en esas tablas. Los detalles están en [Seguridad](SEGURIDAD.md).

## Protección de accesos preparada

La migración `supabase/migrations/20261224102937_proteger_accesos.sql` activa RLS, limita los permisos de escritura y crea el perfil desde Supabase Auth. Los visitantes pueden consultar el catálogo y las notas sin identificadores de usuario. Las cuentas autenticadas pueden consultar la actividad de la comunidad y editar su propio perfil, votos y seguimientos. El correo queda fuera del acceso directo de la API pública. La sincronización del catálogo requiere una clave privilegiada exclusiva del servidor.

Las pruebas locales usan PostgreSQL mediante PGlite y un esquema de prueba. Cubren accesos de visitantes, cuentas, privacidad, actividad social, registro y sincronización. También comprueban el MVP si su columna existe. La integración con PostgREST y Auth se verifica con la instancia de Docker descrita a continuación.

### Pruebas de integración con Docker

La instancia local de Supabase permite probar Auth y PostgREST junto al backend. El esquema ficticio está en `tools/supabase-local/schema.sql` y el comando de Windows en `tools/supabase-local/probar.ps1`. Con Docker Desktop iniciado, ejecutar desde la raíz `& .\tools\supabase-local\probar.ps1`. El script carga las migraciones, prueba registro con confirmación mediante el buzón local, inicio de sesión, votos, seguimiento, feed y permisos. Usa claves locales en memoria y detiene los contenedores que inicia al terminar.

Si cambian el esquema o las migraciones, ejecutar `& .\tools\supabase-local\probar.ps1 -Recrear` para reemplazar los datos de prueba de esta instancia local verificada. Las huellas de los archivos permiten detectar cambios pendientes. El script comprueba la ubicación de los contenedores antes de modificarlos.

En este equipo, Docker Desktop publicó los puertos en todas las interfaces aunque la red puente estaba configurada con `127.0.0.1`. El script avisa cuando ocurre y detiene los contenedores que inició. Ejecutar las pruebas en una red de confianza. La limitación debe revisarse antes de dejar el entorno encendido de forma permanente.

### Activación coordinada

1. Preparar una copia de seguridad recuperable y probar primero en un proyecto de Supabase de pruebas con el esquema actual. Revisar políticas existentes, migraciones y posibles dependencias antes de aplicar cambios.
2. Configurar `SUPABASE_URL` y `SUPABASE_KEY` con la clave pública en el servidor. Configurar `SUPABASE_SERVICE_ROLE_KEY` únicamente en el entorno privado del proceso de sincronización. Guardar la clave privilegiada en un gestor de secretos y mantenerla fuera del cliente, los registros y Git.
3. Ejecutar desde `backend` los comandos `npm test -- --runInBand` y `npm run test:seguridad-db`. Revisar el historial de migraciones del proyecto vinculado con `supabase migration list` y la simulación con `supabase db push --dry-run`. Confirmar que solo se aplicarán las migraciones previstas.
4. Con autorización para el entorno de destino, aplicar la migración y desplegar el backend actualizado de forma coordinada. El registro comprueba que la migración esté activa antes de crear cuentas. Si falta, devuelve un aviso temporal de indisponibilidad.
5. Verificar en ese entorno el registro con confirmación de correo, inicio de sesión, feed, votos y edición de perfil. Comprobar que un visitante no puede escribir ni leer correos y que una cuenta no puede modificar datos de otra. Probar una sincronización controlada con la clave privada.
6. Si falla alguna comprobación, detener el despliegue y revisar la causa. Para recuperar datos o permisos, usar el plan de restauración verificado para ese entorno. Evitar reabrir permisos públicos sin evaluar la exposición.

Si se instala la columna de MVP después de esta migración, habrá que incorporar sus permisos y la validación del equipo a una nueva migración. La migración de seguridad se detiene si encuentra políticas inesperadas en las tablas afectadas.

## Orden propuesto

### 1. Fiabilidad y procedencia

- [ ] Revisar permisos y políticas RLS con pruebas de acceso y de regresión.
- [ ] Añadir competición y temporada a los partidos. Migrar los existentes con su origen verificado y filtrar todas las consultas por ambas.
- [ ] Verificar el soporte persistente del MVP y su vinculación a una única participación del partido.
- [ ] Separar votos de prueba y reales mediante una marca de procedencia o un entorno independiente. Excluir los de prueba de rankings públicos.
- [ ] Registrar fuente, última sincronización, estado de cobertura y errores por partido. Diferenciar cero, desconocido y dato aún no sincronizado.
- [ ] Revisar los 11 partidos con diferencias de goles y contrastar eventos, goles en propia puerta y penaltis fallados.

### 2. Estadísticas del partido y del jugador

API-Football documenta alineaciones, eventos, estadísticas por equipo y por jugador. La disponibilidad varía por competición, temporada y encuentro. Comprobar `coverage` y la respuesta real antes de prometer un indicador.

- [ ] Guardar estadísticas por partido y equipo, como posesión, tiros, tiros a puerta, pases y precisión. Incorporar xG solo cuando exista en la respuesta.
- [ ] Guardar estadísticas por participación, como minutos, tiros, pases clave, entradas, intercepciones, paradas y nota del proveedor cuando estén disponibles.
- [ ] Registrar sustituciones y eventos con equipo, tipo, detalle, minuto añadido e identificadores de origen si existen. Conservar su trazabilidad y evitar duplicados.
- [ ] Mostrar en el partido una comparación visual entre equipos, una cronología y una ficha individual accesible desde el campo.
- [ ] Mostrar por separado la valoración de la comunidad y la del proveedor, indicando su origen.

### 3. Historial y comparaciones

- [ ] Incorporar estadísticas por 90 minutos cuando haya minutos conocidos. Mostrar también minutos y partidos para evitar conclusiones con muestras pequeñas.
- [ ] Comparar jugadores de posición y competición similares. Incluir evolución de notas y aportaciones por temporada.
- [ ] Mejorar la evolución de equipos con resultados cronológicos y clasificación calculada dentro de cada competición y temporada. Advertir sobre empates y partidos aplazados.
- [ ] Añadir comparaciones local/visitante, últimos cinco partidos y evolución de la comunidad.

### 4. Comunidad y producto

- [ ] Mostrar media, número de votos y distribución. Para rankings, definir un mínimo de votos y estudiar una media suavizada.
- [ ] Mostrar discrepancias entre usuarios y comunidad sobre los mismos partidos. Excluir el voto propio de la comparación.
- [ ] Incorporar seguimiento y feed paginado con valoraciones agrupadas. Evitar exponer correos y separar claramente las cuentas de prueba.
- [ ] Medir uso de las vistas y conversiones de visita a registro con datos agregados y consentimiento cuando corresponda.

## Tratamiento y validación

1. Consultar cobertura y presupuesto de llamadas. Priorizar una temporada y una competición de prueba.
2. Normalizar identificadores, unidades, fechas y tipos. Guardar porcentajes como números y conservar la distinción entre ausencia y cero.
3. Hacer las cargas repetibles mediante claves únicas y actualizaciones. Registrar el resultado de cada lote y reintentar fallos con límites.
4. Validar equipos y jugadores del partido, minutos y marcadores. Las alineaciones por sí solas no prueban minutos jugados.
5. Reconciliar datos tras el final y conservar la fecha de actualización. Guardar el contenido original solo cuando lo permitan el contrato y la política de retención.
6. Calcular agregados por competición y temporada. Cachear o materializar resultados cuando el volumen lo justifique.
7. Probar partidos sin datos, 0-0, aplazados, cambios y revisiones. Mostrar indicadores de cobertura junto a las métricas.

Para un jugador, la tasa por 90 es `total / minutos × 90`. No calcularla con minutos ausentes o iguales a cero. La precisión de pase agregada se calcula con pases acertados divididos entre pases intentados cuando existan ambos totales. No promediar porcentajes de partidos sin ponderar.

## Fuentes

- [Documentación de API-Football](https://www.api-football.com/documentation-v3)
- [Guía de datos por partido de API-Football](https://www.api-football.com/news/post/how-to-get-started-with-api-football-the-complete-beginners-guide)
- [Cobertura por competición](https://www.api-football.com/coverage/)
- [Seguridad de la API de Supabase](https://supabase.com/docs/guides/api/securing-your-api)

Antes de comercializar, comprobar las condiciones del proveedor para almacenamiento, redistribución, imágenes y uso comercial.
