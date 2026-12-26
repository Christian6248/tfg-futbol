# Interfaz de FutVote

## Criterios visuales

- La interfaz parte de superficies claras, bordes suaves y sombras discretas. El azul identifica las acciones y la selección.
- Las notas mantienen una escala viva de 101 colores entre 0 y 10. Las tarjetas utilizan un tinte de la nota y las cifras conservan el color sólido. El 10 es morado.
- Las cifras usan el mismo azul marino. Los fondos de las notas se aclaran lo necesario para mantener un contraste mínimo de 5:1. Los gráficos y bordes conservan el color original.
- Las superficies del tema oscuro utilizan los mismos componentes y jerarquías con colores propios.
- La tipografía utiliza las fuentes del sistema. Los iconos de interfaz son vectoriales y se sirven con la aplicación.

## Pantallas y navegación

| Pantalla | Criterio aplicado |
| --- | --- |
| Partidos | Tarjetas con nota, estado y marcador legibles. Los filtros se despliegan en móvil. |
| Buscar | Búsqueda siempre visible. Los filtros secundarios se abren cuando se necesitan. |
| Rankings | Categoría compacta en móvil, filas enlazables y filtros de jugadores desplegables. |
| Valorar partido | Alineación operable con botones y notas individuales enteras de 0 a 10. Las medias muestran décimas. Guardar aparece al modificar una valoración. |
| Club y jugador | Fichas con jerarquía clara, notas de color y alternativas cuando faltan imágenes. La evolución del jugador utiliza una gráfica vectorial adaptable. |
| Comunidad | Tarjetas y perfiles con el mismo lenguaje visual. Las acciones de seguimiento mantienen su estado visible. |
| Mi perfil | Cabecera de superficie clara, edición y secciones adaptadas al ancho disponible. |
| Acceso y registro | Campos etiquetados, mensajes de error y tamaño de texto adecuado para el teclado móvil. |
| Instalación | Instrucciones y acciones sobre superficies sencillas y adaptables. |

La navegación lateral se convierte en una barra inferior flotante en pantallas pequeñas. El encabezado conserva el logotipo y la separación de la superficie principal. Los controles muestran el foco de teclado y respetan la preferencia de movimiento reducido.

## Mantenimiento y comprobación

Los colores compartidos se definen en `src/superficies-app.css`. La escala de notas vive en `src/app/utils/color-nota.ts` y los iconos locales en `src/iconos.css`.

Desde `frontend`, `npm run build` genera la versión de producción y `npm test` ejecuta las pruebas de Angular. Las pruebas incluyen estilos calculados a anchos de 390 y 1280 píxeles, navegación, contraste y temas claro y oscuro.

La revisión con dispositivos reales y lectores de pantalla sigue siendo recomendable para validar tamaños de texto ampliados, gestos y la apariencia final en Safari y otros navegadores.

## Criterios de simplificación

- Las tarjetas de partido son enlaces completos. Una flecha indica la navegación y la media conserva el color de la nota.
- Los estados habituales se muestran como texto. Los estados en juego, desconocidos o con incidencias reciben un distintivo.
- El componente `EstadoCarga` comparte las formas de espera para partidos, actividad, filas y paneles. Sus figuras son decorativas y el estado se anuncia una sola vez.
- La landing utiliza títulos descriptivos y concentra los enlaces secundarios en el pie de página. El menú móvil se cierra al pulsar fuera o presionar Escape.

Estos criterios se aplicaron tras revisar la guía visual compartida en la conversación.
