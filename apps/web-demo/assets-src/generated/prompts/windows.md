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

The horizon seen from the windows of the attached house at dusk, painted ALONE and WIDE, on a flat pure magenta #FF00FF sky so it can be cut out: dark pine tree silhouettes, distant rooftops of the village with a few warm lit windows and chimneys, low hills, all backlit by the sunset (dark violet shapes with thin warm rim light). The shapes fill only the lower 45 % of the image; everything above them is flat magenta, with no gradient, glow or haze touching the magenta. Very wide, 21:9 or the widest available. Same palette and pixel size as the trees and silhouettes already painted in the references' windows. No window frame, no characters.

## Notas para la revisión (Claude)

- Los cristales se recortan con `postprocess.mjs chroma --rect` sobre el magenta (solo en la caja de cada ventana) y se publican como piezas PNG con transparencia; si el magenta sale sucio, con polígono en datos.
- El cielo va muy al fondo (casi no se mueve con la cámara) y el horizonte un poco más cerca: dos velocidades dentro de la misma ventana. La ventana del pasillo, más lejos, enseña el mismo exterior con menos recorrido.
- En `window-skyline`, el magenta debe ser plano para que el recorte no deje halo.
