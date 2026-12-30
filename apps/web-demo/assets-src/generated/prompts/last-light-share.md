# The Last Light: share image and top-bar buttons

Two jobs for `/demos/last-light`. Same hand as the rooms and the menu kit (see `last-light-title-ui.md`: reuse its **Style block** word for word, and look at
`raw/last-light-title-ui/button-normal/v1.png` and `panel/v1.png` for the brass and teal).

## share (the OpenGraph image, 1200 x 630)

> Wide cover picture of a short, tender point-and-click adventure: on a stormy night, a small robot's head with a warm lamp-lit side (brass gold) and a cold teal side, rising from a dark
> sea at the lower left, wet rocks around, slanting rain, a far lighthouse beam crossing the sky, a thin line of mist on the horizon. Calm, a bit melancholic. Leave the right third quiet
> (plain night sky and water) for the title text, which will be added in code. No text, no letters, no logo, no watermark. Landscape 1200 x 630, nothing important within 60 px of the edges
> (it is cropped differently by each network). Not on magenta: a complete picture.

## topbar (small icon buttons, one image each, on flat magenta)

The row of buttons at the top of the game, always visible, so they must **not distract**: small, dim, low contrast at rest, a little brass when pointed at. One round-cornered square plate
each (same plate in every image, so they can swap), a plain cream pictogram inside, no text. Shown at about 36 px, so very simple shapes. Four buttons, two states each (`rest`, `lit`):
`names` (a question mark), `menu` (three horizontal lines), `sound` (a small speaker with waves; and `muted`: the same speaker crossed out), `full` (four corner brackets; and `window`: brackets pointing inward).
`rest` is dark teal metal with a hairline of cold light on top and a pictogram in dull cream (#8f9a94); `lit` is the same plate with the pictogram in warm brass (#d9b56a) and a thin brass frame.
Whole plate visible with a margin of magenta. One image per button and state: `names-rest`, `names-lit`, `menu-rest`, `menu-lit`, `sound-rest`, `sound-lit`, `muted-rest`, `muted-lit`, `full-rest`, `full-lit`, `window-rest`, `window-lit`.
