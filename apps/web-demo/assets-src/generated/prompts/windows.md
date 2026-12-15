# windows — Vistas de las ventanas con parallax (Fase 20)

El owner (2026-12-15) quiere que **las ventanas tengan parallax**, cada una a su distancia, sin perder la sensación de profundidad. En la habitación (la única escena con ventanas a la calle y cámara que sigue a David) hay dos: la del escritorio y la del fondo del pasillo que se ve por la puerta abierta. Las dos dan al **mismo exterior al atardecer**, así que el exterior se pinta una vez, en dos capas (cielo y horizonte), y cada ventana lo enseña con su propio parallax.

Cuatro imágenes:

## room-window-plate (salida `raw/room-window-plate/vN.png`) · **edición** de `raw/bg-room/v2.png`

Edit the attached background. Change ONLY what is seen through the glass of the window on the left (the sunset sky, the pine trees and the town silhouettes behind the panes): replace it with flat pure magenta #FF00FF so it can be cut out. Keep the window frame, the cross-shaped mullions, the sill, the curtains and the hanging plant exactly as they are, in front of the magenta. Do not change anything else in the room. Same framing and canvas size.

## hallway-window-plate (salida `raw/hallway-window-plate/vN.png`) · **edición** de `raw/room-hallway/v1.png`

Edit the attached hallway. Change ONLY what is seen through the glass of the window at the far end (the purple and orange sky and the pine trees): replace it with flat pure magenta #FF00FF so it can be cut out. Keep the window frame, the mullions, the sill and the curtains exactly as they are, in front of the magenta. Do not change anything else. Same framing and canvas size.

## window-sky (salida `raw/window-sky/vN.png`) · generación, referencias `raw/bg-room/v2.png` y `raw/room-hallway/v1.png`

[Bloque de estilo de `style.md`, sin el párrafo de cámara]

The sky seen through the windows of the attached house at dusk, painted ALONE and WIDE: a sunset gradient from deep violet at the top to warm orange near the horizon, a low sun close to the horizon, a few banded pixel-art clouds lit from below. Sky ONLY: no ground, no trees, no buildings, no window frame. Very wide, 21:9 or the widest available, so it can slide behind small windows. Same palette and pixel size as the sunset already painted in the references' windows.

## window-skyline (salida `raw/window-skyline/vN.png`) · generación, referencias `raw/bg-room/v2.png` y `raw/bg-town/v3.png`

[Bloque de estilo de `style.md`, sin el párrafo de cámara]

The horizon seen from the windows of the attached house at dusk, painted ALONE and WIDE, on a flat pure magenta #FF00FF sky so it can be cut out: dark pine tree silhouettes and distant rooftops of the village with a few warm lit windows and chimneys (no mountains or hills: they are a separate layer), all backlit by the sunset (dark violet shapes with thin warm rim light). The shapes fill only the lower 45 % of the image; everything above them is flat magenta, with no gradient, glow or haze touching the magenta. Very wide, 21:9 or the widest available. Same palette and pixel size as the trees and silhouettes already painted in the references' windows. No window frame, no characters.

## Notas para la revisión (Claude)

- Los cristales se recortan con `postprocess.mjs chroma --rect` sobre el magenta (solo en la caja de cada ventana) y se publican como piezas PNG con transparencia; si el magenta sale sucio, con polígono en datos.
- El cielo va muy al fondo (casi no se mueve con la cámara) y el horizonte un poco más cerca: dos velocidades dentro de la misma ventana. La ventana del pasillo, más lejos, enseña el mismo exterior con menos recorrido.
- En `window-skyline`, el magenta debe ser plano para que el recorte no deje halo.

---

# Ampliación: exterior común en capas y atmósfera (ADR-0016)

El owner amplía el pedido: **toda puerta al exterior y todo lo lejano** va por capas, con efectos entre ellas (niebla, noche, luces de fuera). Las capas de arriba (cielo y horizonte) se completan con montañas, cielo de noche y emisivas, y con las placas de las otras vistas.

## window-mountains (salida `raw/window-mountains/vN.png`) · generación, referencias `raw/bg-town/v3.png` y `raw/window-skyline/v1.png` si ya existe

[Bloque de estilo de `style.md`, sin el párrafo de cámara]

Distant mountain ranges seen from the village at dusk, painted ALONE and WIDE, on a flat pure magenta #FF00FF sky so it can be cut out: two or three receding ridges of violet and dusky blue mountains, lighter and less contrasted the farther they are, with soft warm sunset light on the peaks. No trees in the foreground, no buildings, no sun, no clouds. The mountains fill only the lower 55 % of the image; everything above is flat magenta, with no haze touching the magenta. Very wide, 21:9 or the widest available. Same palette and pixel size as the mountains in the reference village.

## window-sky-night (salida `raw/window-sky-night/vN.png`) · **edición** de la variante aprobada de `raw/window-sky/`

Edit the attached sky to the same place at night: deep navy to dark violet gradient, a crescent moon, small crisp pixel stars, the same clouds now dark and lit faintly by the moon. Same framing, same canvas size, same horizon line; no sun.

## exterior-emissive (salidas `raw/window-skyline-emissive/vN.png`, `raw/window-sky-emissive/vN.png`) · **edición** de las variantes aprobadas

Same process as the light layers of Q-018..Q-027: for each attached image, a mask where only what glows by itself is kept (the lit windows and chimneys' glow of the village in the skyline; the sun and its halo in the sky; the moon and stars in the night sky) on pure black. Same framing and canvas size.

## engine-door-plate (salida `raw/engine-door-plate/vN.png`) · **edición** de `raw/bg-engine/v1.png`

Edit the attached engine room. Change ONLY what is seen through the open door on the left (the village houses and the dusk sky): replace it with flat pure magenta #FF00FF so it can be cut out. Keep the door frame, the yellow and black hazard stripes and everything inside the room exactly as they are. Same framing and canvas size.

## town-sky-plate (salida `raw/town-sky-plate/vN.png`) · **edición** de `raw/bg-town/v3.png`

Edit the attached village. Replace ONLY the far background with flat pure magenta #FF00FF so it can be cut out: the sky, the sun, the clouds, the distant mountains and the far forest line above the houses and behind the fences. Keep the houses, their chimneys and smoke, the pink checkerboard tree, the mine entrance with its rocks, the fences and gate, and everything on the ground exactly as they are. Same framing and canvas size.
