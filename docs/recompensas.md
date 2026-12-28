# Acceso a recompensas

Los puntos obtenidos se guardan por partido en `futvote_privado.puntos_recompensa`.
La tabla privada `futvote_privado.acceso_recompensas_ilimitado` concede acceso a
toda la personalización sin modificar ese historial. La función
`personalizacion_v1` comprueba el permiso en el servidor y devuelve
`ilimitados` junto a los puntos reales.

El permiso se administra desde una conexión con privilegios de administración.
Para concederlo, inserta el identificador de un usuario existente en la tabla.
Para retirarlo, elimina la fila correspondiente. Las cuentas normales no pueden
escribir en ella. No se conceden permisos automáticamente al registrarse.
