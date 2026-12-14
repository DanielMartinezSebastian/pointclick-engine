# light-layers — Versión oscura y máscara emisiva de cada fondo (Fase 20, tarea 03)

Dos **ediciones** por fondo aprobado (cárgalo con `view_image`; no generes de cero). Mismo encuadre y mismo tamaño de lienzo. El motor compone `mix(oscuro, iluminado, luz + emisivo)` (ADR-0012): la versión oscura es lo que se ve donde no llega ninguna luz, y la emisiva es lo que brilla por sí solo.

| Fondo | Archivo a editar | Fuentes de luz pintadas (las que deben brillar en la emisiva) |
|---|---|---|
| room | `raw/bg-room/v2.png` | lámpara del escritorio, monitor con el log rojo, ventana del atardecer |
| town | `raw/bg-town/v3.png` | faroles de las casas, farol junto a la mina, farol junto a la casa de la izquierda, sol poniente y cielo |
| backlog | `raw/bg-backlog/v1.png` | bombilla colgante del centro |
| engine | `raw/bg-engine/v1.png` | dos apliques de pared, pantalla de la consola, paquetes de datos de las tuberías cian, botón rojo del interfono |
| heap | `raw/bg-heap/v1.png` | todo el magma y sus dígitos, el chorro de `malloc()`, la lámpara flotante, ventanas de las columnas de memoria |

## dark (salida `raw/<fondo>-dark/vN.png`)

Edit the attached background. Same image, same framing, same pixel art, every object in exactly the same place: it is now night and every light source is OFF. Paint it as a dark, moody version, not a simple darkening: cool blue-violet shadows, low contrast, silhouettes and main shapes still readable, a faint cool ambient bounce on the floor. Light sources (lamps, screens, windows, lanterns, lava) are switched off or dim and do not cast light. No new objects, no text changes.

## emissive (salida `raw/<fondo>-emissive/vN.png`)

Edit the attached background into an emissive mask: pure black everywhere EXCEPT the light sources listed for this background, which keep their own colours at full brightness, with a soft glow halo around them. Nothing else visible: no walls, no floor, no outlines. Same framing and canvas size, each source exactly where it is in the original.

## Notas para la revisión (Claude)

- La alineación importa más que la fidelidad del detalle: el postproceso solo recorta a 1920×1080, sin mover nada. Si la edición desplaza objetos, se rechaza.
- La emisiva se puede corregir a mano (negro fuera de las fuentes) con el postproceso si el modelo deja restos.
