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
