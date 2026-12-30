# The Last Light: title screen pieces

For the new title of `/demos/last-light`: the robot's head in the foreground, the dark sea with rocks behind, rain, and the menu on the right. The pieces below
are the frames of that menu, so that it looks painted by the same hand as the rooms and not a flat rectangle. Every piece: on flat magenta (#ff00ff), nothing else magenta or pink
in it, no gradients or shadows on the magenta, crisp hand-painted edges, no text unless asked. They are shown at some 300 x 46 px in a 1280 x 720 screen, so keep shapes big and simple.

## Style block (copy whole)

> Interface piece for a short, tender point-and-click adventure about a small robot in an old lighthouse on a stormy night. Flat hand-painted look with crisp edges and big simple shapes,
> the same as the backgrounds of the game: deep teal and ink-blue night (#0f1d2e, #1d3a4c, #2f5f6b), weathered cream stone (#8f9a94, #c9c2a5), dark walnut and rust (#3b2a2c, #7a4634)
> and small touches of brass (#b98a4a). Worn metal and wood, like a lighthouse keeper's fittings: riveted brass corners, a little rust, a hairline of cold light on the top edge.
> Frontal and flat, no perspective, no photographic gloss, no 3D bevel. No characters, no robots, no animals. No watermark, no signature.

## button (three states, three images)

> A wide horizontal menu button, 6.5 times wider than it is tall, with a plain empty middle where text will go (no text). Riveted brass corners and a thin worn frame.
> State by state: `normal` is dark teal metal with a cream hairline on the top edge; `focus` is the same button with the middle lit warm brass (#b98a4a to #d9b56a) and the frame
> brighter, as if a lamp shone on it; `pressed` is the same button darker and slightly sunk, the hairline gone. Same shape, size and position in the three images, so that they can swap.
> Whole button visible with a margin of magenta around it. Landscape.

## panel

> A tall vertical menu panel, empty inside, for the right side of the screen: dark teal-black metal and wood, a thin worn brass frame, riveted corners, a darker inner field where buttons go.
> It must stay readable if it is stretched, so keep the corners and edges decorated and the middle plain. Whole panel visible with a margin of magenta.

## slider-thumb

> A small round or squarish knob for a slider, brass with a dark teal ring and a rivet in the middle, about as tall as the button. Same worn look. Whole piece with a magenta margin. Square image.

## toggle (two states, two images)

> A small switch for on and off, same size and place in both: `off` is a dark teal metal lever turned down with a dull brass cap and no light; `on` is the lever up with a warm brass cap and a tiny
> lit lamp (#ffd27a) beside it. Whole piece with a magenta margin. Landscape, about twice as wide as tall.

## lettering

> The title as painted lettering, centred, in two versions (two images): `es` reads exactly «La última luz» and `en` reads exactly «The Last Light».
> Warm cream and brass letters (#f1e4bd, #b98a4a) with a dark ink-blue edge, a little weathered, like old paint on a lighthouse plate. One line, wide. Spelled exactly as given, with the accent.
