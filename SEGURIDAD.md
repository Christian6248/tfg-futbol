# Seguridad de FutVote

## Estado al 24/12/2026

Se aplicó con autorización la migración `20261224102937_proteger_accesos.sql` al proyecto TFG Futbol. El nombre local se alineó con la versión registrada por Supabase. También se alineó el nombre de la migración social con el historial remoto.

- Las nueve tablas señaladas tienen RLS activo y `anon` carece de permisos de inserción, modificación y borrado.
- Los correos no se pueden leer mediante los roles `anon` y `authenticated`.
- Las vistas antiguas de rankings usan `security_invoker` y ya no son accesibles directamente para esos roles.
- Las cuentas autenticadas pueden editar sus propios votos y perfiles. La lectura de actividad de otras cuentas autenticadas se conserva para el feed social.
- La revisión de seguridad de Supabase no devolvió avisos críticos. Esto cubre las comprobaciones del analizador disponible y no sustituye una auditoría completa.

## Aplicación

El servidor verifica el token y usa la identidad verificada para guardar votos y editar el perfil. Rechaza identificadores contradictorios entre cuerpo, ruta y consulta. Las estadísticas del perfil dejan de depender de las vistas antiguas. Hay límites de peticiones para acceso, API y estadísticas. Los límites son locales a cada proceso. Para varias instancias se necesita un almacén compartido.

Los orígenes permitidos se configuran mediante `FRONTEND_ORIGINS`, con una lista separada por comas. Por defecto se permiten los dos orígenes locales del puerto 4200. Configura los dominios reales antes de desplegar. Si se usa un proxy, hay que configurar su confianza según la infraestructura antes de basar los límites en la dirección del cliente.

Angular se actualizó a la versión 22, con TypeScript 6 y Node 24 local para las herramientas de desarrollo. La migración adapta las plantillas y conserva la detección de cambios existente. La auditoría completa del frontend no devolvió avisos. Conviene mantener el servidor de desarrollo fuera de Internet.

## Verificación y límites

Se probaron las políticas con PostgreSQL local, incluyendo intentos de escritura ajena y acceso a correos y vistas. Se ejecutaron las pruebas del servidor y de la interfaz y la compilación de producción. En el proyecto remoto se revisaron permisos y avisos y se consultaron medias de un partido real. No se crearon cuentas ni votos de prueba en la base compartida.

## Sesiones del navegador

El servidor entrega el acceso y la renovación mediante cookies `HttpOnly`, `SameSite=Lax` y `Secure` en producción. Las cookies de producción usan el prefijo `__Host-`. El navegador conserva únicamente datos de presentación y una marca de sesión en `localStorage`. Las sesiones antiguas que guardaban un token local requieren iniciar sesión de nuevo.

Las escrituras exigen un origen permitido cuando la petición procede de un navegador o incluye cookies. La renovación rota las credenciales y las peticiones simultáneas comparten una renovación. Al cerrar sesión se eliminan las cookies y se intenta revocar la sesión actual en Supabase. Las integraciones sin navegador pueden seguir usando Bearer.

La compilación de producción usa `/api/` en el mismo origen. El alojamiento debe dirigir esa ruta a Express mediante HTTPS. Configura `FRONTEND_ORIGINS` con el origen exacto de la aplicación y `NODE_ENV=production` en el servidor. La configuración actual supone que frontend y API pertenecen al mismo sitio.

Supabase sigue indicando que la protección de contraseñas filtradas está desactivada. La organización utiliza el plan gratuito. Según la [documentación de Supabase](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), esta protección está disponible desde el plan Pro. No se modificó el plan ni la configuración remota. La aplicación exige 12 caracteres en su formulario y servidor de registro. Para cubrir también el registro directo de Supabase hay que configurar Auth en el panel del proyecto.

Los rankings públicos aún leen y agregan votos en el servidor. Una caché local de 20 segundos reduce consultas repetidas. Para mayor volumen conviene trasladar el cálculo a agregados de base de datos o tareas programadas. La caché puede mostrar una media anterior durante ese intervalo.

La actualización a Angular 22 elimina los 11 avisos de herramientas de desarrollo observados anteriormente. Se retiraron las fijaciones específicas de dependencias de Angular 20. En el servidor, las herramientas de pruebas requerían versiones corregidas de `glob` y `minimatch`. Se fijaron en `backend/package.json` y se verificaron las pruebas con cobertura. Las auditorías completas de ambos proyectos devolvieron cero avisos. Conviene repetirlas al actualizar dependencias.

La prueba HTTP de sesión utiliza el cliente real de Supabase con un servicio simulado. La prueba `-Temporal` de Docker comprueba el registro, la sesión mediante cookies y los permisos con Auth y PostgreSQL locales. La configuración local exige 12 caracteres también al registrar cuentas directamente en Auth. La configuración del proyecto remoto permanece sin cambios.

El servidor rechaza contraseñas muy previsibles al registrar desde FutVote. La estimación usa diccionarios locales en español e inglés y datos del perfil para detectar palabras personales. No consulta servicios externos ni comprueba si una contraseña concreta figura en una filtración. El registro directo en el Auth remoto sigue dependiendo de su configuración. Los créditos están en [Avisos de dependencias](backend/AVISOS_DEPENDENCIAS.md).

El código sigue en desarrollo. Los clientes anteriores que consulten las vistas antiguas dejarán de poder hacerlo. El despliegue y la configuración del alojamiento se posponen hasta que se decida publicar.

## Segunda auditoría del 24 de diciembre de 2026

La revisión del proyecto compartido fue de solo lectura. Las 12 tablas públicas tienen RLS activado y el rol anónimo no puede insertar, actualizar ni borrar filas. Se confirmó que los correos y los identificadores de autores no son legibles por el rol anónimo. El correo tampoco es legible directamente por el rol autenticado. Las vistas antiguas usan `security_invoker` y no tienen lectura directa para esos roles. La función privilegiada del registro tiene permisos de ejecución restringidos y una ruta de búsqueda vacía.

El analizador de seguridad no informó de alertas críticas. Advierte de objetos visibles en GraphQL porque el catálogo deportivo y determinadas notas se consultan públicamente, y porque la comunidad autenticada necesita consultar perfiles y actividad. Se mantienen los permisos de lectura previstos para esas funciones. La protección de contraseñas filtradas sigue desactivada en el proyecto compartido. La comprobación local de fortaleza no sustituye ese servicio.

El analizador de rendimiento señaló cuatro claves foráneas sin índice de cobertura. Se preparó `20261224122737_indices_claves_foraneas.sql` y se comprobó su creación y repetición en PostgreSQL local. La migración no se ha aplicado al proyecto compartido. Al aplicarla conviene considerar el posible bloqueo temporal de escrituras durante la creación de índices. El índice de eventos señalado como no utilizado se conserva porque puede resultar útil con más datos y consultas. El analizador de salud no devolvió avisos.

La API devuelve mensajes genéricos ante errores internos y respuestas controladas para JSON inválido o demasiado grande. Se comprobaron 74 pruebas de servidor, 76 de interfaz, las integraciones locales de PostgreSQL y Supabase Auth, la compilación y las auditorías de npm sin avisos. Estas comprobaciones no sustituyen una prueba de penetración independiente.
