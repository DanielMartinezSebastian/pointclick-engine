# forest-night — Bosque nocturno con castillo al fondo (Fase 24)

Demo `/demos/night-forest`. Plan: `docs/phases/phase-24-night-forest-castle-demo/art-plan.md` (lista de capas, tamaños, qué deriva el código). **Este archivo es lo que Codex ejecuta.**

## Cómo se usa cada capa (léelo antes de generar)

El motor apila **planos** con parallax: cada capa se desplaza a una velocidad distinta cuando la cámara anda de lado, y la luz, la sombra, la niebla, la oscuridad y lo emisivo los añade **el motor, por código**. Por eso el arte NO debe llevar nada de eso pintado:

- Cada capa se pinta **bien iluminada y neutra** (como con una luz blanca suave de frente), exposición media, colores apagados pero legibles. Un script la oscurece luego a "noche" y el motor mezcla entre las dos según las luces. Si la pintas ya oscura no habrá nada que descubrir con la linterna.
- **Prohibido pintar**: sombras proyectadas, charcos de luz, halos o resplandores alrededor de farolas o ventanas, rayos de luz, niebla o bruma, reflejos de luna en el suelo. Las ventanas, el cristal de los faroles y la luna se dibujan como **superficies planas y brillantes, sin glow**: el script las detecta por color y el motor las hace brillar.
- Las capas con transparencia se entregan **sobre magenta plano #FF00FF** (sin degradados, sin antialias contra el magenta, sin sombra en el borde) para recortarlas. No uses magenta en el dibujo.
- **Lienzo ampliado**: la imagen se escala a un lienzo 16:9 mayor que la pantalla para tener margen de parallax. Compón lo importante en el **75 % central** (ancho y alto); el 12,5 % exterior de cada lado debe seguir con textura útil (más árboles, más suelo), sin elementos clave.
- Registro entre capas: no hace falta que casen píxel a píxel; se alinean después con `rect`. Sí importa que **la escala y el tono** sean coherentes (mismo grosor de contorno, mismo tamaño de píxel aparente).
- Escala de referencia: David mide 255 px de alto en un fotograma de 1080. Un tronco del plano cercano ≥ 120 px de ancho a 1920; una puerta del castillo, ~14 px de ancho (está lejísimos).

## Bloque nocturno (sustituye al bloque de estilo de Adventure; copiar tal cual en cada prompt)

> High-resolution pixel art in the style of a modernized 1990s point-and-click adventure game, matching the attached reference character sprite in pixel size, dark soft outline and banded (cel) shading. Crisp, regular pixels; no blur, no photographic gradients, no painterly brush strokes, no anti-aliased smudges. Mood: eerie gothic fairy-tale forest at night, abandoned, quiet. Palette: muted forest greens, wet bark browns, cold blue-grey stone, with only one sparse accent (small amber windows). Strong readable silhouettes at every depth; crooked, twisted trees; no cute or cartoon look.
>
> IMPORTANT, the artwork is one layer of a parallax stack and is lit by a game engine afterwards: paint it EVENLY and NEUTRALLY lit, as if by a soft white light from the front, medium exposure, full readable detail. Do NOT paint cast shadows, pools of light, glow halos around lamps or windows, light rays, fog, mist or moon reflections. Windows, lantern glass and the moon are flat bright surfaces with no glow around them.
>
> No characters or people, no animals in the foreground, no floating wisps, smoke or ghost shapes (the engine adds those), no text, no watermark, no signature, no UI. 16:9 landscape. Compose the important content in the central 75% of the image and continue the scene with usable texture in the outer margin.

Referencias en todas las llamadas: `apps/web-demo/public/assets/sprites/david/david_idle.png` (solo escala y trazo). Cuando estén aprobadas `forest-castle` y `forest-main`, añade `raw/forest-castle/vN.png` y `raw/forest-main/vN.png` **como referencia de paleta y trazo, no de composición** ("match palette, outline and pixel size; do not copy the layout").

## forest-sky · opaco (sin magenta)

The night sky only, no ground, no trees, no horizon objects. Deep indigo at the top turning to dark teal near the bottom edge. One large pale moon as a flat disc with soft banded craters, upper right (centre of the disc at about 72% across, 22% down, diameter about 9% of the image width), no glow. Sparse small stars in clusters, a few thin horizontal cloud bands in banded pixel shading, one of them crossing the moon's lower edge. Keep the bottom 35% calm and dark (other layers cover it).

## forest-castle · sobre magenta

A distant gothic castle on a rocky crag, seen from far away, frontal view. The castle sits at about 60% across, about 22% of the image width and 30% of its height: a tall keep, two slim towers with pointed roofs, one broken leaning tower, crenellated walls, a gatehouse with a dark arch, a ruined stone bridge on the left. 14 to 18 small windows as flat plain amber squares (no glow, no light on the walls). Behind it, low dark mountain ridges left and right in cold blue-grey. In front of the crag, a band of far black-green pine tops. Fill EVERYTHING below the pine tops, down to the bottom edge, with a flat very dark forest mass (opaque, no detail). Everything ABOVE the mountains and castle outline (the sky) is flat pure magenta #FF00FF.

## forest-far-trees · sobre magenta

(REPETICIÓN F-049: la primera tanda dibujó árboles grandes y suelo; aquí NO hay suelo, ni camino, ni rocas, ni matorral, ni árboles marrones grandes. Solo siluetas.) ONLY a horizontal band of far-away black-teal pine and dead-tree SILHOUETTES, each tree small (at most 35% of the image height), no brown bark, no ground, no path, no rocks, no bushes, no castle. A distant tree line as two overlapping rows of silhouetted pines and a few dead trees, desaturated blue-teal, low contrast, little detail (they are far away). Trunks run down to the bottom edge. At least 40% of the image must be magenta (open gaps), and keep one wide open corridor between 50% and 68% across so the castle can show through. Top and sky: flat magenta #FF00FF.

## forest-mid-a · sobre magenta

Middle-distance gnarled trees: twisted trunks leaning outwards at the left and right edges, hanging moss, dead branches reaching across the top, a few thin saplings. About 45% of the image is magenta gaps; keep an open gap between 30% and 48% across. Trunk bases end at a straight horizontal cut at 82% of the image height (the ground layers cover it). Everything else: flat magenta #FF00FF.

## forest-mid-b · sobre magenta

Closer, heavier trees: four to six thick trunks (each at least 7% of the image width) with exposed roots, a fallen log, ferns and low bushes at the base, a few broken branches. About 55% magenta gaps; keep a gap between 52% and 66% across. Trunk bases end at a straight horizontal cut at 88% of the image height. Everything else: flat magenta #FF00FF.

## forest-ground-far · sobre magenta

The far ground slope: a dirt path winding up and away to the horizon, small rocks, grass tufts, dead leaves, dark undergrowth at both sides. The path narrows with distance (strong perspective, high camera angle). The ground fills the image from about 45% down to 72% of its height, with a straight bottom edge at 72% and an irregular, bushy top edge. Everything above the top edge and below 72%: flat magenta #FF00FF.

## forest-ground-mid · sobre magenta

The middle ground: the dirt path forks in two (one branch continues up and away, the other bends off to the left), mushrooms, rocks, roots crossing the path, patches of dead leaves and moss. Straight bottom edge at 86% of the height, irregular top edge at about 55%. Everything above and below: flat magenta #FF00FF.

## forest-main · sobre magenta

The playable ground, near camera, high angle. A wide worn dirt path crosses the whole image horizontally between 70% and 92% of the height, flat and clear (only small pebbles on it; the character will walk here). Grass, roots, leaf litter and stones at both sides, an old wooden signpost with blank boards at the left (about 15% across, no text), a broken wooden fence segment at the right, a small mossy stone shrine with a bare niche at 78% across. The ground runs to the bottom edge. Everything above the ground's irregular top edge (about 60%): flat magenta #FF00FF.

## forest-trunks-near · sobre magenta

Two or three huge near trunks, very large and dark, at the left edge and at the right edge only (the centre 50% is magenta), roots spreading on the ground, bark with deep vertical grooves, one low broken branch. Trunks run off the top edge. Bases end at a straight cut at 100% (bottom edge). Everything else: flat magenta #FF00FF.

## forest-foreground · sobre magenta

Very close thin foreground elements, sparse: fern fronds rising from the bottom corners, a few bare branches hanging from the top edge, thin vines. Mostly at the edges; the centre 60% stays magenta. Drawn large and simple, dark. Everything else: flat magenta #FF00FF.

## forest-foreground-close · sobre magenta

(REPETICIÓN F-057: la primera tanda puso un bosquecillo en el centro; aquí el centro es SOLO magenta, sin árboles, sin matorral, sin suelo; únicamente hojas grandes casi negras pegadas a tres esquinas.) Extremely close, out-of-focus foreground: two or three big leaf clumps or branch ends at the bottom-left, bottom-right and top-right corners only, near-black with tiny lighter edges, soft large shapes, no fine detail. The centre 70% stays magenta. Everything else: flat magenta #FF00FF.

## forest-props · sobre magenta (hoja de objetos)

A sprite sheet of six separate objects on flat magenta #FF00FF with wide gaps between them, each fully visible, same pixel size as David's sprite (objects about 150 to 250 px tall at 1080p scale), three-quarter view from slightly above: 1) a wrought-iron lamp post with a plain unlit lantern (the glass is flat pale yellow, no glow), 2) a wooden stake with a hanging iron lantern, 3) a weathered stone grave marker with a cracked cross, 4) a stack of three moss-covered stones with a rusty sword stuck in them, 5) a handheld iron lantern with a ring handle (the item the character carries, glass flat pale yellow), 6) a small wooden crate with a rope. No text. Isolated objects only: no ground, no shadow.

## Lecciones de la primera tanda (F-047/048/054)

- El modelo añade árboles y arbustos por su cuenta. En las capas de **suelo** (ground-far, ground-mid) y en **props**: *nothing standing above the ground's top edge: no trees, no tall bushes, no dead trunks; only ground, low grass, rocks and the path*. En forest-castle: *no large foreground trees or roots at the image edges; only the castle, mountains and far pines*.
- Las volutas verdes salían de "pale green wisps" en la paleta (ya quitado): las luciérnagas las pone el motor.
- Magenta real devuelto: ~#FD02FB, no #FF00FF exacto. Es aceptable: el script usa tolerancia (R>0.78, G<0.28, B>0.78).
- Banda del camino jugable: el modelo no la deja 100 % limpia; se acepta con piedras pequeñas y se resuelve con `walkable`.

## Notas para la revisión (Claude)

- Aceptar solo si: magenta plano (sin franjas ni sombras en el borde), nada de glow/niebla/rayos pintados, tamaño de píxel coherente con David, huecos y corredores donde se piden.
- La alineación fina (el castillo asoma por el corredor al caminar) se arregla con `rect` en la tarea 03, no regenerando.
- Si el modelo pinta niebla o glow pese al prompt: repetir con "REMOVE all fog and glow" como **edición** de la variante, no de cero.

## forest-main-escala · sobre magenta (F-059)

Same layer as forest-main (use the attached `forest-main/v1` as the composition and palette reference: same wide horizontal dirt path between 70% and 92% of the height, same ground running to the bottom edge, same magenta above the irregular top edge at about 60%), but every object is MUCH SMALLER, at human scale: the character reference (David) is 255 px tall in a 1080 px frame, which is about 24% of the image height. The wooden signpost must be only about 1.3 times his height (about 30% of the image height, thin post, two small blank boards), at the left (about 15% across). The broken wooden fence is knee to waist high (about 8% of the image height), at the right. The small mossy stone shrine with a bare niche is only about 1.5 times his height (about 35% of the image height) and about 9% of the image width, at 78% across. Rocks, roots and grass tufts are proportionally small too. More empty, clear path. No tall bushes or trees above the ground edge. Everything above the ground's top edge: flat magenta #FF00FF.
