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

In the editor, select the piece and open *Asset*. Let the panel loose with `⧉` and make it big. In the lab, *View → Only the sprite* gives you more room.

| Key | Tool |
|---|---|
| `B` `E` `G` | pencil, eraser, bucket |
| `I`, or Alt with any tool | take the colour that is there |
| `L` `U` `O` | line, rectangle, ellipse |
| `M` `Q` `W` | select: a rectangle, by hand, or by colour |
| `T` | move what is selected |
| `X` | swap the two colours. The right button paints with the second one |

You paint in layers over the drawing, and never spoil it. Hide a layer, lock it, mix it or throw it away. If a model is turned, what was painted waits for that view to come back.

To change a picture that the game already has, open it from *Layers*: it becomes a piece in its own place, and the old one is put away.

## Animating

Each frame can be repeated, moved, taken away or kept for longer, from *Animation* or with the right button on the strip of the lab. To draw a movement by hand, repeat a frame and change the copy. *Onion skin* shows the one before and the one after.

## With Aseprite

Open an `.aseprite` and its tags become animations. Save one, with its layers and its frames, from *File* or *Export*. You can go back and forth as many times as you like.
