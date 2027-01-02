---
title: Sprites and pixels
section: The editor
summary: Turn a model into a sprite, paint over it, animate it frame by frame, and take it to Aseprite and back.
---

There are two places to draw: the editor of a game, to touch up something where it stands, and the [sprite lab](/lab/pixel-character), to make one on its own. The tools are the same.

## From a model to a sprite

1. Open it with `Ctrl+O`, or drop it on the page. Pictures, sprite sheets, GIFs and `.aseprite` files will do too.
2. Choose a style. It changes how it is drawn: its palette, its dither, its outline. Every control is there if you want to go further.
3. In the lab, *Export → Complete kit* gives you the sheets, the colours without light, the normals for the lamps of the game, and the code. In the editor of a game there is nothing to export: it is already in the room.

## Painting

![The drawing table: a barrel of The Last Light in big, over its room, with the tools at its left, its layers at its right and its frames below](../../apps/web-demo/public/assets/site/docs/editor-drawing.webp)

In the editor, go to **Drawing**. On the left is everything that can be drawn on in that room: what you have brought, and the pictures that the game came with. Two clicks on a piece in the scene bring it here too. In the lab, *View → Only the sprite* gives you more room.

- **New sprite** makes an empty one, of the size that you say.
- **Background** puts the room behind, where it is and at its size, or takes it away.
- The wheel goes closer, and the middle button moves the paper.
- Above, it always says what you are changing and where it is.

| Key | Tool |
|---|---|
| `B` `E` `G` | pencil, eraser, bucket |
| `I`, or Alt with any tool | take the colour that is there |
| `L` `U` `O` | line, rectangle, ellipse |
| `M` `Q` `W` | select: a rectangle, by hand, or by colour |
| `T` | move what is selected |
| `X` | swap the two colours. The right button paints with the second one |

You paint in layers over the drawing, and never spoil it. Hide a layer, lock it, mix it or throw it away. If a model is turned, what was painted waits for that view to come back.

A picture that the game already has becomes a piece in its own place, with the light it had, and the old one is put away.

## Animating

The frames are below. Each one can be repeated, moved, taken away or kept for longer, and a sprite that began empty can have empty ones. `,` and `.` go through them. To draw a movement by hand, repeat a frame and change the copy. *Onion skin* shows the one before and the one after.

## With Aseprite

Open an `.aseprite` and its tags become animations. Save one, with its layers and its frames, from *File* or *Export*. You can go back and forth as many times as you like.
