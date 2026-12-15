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

---

# Ampliación (owner, 2026-12-15): los postes son assets que la linterna ilumina y que hacen sombra

Los postes no son un recorte más: son piezas propias que reciben la luz (sobre todo la **linterna** de David) y proyectan sombra. Por eso, además de la versión iluminada, cada capa necesita su **versión oscura** (lo que se ve sin luz), como las capas de luz de Q-018..Q-027: el motor mezcla entre la oscura y la iluminada según la luz que llega a cada píxel.

## mine-posts-dark (salida `raw/mine-posts-dark/vN.png`) · **edición** de la variante aprobada de `raw/mine-posts/`

Same process as the dark light layers of Q-018..Q-027: the same timbers as they would look in near darkness, lit only by a faint cold ambient (deep brown and blue-grey, low contrast, no warm lantern highlights, no rim light). Keep the magenta background exactly flat #FF00FF and the timbers exactly in place, same silhouette and canvas size.

## mine-no-posts-dark (salida `raw/mine-no-posts-dark/vN.png`) · **edición** de la variante aprobada de `raw/mine-no-posts/`

Same process as the dark light layers of Q-018..Q-027: the same tunnel as it would look in near darkness, without the lantern's warm light: rock, floor, rails and crates in deep cold browns and blue-greys, low contrast. Keep the lantern itself, the far violet glow and the broken-demo details (cyan box, checkerboard, wireframe) exactly as they are, because they glow by themselves. Same framing and canvas size.
