# Queen — propuesta de interfaz

## Revisión del 28-12-2026

Claude ha implementado el diario y varias capacidades de presentación. La siguiente
revisión de acabado está en [el nuevo handoff](../../handoff/queen-ui-assets-review-2026-12-28.md).
Se han preparado [materiales de UI](asset-kit/README.md) y un
[estudio de monitores reutilizables para BASS y Queen](../renderer-presentation-layouts/review.html).
**Conservar la fila única de acciones en móvil acordada por el usuario con Claude.**
Las notas siguientes describen la propuesta inicial del 27-12 y su estado entonces.

## Propuesta inicial aprobada

**Diseño aprobado por el usuario el 27-12-2026**, tras revisar la galería.
Pendiente de implementar por Claude al finalizar su trabajo actual.

Galería privada publicada:
https://queen-menus-review-20261227.dualacorn64.chatgpt.site

Site: `appgprj_6b3188baa9a48191a516f3256980bae3`.
Proyecto aislado: `C:/COMPARTIDO/pointclick-engine-queen-gallery-site`.
La galería presenta el diseño; no publica la demo del juego.

Mockup conceptual generado con la herramienta integrada imagegen el 27-12-2026.
No es una captura del port ni una comparación visual con el juego original.

![Portada, slots, opciones y móvil](proposal.png)

La dirección propuesta amplía el tema existente de la demo: piedra gris violácea,
fondo azul oscuro y selección dorada. No utiliza los materiales industriales de BASS.
El arte del juego solo se utilizó como referencia local; no se han modificado sus
archivos. No distribuir esta lámina como reemplazo del logo, panel o fondo original.

## Qué reutilizar y qué falta

Inicio, pausa, seis slots, autoguardado, audio e idiomas ya funcionan en la demo.
Su implementación debe continuar sobre `GameMenu`, sus SVG y las variables `--menu-*`.
No hace falta generar un segundo atlas de controles geométricos. Esta entrega no
añade imágenes de producción ni modifica código de la aplicación.

El diario original es una tarea de port, no de ilustración nueva. El diseño del menú
moderno es opcional y no decide todavía cómo se adapta el diario a los slots locales.

La lámina muestra las cuatro áreas juntas para evaluar estilo, no sus proporciones
finales. Contiene aproximaciones generadas del logo y panel: **no usar su número,
orden o forma de iconos como especificación**. El original tiene ocho verbos. En
móvil, preservar además la línea de órdenes y las respuestas, que no se representan
en esta lámina. La ayuda de gestos puede ser contextual para evitar espacio vacío.
«Continuar» solo aparece si hay una partida automática válida. Los slots vacíos no
permiten cargar; al guardar se requiere un estado estable y confirmar sobrescritura.
También debe conservarse el control de silencio existente, omitido en el mockup.

Propuesta de colores, ajustable tras evaluación: fondo `#15151b`, panel `#24242e`,
texto `#eceef7`, texto secundario `#a9adc6`, acento `#ffb52e`, borde `#6e6f8d`.
Son las variables actuales de Queen, no colores medidos de la imagen generada.

La especificación y el orden de tareas están en
[el handoff para Claude](../../handoff/queen-menus-and-modern-ui-2026-12-27.md).
Las preferencias de cámara y ocultación forman parte del diseño aprobado y están
pendientes de implementación.
El prompt exacto y las referencias están en [prompt.json](prompt.json).
