# mine-layers — El túnel de la mina por capas (Fase 20)

El owner (2026-12-15): el túnel de la mina por capas, con **columnas de madera tras las que David se pueda esconder un poco** y que **proyecten sombra** con la luz del farol (y la linterna). Hacen falta dos ediciones del fondo actual de la mina, `apps/web-demo/public/assets/adventure/background/bg-mine.jpg` (es la versión publicada: sin rocas sueltas tapando nada, con las cajas TODO, el PLACEHOLDER y la caja cian).

## mine-posts (salida `raw/mine-posts/vN.png`) · **edición** de `bg-mine.jpg`

Edit the attached mine tunnel. Keep ONLY the wooden timber frames of the tunnel: the vertical posts on both sides, their diagonal braces and the horizontal cap beams above, for the two or three frames nearest to the camera, with their iron brackets. Replace EVERYTHING else (rock walls, floor, rails, crates, lantern and its chain, the far tunnel, the violet glow, the broken-demo details) with flat pure magenta #FF00FF so the timbers can be cut out. Do not repaint, move or resize the timbers. Same framing and canvas size.

## mine-no-posts (salida `raw/mine-no-posts/vN.png`) · **edición** de `bg-mine.jpg`

Edit the attached mine tunnel. Remove the wooden timber frames nearest to the camera (the vertical posts on both sides, their diagonal braces and cap beams, for the two or three nearest frames) and repaint what is behind them: the rough rock walls, the rock ceiling and the floor, continuing the existing rock texture, lighting and colours. Keep the lantern hanging in the same place (now from the rock ceiling, with its chain), the rails, the crates, the far tunnel with its farther frames and the violet glow exactly as they are. Same framing and canvas size.

## Notas para la revisión (Claude)

- `mine-posts` se recorta con `chroma` y se trocea en código: cada poste, una pieza con su línea de suelo (`baseZ`), para que David pase por delante o por detrás.
- `mine-no-posts` es lo que se ve detrás de los postes cuando David los tapa o la cámara se mueve. Si el farol sin viga queda raro, puede quedarse en la pieza de los postes.
- El tramo lejano del túnel irá con un mapa de profundidad (como el pasillo) y niebla oscura violeta; eso no necesita arte nuevo.
