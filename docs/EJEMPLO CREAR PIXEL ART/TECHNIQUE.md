# Procedural Pixel Art Animation with Python + Pillow

How the kawaii noodle bowl GIFs in `out/` were made, how to reproduce the technique on a new sprite, and the pitfalls the code had to work around.

> **Source of the lessons.** The original working session (2026-10-09) is no longer in any agent history and the folder is not under git. Every "pitfall" below is reconstructed from the workarounds left in the code and from inspecting the rendered output, not from a session log. Items marked *(observed)* were confirmed by looking at the generated frames; items marked *(inferred)* are deduced from code patches.

---

## 1. The idea in one paragraph

Do not draw frames. Encode **one** sprite as a text grid (one character = one pixel), split it into **layers** (body, face, toppings, props, effects), and let code generate every frame by moving, hiding, mirroring or re-texturing those layers along a **timeline**. Render each frame at 1:1, upscale with nearest-neighbour, and export a GIF plus a spritesheet.

```
reference image ──(transcribe)──▶ text grid + palette
                                       │
                          split into layers (cells dicts)
                                       │
            timeline (per-frame params) ─▶ compose layers ─▶ 1:1 image
                                                                  │
                                                ×16 NEAREST ─▶ PNG frames, GIF, spritesheet
```

## 2. Requirements

```bash
python3 -m pip install pillow
cd /Users/fishboness/CODE/personal/pixel
python3 noodle_anim.py   # idle loop        -> out/noodle_bowl.gif
python3 noodle_pick.py   # chopsticks pick  -> out/noodle_pick.gif
python3 noodle_spin.py   # 360° turntable   -> out/noodle_spin.gif
```

`noodle_pick.py` and `noodle_spin.py` import from `noodle_anim.py`, so all three must sit in the same folder.

## 3. Step-by-step recipe

### 3.1 Transcribe the sprite into a grid

```python
PALETTE = {
    ".": None,            # transparent
    "K": (44, 38, 40),    # outline
    "L": (190, 234, 250), # bowl
    # one letter per colour ...
}

BASE = """
......KKKK......
.....KLLLLK.....
"""

def parse(text):
    return [list(row) for row in text.strip("\n").splitlines()]
```

- Use **mnemonic letters** (`K` outline, `G` green, `Y` yellow). Lowercase is a lighter or darker variant (`L` / `l` bowl and highlight, `S` / `s` steam).
- Leave **empty margin rows and columns** around the sprite. Bounces, lifted props and steam need room to move without falling off the grid.
- Every row must have the same width. A short row will shift everything after it.

### 3.2 Split into layers

A layer is a dict `{(y, x): char}`. Pull parts out of the base and clear them there:

```python
def cells_of(grid):
    return {(y, x): c for y, row in enumerate(grid) for x, c in enumerate(row) if c != "."}

# select a region with a predicate, copy it, then erase it from the base
nori = {p: c for p, c in cells_of(base).items() if 10 <= p[0] <= 16 and 8 <= p[1] <= 15}
for y, x in nori:
    base[y][x] = "."
```

Typical layers: body, face (eyes, mouth, blush), each detachable prop, effects (steam).

### 3.3 Write a timeline

One entry per frame with the parameters for that frame. Keep it as **data**, not code:

```python
# (bounce, squash, blink, mouth_open, chopstick_lift)
TIMELINE = [
    (0, 0, 0, 0, 0),
    (0, 1, 0, 0, 0),   # squash before the jump (anticipation)
    (-1, 0, 0, 1, 1),
    (-2, 0, 0, 1, 2),  # top of the jump
    ...
]
```

For movement between points, generate frames with linear interpolation over waypoints (`path()` in `noodle_pick.py`).

### 3.4 Compose one frame

1. Start from an empty grid (or a copy of the base).
2. Paint the layers **back to front**: effects, props behind the body, the body, the face, props in front.
3. Apply per-frame edits: blink, mouth, squash.
4. Convert the grid to an `Image` with `px[x, y] = PALETTE[c]`.

### 3.5 Export

```python
big = frame.resize((frame.width * 16, frame.height * 16), Image.NEAREST)
frames[0].save("out.gif", save_all=True, append_images=frames[1:],
               duration=110, loop=0, disposal=2)
```

Also save each frame as PNG and paste them side by side into a spritesheet for game engines.

## 4. Animation techniques used

| Technique | Where | How |
|---|---|---|
| Bounce | `noodle_anim.py` | Offset the whole sprite's `y` by `-1` or `-2` |
| Squash | `noodle_anim.py` | Delete one body row and insert a blank row on top |
| Blink | all | Overwrite the eye cells with body colour plus a line of `K` |
| Open mouth | all | Overwrite 2×3 cells around the mouth with `K` and `R` |
| Steam loop | `steam_layer(t)` | Puffs rise one row every 2 frames; `x` wobbles through `[0, 1, 1, 0, -1, -1]`; each wisp has a phase offset |
| Props follow a path | `noodle_pick.py` | Waypoints plus linear interpolation, N frames per segment |
| Carry an object | `noodle_pick.py` | The held topping gets the same offset as the chopstick tips |
| Staggered refill | `noodle_pick.py` | Each topping falls through `[-14, -9, -4, 0]`, starting 2 frames apart |
| Fake 3D spin | `noodle_spin.py` | See section 5 |

## 5. The 360° turntable trick

A full 3D render would break the pixel-art look. Instead, the spin cheats in three ways:

1. **The silhouette never changes.** A bowl is a solid of revolution, so the outline is drawn as-is in every frame.
2. **The face is wrapped onto a cylinder.** For each bowl pixel in a face row, compute the surface angle `θ = asin((x - cx) / r) - φ`. Look up the source pixel at `cx + r·sin(θ)`. If `cos(θ) < 0` the pixel is on the back, so it samples a back texture (a heart) instead of the face. The face naturally compresses near the edges.
3. **Toppings are billboards.** Each slides to `CX + dx·cos(φ)`, is depth-sorted by `-dx·sin(φ)`, and is mirrored when `cos(φ) < 0`. Flat toppings shrink horizontally by `|cos(φ)|` down to a minimum width, so they turn edge-on.

24 frames at 15° each; 80 ms per frame gives a smooth loop.

## 6. Pitfalls and how the code handles them

1. **Props baked into the reference hide other parts.** *(inferred)* In the reference drawing the chopstick tips covered part of the naruto's outline. Removing them left a hole, so `split_chopsticks()` has to redraw that outline by hand (`grid[12][x] = "K"`).
   **Hint:** when transcribing, draw each object complete, even the parts that something covers. Occlusion is the renderer's job.

2. **Short reference props cannot be reused.** *(inferred)* The reference chopsticks were stubs. For the pick animation they had to be thrown away and regenerated procedurally (`build_chopsticks()`).

3. **Moving props leave the canvas.** *(inferred)* Lifting full-length chopsticks ran out of grid, so `noodle_pick.py` adds `PAD = 14` blank rows on top. Every coordinate then needs `+ PAD`, which is easy to forget.
   **Hint:** decide the canvas size from the largest movement first, not from the still sprite.

4. **Structural edits shift row indices.** *(inferred)* Squash deletes row 21, so every row below moves up by one. The mouth code relies on that shift (a comment notes that `y0 = 25` is valid only because of it), and the chopsticks add `+ squash` to stay aligned.
   **Hint:** prefer offsets applied at paint time over deleting or inserting rows in the grid.

5. **Draw order is the only depth system.** *(inferred)* Chopsticks resting in the soup must be painted *before* the toppings and bowl, but held chopsticks *after*. A `behind` flag per frame switches this, and the bowl body is always painted last so it hides whatever is inside.

6. **Selecting a layer with rectangles leaks into neighbours.** *(inferred)* The topping masks need exclusions (`not (y <= 11 and x >= 14)`, `not (y <= 13 and x == 23)`) because the rectangles overlapped other objects' outlines.
   **Hint:** give each object its own letter in the grid, even when the colour repeats, to select it by character instead of by coordinates.

7. **Edge-on billboards pile up.** *(observed)* At 90° and 270° every topping collapses onto the axis. Flat ones were given a minimum width (nori 0.25, naruto 0.3) so they become thin slivers instead of full cards stacked together. The chopsticks keep width 1.0, so in those two frames they still read as a cluttered stack.
   **Hint:** for spins, either squeeze every flat prop or hide minor props at angles close to 90°.

8. **Depth-sort ties flicker.** *(inferred)* At 0° and 180° every topping has the same depth (`sin(φ) = 0`). The sort key is rounded and Python's sort is stable, so ties keep the declared order and frames do not swap layers at random.

9. **`asin` out of domain.** *(inferred)* Rounding can push `(x - cx) / r` past ±1 at the rim, which makes `math.asin` raise. The value is clamped to `[-1, 1]`.

10. **Blurry upscale.** Any resampling other than `Image.NEAREST` blurs pixel edges. Always scale by an integer factor.

11. **GIF ghosting.** Without `disposal=2`, frames can leave traces of the previous frame. The frames here have an opaque background, so it is a safety net rather than a fix.

12. **Steam shares the canvas with the body.** Steam is only painted on empty cells (`if g[y][x] == "."`) in the idle animation, so it never draws over the bowl. In the pick and spin animations it is painted first instead, so everything else covers it.

## 7. Tips for a new sprite

- Start with the idle animation. Blink, bounce and one effect are enough to check the layers are well cut.
- Keep the palette small (10 to 13 colours) and with strong contrast; the outline carries the readability.
- Animate with **anticipation and follow-through**: squash before a jump, small bounce on landing. Those two frames make the movement feel alive.
- Check the result as a spritesheet. Seeing every frame side by side reveals glitches that a looping GIF hides.
- Keep timelines as data tables. Tuning an animation becomes editing numbers, not logic.
- Frame time: 80 to 110 ms reads as smooth pixel animation without looking too fast.

## 8. Files

| File | Output | Frames |
|---|---|---|
| `noodle_anim.py` | `out/noodle_bowl.gif`, `out/spritesheet.png`, `out/frames/` | 12 |
| `noodle_pick.py` | `out/noodle_pick.gif`, `out/pick_spritesheet.png`, `out/pick_frames/` | 87 |
| `noodle_spin.py` | `out/noodle_spin.gif`, `out/spin_spritesheet.png`, `out/spin_frames/` | 24 |
