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

Angular se actualizó dentro de la versión 20 y Vite se fijó al parche 7.3.8 para corregir su aviso crítico. La auditoría de dependencias de producción del frontend y del backend no encontró avisos. La auditoría completa del frontend conserva avisos moderados de herramientas de desarrollo. Conviene actualizar el conjunto de herramientas en una revisión específica y mantener el servidor de desarrollo fuera de Internet.

## Verificación y límites

Se probaron las políticas con PostgreSQL local, incluyendo intentos de escritura ajena y acceso a correos y vistas. Se ejecutaron las pruebas del servidor y de la interfaz y la compilación de producción. En el proyecto remoto se revisaron permisos y avisos y se consultaron medias de un partido real. No se crearon cuentas ni votos de prueba en la base compartida.

## Sesiones del navegador

El servidor entrega el acceso y la renovación mediante cookies `HttpOnly`, `SameSite=Lax` y `Secure` en producción. Las cookies de producción usan el prefijo `__Host-`. El navegador conserva únicamente datos de presentación y una marca de sesión en `localStorage`. Las sesiones antiguas que guardaban un token local requieren iniciar sesión de nuevo.

Las escrituras exigen un origen permitido cuando la petición procede de un navegador o incluye cookies. La renovación rota las credenciales y las peticiones simultáneas comparten una renovación. Al cerrar sesión se eliminan las cookies y se intenta revocar la sesión actual en Supabase. Las integraciones sin navegador pueden seguir usando Bearer.

La compilación de producción usa `/api/` en el mismo origen. El alojamiento debe dirigir esa ruta a Express mediante HTTPS. Configura `FRONTEND_ORIGINS` con el origen exacto de la aplicación y `NODE_ENV=production` en el servidor. La configuración actual supone que frontend y API pertenecen al mismo sitio.

Supabase sigue indicando que la protección de contraseñas filtradas está desactivada. La organización utiliza el plan gratuito. Según la [documentación de Supabase](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), esta protección está disponible desde el plan Pro. No se modificó el plan ni la configuración remota. La aplicación exige 12 caracteres en su formulario y servidor de registro. Para cubrir también el registro directo de Supabase hay que configurar Auth en el panel del proyecto.

Los rankings públicos aún leen y agregan votos en el servidor. Una caché local de 20 segundos reduce consultas repetidas. Para mayor volumen conviene trasladar el cálculo a agregados de base de datos o tareas programadas. La caché puede mostrar una media anterior durante ese intervalo.

La auditoría completa de herramientas de desarrollo conserva 11 avisos moderados de Angular CLI y sus dependencias. No hay avisos altos o críticos en esa auditoría ni avisos en las dependencias de producción. Los parches de Vite, Beasties, Semver y Tar se fijan en `frontend/package.json` y se han comprobado con la compilación.

El código actualizado necesita publicarse y desplegarse junto con el esquema. Los clientes anteriores que consulten las vistas antiguas dejarán de poder hacerlo. Las pruebas HTTP de sesión usan un Supabase simulado. Falta validar el inicio de sesión completo contra un entorno de Supabase de pruebas antes del despliegue.
