# mine-modular — La mina montada por piezas (Fase 20, owner 2026-12-16)

El owner, al ver la mina por capas (20.20): las vigas no deben moverse con la cámara, deben proyectar sombra, y **las piezas recortan cosas del fondo**. Los postes de Codex (Q-041) no casan al píxel con los pintados en `bg-mine.jpg`, así que encima del fondo original siempre tapan o dejan ver algo de más. Solución: **un fondo vacío** (el túnel sin nada delante) y **cada elemento como asset propio**, colocado en el motor por orden de profundidad. Así ninguna pieza tiene que casar con algo pintado debajo.

Los postes ya existen como asset (`raw/mine-posts/v1.png`, aprobada): sobre el fondo vacío no hay nada con lo que tengan que casar. Faltan el fondo vacío y los objetos.

## mine-base (salida `raw/mine-base/vN.png`) · **edición** de `raw/mine-no-posts/v2.png`

Edit the attached mine tunnel. Remove these objects and repaint what is behind them, continuing the existing rock walls, rock floor and lighting: the two stacked wooden crates labelled TODO and the pickaxe leaning on them (left), the grey PLACEHOLDER box (left, middle), the transparent cyan glass box (right), the yellow TODO sticky note on the left rock wall, and the hanging lantern with its chain (top centre). Keep everything else exactly as it is: the rough rock walls and ceiling, the floor, the rails and sleepers, the far wooden frames, the violet glow at the end of the tunnel, the pink checkerboard patch and the cyan wireframe on the right wall. Same framing and canvas size.

## mine-props (salida `raw/mine-props/vN.png`) · **edición** de `apps/web-demo/public/assets/adventure/background/bg-mine.jpg`

Edit the attached mine tunnel. Keep ONLY these objects, exactly where they are and as they are drawn: the two stacked wooden crates labelled TODO with the pickaxe leaning on them (left), the grey PLACEHOLDER box (left, middle), the transparent cyan glass box with the rocks inside it (right), the yellow TODO sticky note pinned on the left, and the lantern hanging with its chain (top centre). Where a wooden post or beam covers part of an object, complete the hidden part of the object. Replace EVERYTHING else (rock walls, floor, rails, wooden posts and beams, the far tunnel, the violet glow, the checkerboard, the wireframe) with flat pure magenta #FF00FF so the objects can be cut out. Do not repaint, move or resize the objects. Same framing and canvas size.

## Notas para la revisión (Claude)

- `mine-base` se superpone a `bg-mine.jpg`: las paredes, el suelo, los raíles y el fondo del túnel deben casar (diferencia media baja fuera de los objetos quitados).
- `mine-props` se recorta con `chroma` y se trocea en código: cajas TODO con el pico, caja PLACEHOLDER, caja de cristal cian, nota TODO y farol con cadena. Cada uno con su línea de suelo (`baseZ`); la nota va sobre el poste izquierdo y el farol cuelga de la viga del segundo marco.
- Versiones oscuras: se derivan en código con `mine-dark.mjs`, como Q-043 y Q-044 (el farol, el violeta, la caja cian, el damero y la malla conservan su brillo).
