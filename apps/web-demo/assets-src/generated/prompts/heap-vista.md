# heap-vista — El río de magma como capa de fondo propia (Fase 20, tarea 09)

El owner quiere recortar la vista central del heap (el río de magma con las columnas de memoria, la zona marcada en `.ovis/paste-20261214-214732-1f1a95bd.png`) y poner detrás una capa viva: el magma se desplaza, letras hexadecimales corren por él y su luz llega a David.

Hacen falta dos imágenes **del mismo estilo y encuadre** que `raw/bg-heap/v1.png`:

## heap-plate (salida `raw/heap-plate/vN.png`) · **edición** de `raw/bg-heap/v1.png`

Edit the attached background. Keep ONLY the near cave: the cave walls and rocky frame, the ladder on the left, the malloc() pipe on the right, the floor of dark basalt and the foreground rocks. Remove the far view in the middle (the lava river, the memory-block columns, the floating objects, the far cave): replace it with flat pure magenta #FF00FF so it can be cut out. The magenta region is the opening of the cave towards the far vista. Same framing and canvas size; the near cave must stay exactly where it is.

## heap-vista (salida `raw/heap-vista/vN.png`) · generación, referencia `raw/bg-heap/v1.png`

[Bloque de estilo de `style.md`, sin el párrafo de cámara]

The far view of the attached volcanic cavern, painted ALONE and WIDER: the river of glowing magma winding through the distance and the columns of stacked memory blocks with small address labels, the floating lost objects (chair, lamp, shoe), the far cave ceiling. No near cave walls, no ladder, no pipe, no floor in the foreground. Extend the scene about 15 % beyond each side and the top, so the layer can slide sideways for parallax. The magma is plain glowing lava WITHOUT digits or text (the moving digits are added later by code). 16:9 or wider. Same pixel size and palette as the reference.

## Notas para la revisión (Claude)

- El recorte del plano cercano se hará con el magenta, o con un polígono en datos si el magenta sale sucio.
- Los dígitos que corren por el magma los pinta un shader con un atlas de caracteres: no deben venir en la vista.
