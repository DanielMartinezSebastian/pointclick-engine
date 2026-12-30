# The Last Light: backgrounds

Three rooms of `/demos/last-light`. The pictures are not the final art: `/lab/pixel-character` turns them into 320 x 180 pixel art, so they need large shapes and clear
values, not fine detail. Every prompt is the style block followed by the section of the room. Two variants of each, landscape 16:9, opaque, without references.
Output: `raw/last-light/<id>/v1.png` and `v2.png`.

## Style block (copy whole)

> Background painting for a short, tender point-and-click adventure about a small robot in an old lighthouse on a stormy night. It will be reduced to 320 by 180 pixels, so build it from big simple shapes with strong silhouettes and flat, clearly separated tones: nothing important thinner than one hundredth of the picture width, no texture noise, no grain, no hatching. Clean hand-painted animation background look, crisp edges, no blur, no depth-of-field.
>
> Palette: deep teal and ink-blue night (#0f1d2e, #1d3a4c, #2f5f6b), weathered cream stone (#8f9a94, #c9c2a5), dark walnut and rust (#3b2a2c, #7a4634), and small touches of brass (#b98a4a). Cold moonlight from the upper left. Everything electric is switched off: no lit lamps, no lit bulbs, no glowing screens, no light beams.
>
> Camera: fixed, frontal, from slightly above, like a classic adventure game room; no tilted horizon, no fisheye. The floor where the hero walks is a wide, empty, evenly lit band at the bottom of the picture. The hero is about a quarter of the picture height; doors are a third of it.
>
> No people, no animals, no robots, no vehicles, no boats. No text, letters, numbers, signature, watermark, frame or interface.

## pier

> A long wooden pier seen from the side, crossing the whole picture from left to right. Its deck is a wide horizontal band of broad planks between 68 and 90 percent of the picture height, with thick posts going down into black water below it. The planks are missing between 50 and 60 percent of the picture width: a clean gap through the whole deck, with broken ends on both sides and dark water underneath. The deck on both sides of the gap is empty. At the far right, the pier meets a rocky islet with the round cream-stone base of a lighthouse, which goes up and out of the picture; it has a heavy closed arched iron door, rusty, between 83 and 92 percent of the width, whose threshold is at the level of the deck, at 70 percent of the height. Behind, an open sea with long low waves up to a flat horizon at 45 percent of the height, a big pale moon half covered by torn storm clouds at the upper left, and black jagged rocks sticking out of the sea in the middle distance between 35 and 60 percent of the width. The upper centre of the sky is calm and simple.

## engine-room

> The round ground floor of the lighthouse: curved cream-stone walls, dark wooden beams on the ceiling and a floor of large worn flagstones from 66 percent of the picture height down to the bottom edge, empty. At the far left, between 4 and 13 percent of the width, the arched doorway to the outside, open, with night blue beyond. Against the wall, between 24 and 47 percent of the width, a big old electric generator of dark green cast iron with a large flywheel and copper pipes, switched off, standing on the floor. On the wall, between 54 and 61 percent of the width and 33 and 50 percent of the height, an open metal fuse box with one empty round socket and a thick cable that goes to the generator. Between 66 and 78 percent of the width, a sturdy plain wooden table against the wall, with nothing on it: its top is at 55 percent of the height. At the far right, between 84 and 97 percent of the width, an iron spiral staircase going up through the ceiling. A small round window above the table lets a shaft-free patch of moonlight in.

## lantern-room

> The lantern room at the top of the lighthouse: a round glass room at night, with tall window panes in thin dark iron frames all around, a low cream-stone wall under them and a domed iron ceiling. Through the glass, a dark sea with a flat horizon at 42 percent of the picture height, storm clouds opening, and black jagged rocks at the lower left. The sea to the right of the centre is empty and simple. In the middle of the room, between 38 and 60 percent of the width, a great Fresnel lens taller than a person, with concentric glass prisms like a beehive in a brass frame, switched off, on a round brass pedestal that stands on the floor at 72 percent of the height. Next to it, between 65 and 71 percent of the width, a waist-high brass control box with one big lever, standing on the floor. At the left, between 7 and 18 percent of the width, the opening in the floor with the iron handrail of the spiral staircase that comes up. The floor is dark riveted metal, from 70 percent of the height to the bottom edge, empty in front of the lens from side to side.

# The Last Light: layers for the parallax

Made from the approved paintings (`raw/last-light/pier/v1.png`, `engine-room/v1.png`, `lantern-room/v1.png`). One variant of each. The magenta is `#ff00ff`, flat, without
gradients or shadows on it; no other thing in the picture is magenta or pink. Same style block as above for the new ones. Landscape 16:9.

## Edits: the same picture, pixel for pixel in the same place, with something replaced by flat magenta

- `pier-front` (edit of the pier): replace the whole sky, clouds, moon, sea and distant rocks, also what is seen through the gap and under the deck, with flat magenta. The pier, its posts, the lighthouse and the rocky islet at the right stay exactly as they are.
- `engine-front` (edit of the engine room): replace what is seen through the open doorway and through the panes of the round window with flat magenta. Everything else stays exactly as it is, also the cross bars of the window.
- `lantern-front` (edit of the lantern room): replace what is seen through all the glass panes (sky, moon, clouds, sea, rocks) with flat magenta. Iron bars, roof, wall, lens, control box, stairs and floor stay exactly as they are.
- `pier-far` (edit of the pier): remove the pier, the posts, the lighthouse, the islet, the rocks and every cloud. Only a clear night sky with its big pale moon in the same place, and the open sea with its long low waves from the same horizon down to the bottom edge.

## New: loose pieces on flat magenta

- `clouds`: five long, torn storm clouds seen from the side, one below another with plenty of magenta between them, each one between 50 and 80 percent of the picture width, flat teal and ink-blue tones with a pale edge lit by the moon from the upper left. Nothing else.
- `sea-rocks`: three groups of black jagged rocks sticking out of the sea, with a thin line of pale foam at their base, side by side with plenty of magenta between them. Flat bottom edge. Nothing else.
- `near-pier`: four things for the foreground, very dark, almost silhouettes with a thin cold rim light from the upper left, side by side without touching: a thick mooring post with rope wound around it, a heap of jagged wet rocks with a few blades of grass, a hanging fishing net with two glass floats, a tilted post with a chain.
- `near-inside`: four things for the foreground, very dark, almost silhouettes with a thin warm rim light, side by side without touching: a thick vertical pipe with a big valve wheel, two hanging chains with a hook, the back of an old wooden chair with a coat, a brass telescope on its tripod.

# The Last Light: the fuse box, from close by

`fuse-box`, two variants; `v1` is the one in use. The style block of above, with two references: the painting of the engine room and an enlarged piece of it.

> The same fuse box of the reference, seen from very close and straight from the front, filling most of the picture: a dark teal cast-iron box set on the cream-stone wall. The open inside of the box is a big dark rectangle between 27 and 67 percent of the picture width and between 10 and 84 percent of its height, with a thick bevelled metal frame around it. Its open door, on hinges, is seen in perspective on the right, between 70 and 90 percent of the width, with its small brass latch. In the middle of the dark inside there is one big round cream ceramic base, its centre at 47 percent of the width and 46 percent of the height and its diameter 38 percent of the picture height. On the ceramic base there are two brass spring clips, one at its left and one at its right, at the same height, each one shaped like a small open U seen from the front, clearly EMPTY: the space between them, where a glass cartridge fuse would lie horizontally, shows only the bare ceramic. Two thick cloth-covered wires, one rust-coloured and one teal, go from the clips down to a brass gland at the bottom of the box. A round-headed screw in each corner of the inside. Large cream stones of the wall around the box. No fuse, no hands, no text, letters, numbers, labels, warning signs, signature or watermark.

# The Last Light: the fuse box, closed

Two edits, `fuse-box-closed/v1.png` (of `fuse-box/v1.png`) and `fuse-box-closed/room.png` (of a piece of the engine room, enlarged).

> What to change in both, and nothing else: the metal door of the fuse box is now CLOSED. The door that was open towards the right is gone from the right side, and the cream-stone wall with its grout, in the same flat style and colours, continues there without any shadow of the open door. The closed door is a flat dark teal cast-iron panel, seen exactly from the front, that covers the whole front of the box: exactly the same outer rectangle as the metal frame of the box in the original (in edit 1, from 23.5 to 71 percent of the width and from 3 to 89 percent of the height). It has a slightly raised border and a recessed rectangular centre, a rivet in each corner, two or three patches of rust, two hinges at its RIGHT edge in the same places as the hinges of the original, and a small brass latch with a keyhole at the middle of its LEFT edge. Nothing of the inside of the box is visible.
>
> Everything else stays pixel for pixel in the same place: the box position and size, the cable and its brass gland coming out below, the stones at the left, above and below, the light and the palette. Same clean flat hand-painted style with crisp edges, no texture noise, no blur. No text, letters, numbers, symbols, labels, warning signs, signature or watermark.

# The Last Light: through the door

`doorway`, two variants, portrait 2:3; `v1` is the one in use.

> What is seen outside through the open arched doorway of an old lighthouse on a stormy night, as a loose piece for a point-and-click adventure: the same wooden pier of the reference, seen from the doorstep and going straight away from the viewer, with everything that is not the pier replaced by flat magenta. It will be reduced to about 90 by 136 pixels, so build it from few, big, simple shapes with strong silhouettes and flat, clearly separated tones: nothing important thinner than one thirtieth of the picture width, no texture noise, no grain, no hatching. Clean hand-painted animation background look, crisp edges, no blur.
>
> The deck starts at the bottom edge, as wide as the whole picture, and recedes in clear one-point perspective towards a vanishing point at the middle of the width and 55 percent of the height; it ends, broken, at 66 percent of the height, where its far end is about 30 percent of the picture width. Broad wet planks lie across it, each one a single flat tone with a thin dark joint, darker the further away. At the left edge of the deck, two thick mooring posts, the near one big, with a coil of rope around it, its top at 60 percent of the height, and the far one small. At the right edge, a tall thin crooked wooden lamp post, whose lamp is off, that goes up to 22 percent of the height, and at its foot a small stack of two crates. Palette: dark walnut and rust (#3b2a2c, #5a3a30, #7a4634), ink-blue shadows (#0f1d2e, #1d3a4c), thin cold moonlight edges (#8fb0bc) coming from the upper left. Gloomy and dark.
>
> Everything else, the sky, the sea, whatever is at both sides and above the deck, is one flat pure magenta #ff00ff, without gradients, shadows or water on it. No frame, no walls, no door, no people, no boats, no text, signature or watermark.

## The way up into the lantern room

An edit of `lantern-room/v3.png`; `lantern-room-hatch/v2.png` is the one in use, and only its corner (`EDITED` in the script).

```text
Use the imagegen skill (built-in image_gen mode, editing) to make ONE edit of an existing painting, in two variants. Do not touch any other file of the repository, do not run builds or tests, do not commit.

Input: apps/web-demo/assets-src/generated/raw/last-light/lantern-room/v3.png. Save as apps/web-demo/assets-src/generated/raw/last-light/lantern-room-hatch/v1.png and v2.png, same size and framing (1672 x 941).

Same clean, flat, hand-painted animation background style as the input: big simple shapes, flat clearly separated tones, crisp edges, no blur, no texture noise, no black outlines. It will be reduced to 352 by 198 pixels, so every detail has to be a clear shape at least 5 pixels thick.

Only one thing changes: the opening in the floor with its round railing, at the left, between 3 and 25 percent of the picture width and between 58 and 90 percent of its height, disappears, and a well built stairwell takes its place:
- A long rectangular opening in the riveted metal floor, parallel to the picture, seen from slightly above, with a thick worn brass and iron rim all around. Its front edge is a straight horizontal line at 84 percent of the height, from 5 to 24 percent of the width; its back edge is parallel, at 74 percent of the height.
- Inside it, a straight iron staircase that climbs from left to right: five broad steps with pale worn treads, clearly told apart, each one higher than the one at its left. The lowest ones, at the left, are lost in the dark of the well; the highest one, at the right end, is level with the floor and meets it at 24 percent of the width, so that whoever comes up walks out to the right onto the floor. A faint warm light comes from below at the left.
- A sturdy iron railing with a round handrail and few thick posts, only along the BACK edge of the opening and around its LEFT end. Nothing at the front and nothing at the right end: they are completely free, so that a small character can be seen whole while climbing and can walk out to the right.
Around it, the riveted dark floor and the low cream-stone wall go on naturally where the old railing was.

Everything else, the lens, the telegraph and its cable, the wall, the windows, the iron frames, the sea, the rocks and the sky, stays pixel for pixel exactly as it is. No people, no text, letters or numbers, no signature or watermark.
```

## Worn pier, stairs that can be climbed, and the telegraph

Edits of `v1`, kept as `v3`; of the two rooms only the corners in `EDITED` are used.

```text
Use the imagegen skill (built-in image_gen mode, editing) to make THREE edits of existing paintings. Do not touch any other file of the repository, do not run builds or tests, do not commit. All of them keep the size and the framing of their input (1672 x 941) and its clean, flat, hand-painted animation background style: big simple shapes, flat clearly separated tones, crisp edges, no blur, no photographic texture, no grain, no black outlines around things. They will be reduced to 384 by 216 pixels, so every detail has to be a clear shape at least 5 pixels thick in the painting. Palette of the originals: deep teal and ink-blue night, weathered cream stone, dark walnut and rust, small touches of brass. No people, no text, letters or numbers, no signature or watermark. What is not named stays pixel for pixel in the same place.

Edit 1. Input: apps/web-demo/assets-src/generated/raw/last-light/pier/v1.png. Save as apps/web-demo/assets-src/generated/raw/last-light/pier/v3.png.
Add detail to two things without changing their outline, size or position: (a) the wooden deck of the pier: each plank gets its own slightly different tone, a few long cracks and knots, iron nails in pairs at the beams, two planks patched with a paler newer board, wet dark patches, small puddles with a cold reflection of the moon, a bit of moss at the edge and a short coil of old rope lying flat; the front edge beam and the posts under it get worn grain, iron brackets and barnacles near the water. (b) the wall of the lighthouse around the iron door: more varied stones with chipped edges, some cracks, damp streaks running down from the ledge, moss in the lower joints, two rusty iron rings and a small dead ivy climbing at one side. The door itself, the gap in the deck with its broken ends, the sky, the sea and the rocks stay exactly as they are.

Edit 2. Input: apps/web-demo/assets-src/generated/raw/last-light/engine-room/v1.png. Save as apps/web-demo/assets-src/generated/raw/last-light/engine-room/v3.png.
Only the iron spiral staircase at the far right, between 82 and 100 percent of the picture width, is redrawn, in the same place and with the same dark teal cast iron: now it is clearly a staircase that can be climbed. Its first three broad steps come out of the central column towards the viewer and to the left, wide, one above another, seen from slightly above, with lighter worn treads, the lowest one resting on the floor at 76 percent of the height with its left end at 84 percent of the width; nothing, no railing or post, stands before them, so that a small character standing on the floor can walk onto them from the left. From there the steps wind up behind the central column and out through a round opening in the wooden ceiling, through which a bit of cold night light comes in. A simple curved handrail with a few thick bars only on the outer side, starting at the third step. Behind it, the same cream-stone wall. Everything else, the generator, the flywheel, the pipes, the fuse box, the table, the window, the door and the floor, stays exactly as it is.

Edit 3. Input: apps/web-demo/assets-src/generated/raw/last-light/lantern-room/v1.png. Save as apps/web-demo/assets-src/generated/raw/last-light/lantern-room/v3.png.
The control box with its lever, between 65 and 72 percent of the width, disappears completely. In its place, standing on the floor at the same spot (its foot centred at 70 percent of the width and 78 percent of the height), there is an old brass ship's telegraph, not tall: a round flared foot, a fluted brass column, and on top a big round drum seen from the front, like a clock, with a thick brass rim, a dark teal dial divided in five plain wedges (two rust red, one cream, two pale green) without letters, and a small brass hub in its very centre. The centre of the dial is at 70 percent of the width and 56 percent of the height, and its diameter is 12 percent of the picture height. The whole telegraph goes from 49 to 78 percent of the height. It has NO handle: the hub is bare. A thick cloth-covered cable goes from its foot to the pedestal of the great lens. Where the old box was, the low cream-stone wall, the window frame, the dark sea and the floor go on naturally. The lens, the hatch with its railing, the windows, the sea and the rocks stay exactly as they are.
```

## Radio, stool and the handle of the telegraph

```text
Use the imagegen skill (built-in image_gen mode) to make THREE loose props, one picture each. Do not touch any other file of the repository, do not run builds or tests, do not commit.

Look first at apps/web-demo/assets-src/generated/raw/last-light/engine-room/v1.png and apps/web-demo/assets-src/generated/raw/last-light/lantern-room/v1.png: the props have to look as if they had been painted in those rooms by the same hand, with the same light (cold moonlight from the upper left) and the same palette (deep teal, dark walnut and rust, weathered cream, small touches of dull brass; nothing bright).

Style for all of them: clean, flat, hand-painted animation background look, big simple shapes, two or three flat tones for each material, soft coloured edges. NO black or dark outlines around the object or its parts: it is told apart by its tones only. No texture noise, no blur, no cast shadow on the ground. Each object is alone, centred, whole, on a flat pure magenta #ff00ff background without gradients or shadows. No text, letters or numbers, no signature or watermark.

1. Save as apps/web-demo/assets-src/generated/raw/last-light/radio/v1.png, landscape 4:3, the object filling 85 percent of the width. An old ship's radio set for a lighthouse table, seen from the front and very slightly from above. A single wide, low cabinet of dark walnut with rounded upper corners, a dark teal metal front with, from left to right, a big round loudspeaker with horizontal slats, a round pale dial like a small moon, and three brass knobs in a row under it; on its right side, hanging from a hook, a chunky microphone with a thick coiled cable. A short thick aerial at the back left. It will be reduced to 56 by 44 pixels: nothing thinner than one twentieth of its width.

2. Save as apps/web-demo/assets-src/generated/raw/last-light/stool/v1.png, square, the object filling 80 percent of the height. A sturdy, low, chunky three-legged stool of dark walnut, seen from slightly above: a thick round seat, worn and paler in the middle, and three THICK splayed legs, each one at least one seventh of the width of the seat, joined by one thick crossbar. It will be reduced to 28 by 26 pixels, so it has to be bold and simple.

3. Save as apps/web-demo/assets-src/generated/raw/last-light/telegraph-handle/v1.png, square. The handle of a brass ship's telegraph, seen exactly from the front, standing upright and symmetrical: a round brass hub at its lower end, whose centre is exactly at the middle of the picture (50 percent, 50 percent), a flat brass arm that goes straight up from it and widens a little, and at its top a thick turned grip of dark red wood with a brass cap. From the centre of the hub to the top of the grip it measures 40 percent of the picture height. Under the hub, only a short pointed brass tail, 8 percent of the height long.
```

## Railings, telescope, desk and bell

Only the bell is in the game; the railing of the hatch is made by the script with the pixels of the painted one.

```text
Use the imagegen skill (built-in image_gen mode) to make FIVE loose props, one picture each. Do not touch any other file of the repository, do not run builds or tests, do not commit.

Look first at apps/web-demo/assets-src/generated/raw/last-light/lantern-room-hatch/v2.png (the top room of a lighthouse, with a stairwell at the left) and apps/web-demo/assets-src/generated/raw/last-light/engine-room/v3.png (the room below, with a spiral staircase at the right): the props have to look as if they had been painted in those rooms by the same hand, with the same light (cold moonlight from the upper left) and the same palette: dark plum iron, dull brass, dark walnut, weathered cream, deep teal. Nothing bright.

Style for all of them: clean, flat, hand-painted animation background look, big simple shapes, two or three flat tones for each material. NO black outlines: things are told apart by their tones only. No texture noise, no blur, no cast shadow. Each object is alone, centred, whole, on a flat pure magenta #ff00ff background, which is also seen through every hole. No text, letters or numbers, no signature or watermark.

1. Save as apps/web-demo/assets-src/generated/raw/last-light/hatch-rail/v1.png, landscape 3:2, the object filling 90 percent of the width. The FRONT railing of the stairwell of lantern-room-hatch/v2.png, that matches the one it has at its back: the same dark plum iron, the same thick round handrail and the same round posts with brass feet. Seen exactly from the front: one straight horizontal handrail, with its right end curving down into a sturdy post with a brass ball on top, four thick vertical posts evenly spaced, and nothing between them but magenta. It is 3 times as wide as it is tall. It will be reduced to 56 by 20 pixels: posts at least one twentieth of its width.

2. Save as apps/web-demo/assets-src/generated/raw/last-light/stair-rail/v1.png, square, the object filling 88 percent of the height. The handrail of the first steps of the spiral staircase of engine-room/v3.png, in its same dark teal cast iron with paler worn edges: a sturdy newel post with a round brass ball on top at the lower left, from which one thick handrail climbs in a smooth curve to the upper right, held by three thick bars that get shorter at the bottom following the slope of the steps. Nothing but magenta between the bars. It will be reduced to 40 by 48 pixels.

3. Save as apps/web-demo/assets-src/generated/raw/last-light/telescope/v1.png, square, the object filling 88 percent of the height. An old brass telescope of a lighthouse keeper on a sturdy walnut tripod with brass joints, seen from the side: the tube points to the upper right, with its eyepiece at the lower left. Thick tube, thick legs. It will be reduced to 44 by 50 pixels.

4. Save as apps/web-demo/assets-src/generated/raw/last-light/keeper-desk/v1.png, landscape 4:3, the object filling 85 percent of the width. The small standing desk of the keeper: a low walnut cabinet with two doors and brass knobs, and on it an open logbook with cream blank pages, a brass oil lamp that is out, and a rolled up sea chart. Seen from the front and very slightly from above. It will be reduced to 44 by 38 pixels.

5. Save as apps/web-demo/assets-src/generated/raw/last-light/bell/v1.png, square, the object filling 85 percent of the height. A ship's brass bell hanging from a wrought iron bracket with a scroll, with a short thick rope under it; the bracket hangs from above. It will be reduced to 22 by 30 pixels, so it has to be bold and simple.
```

## The lantern room without its great lens

Edits of `lantern-room/v3`. The first one is the base of the room now (`BASE` in the script), with the hatch of `lantern-room-hatch/v2`; the lamp and its cage are models of the script.

```text
Use the imagegen skill (built-in image_gen mode, editing) to make TWO edits of an existing painting. Do not touch any other file of the repository, do not run builds or tests, do not commit. They keep the size and the framing of the input (1672 x 941) and its clean, flat, hand-painted animation background style: big simple shapes, flat clearly separated tones, crisp edges, no blur, no photographic texture, no grain, no black outlines. They will be reduced to 352 by 198 pixels, so every detail has to be a clear shape at least 5 pixels thick in the painting. Palette of the original: deep teal and ink-blue night, weathered cream stone, dark plum iron, dull brass. No people, no text, letters or numbers, no signature or watermark. What is not named stays pixel for pixel in the same place.

Edit 1. Input: apps/web-demo/assets-src/generated/raw/last-light/lantern-room/v3.png. Save as apps/web-demo/assets-src/generated/raw/last-light/lantern-room-open/v1.png.
The great egg-shaped glass lens, with its brass ribs, its brass cap and the rod that hangs from the ceiling, disappears completely. What was hidden behind it is now seen and goes on naturally: the tall window panes with their thin dark iron frames, the night sea with its flat horizon and the sky, and the low cream-stone wall under them, whole from side to side, with the same stones as next to it. Under the place of the lens, its brass pedestal stays, at the same spot, with the same width and the same foot, but it now ends in a flat round brass turntable seen slightly from above, wide and thin, empty, with its top at 63 percent of the picture height: a clean ellipse with a thick rim and a ring of big round bolts. Nothing stands on it. The cable that goes from it to the telegraph stays. The room is dark: there is no lamp lit and no light comes from the pedestal.

Edit 2. Input: the picture of edit 1. Save as apps/web-demo/assets-src/generated/raw/last-light/lantern-front-open/v1.png.
Replace everything that is seen through all the glass panes (sky, moon, clouds, sea, rocks) with flat pure magenta #ff00ff, without gradients. The iron frames, the ceiling, the stone wall, the pedestal, the telegraph, the stairwell and the floor stay exactly as they are, pixel for pixel in the same place as in edit 1.

When you are done, look at both pictures once at 352 x 198 and say in three lines whether the frames of the windows are straight and continuous where the lens was, and whether the two pictures match.
```
