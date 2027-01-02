# Licences of the art

The art served with the demos. The code is MIT; the art is not, and each group has its own terms. Sounds and music are in `audio/LICENSES.md`, and the unmodified
third-party sources in `apps/web-demo/assets-src/README.md`.

**What is not listed here has no licence granted**: ask before reusing it.

## Made for this project: CC0 1.0

To the extent possible under law, Daniel Martínez Sebastián waives all copyright and related rights to the files of this table, under
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) ([legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode)). They can be used, changed and sold
without asking or giving credit. Most of them were generated with AI and then cut, retouched or drawn again by scripts; in some countries such pictures may have no copyright at all.

| Files | How they were made |
|---|---|
| `demos/out-of-signal/*` | Two drawings of 16 pixels, and the picture of the menu, generated with Codex. Her figure is not ours: see `lab/signal/vera.glb` below |
| `demos/last-light/*`, except `ship/`, `lighthouse/`, `coast/`, `lookout/` and `radio*` | Paintings generated with Codex, and CC0 models drawn as pixel art: see its `README.md`, which names the authors of the models |
| `site/*`, `trophy/`, `key/`, `gameboy/`, `walldoor/` | Backgrounds and objects of the small demos, painted from scratch with Codex (`site-backgrounds.md`) and cut by `scripts/site-art.mjs` |
| `demos/night-forest/*` | Layers generated with Codex (`forest-night.md`), cut by `forest-layers.mjs` |
| `adventure/background/*` | Generated with OpenAI `image_gen` (the `imagegen` skill of Codex) from the prompts and the style bible `style.md`, then cropped to 1920×1080 by `postprocess.mjs`. The layers of state come from edits of the approved background (`state-variants.md`): only a feathered rectangle around what changes is kept |
| `adventure/items/*` | A sheet of 10 objects generated the same way (`items-sheet.md`), cut and reduced to 64×64, and later ones |
| `adventure/flashlight/*`, `lab/flashlight/*` | Generated the same way, with their normal maps |
| `adventure/sprites/imported/*` | HERO_01: a generated idle (`npc-imported.md`) and its talking frames, edits of that idle (`npc-imported-speaking.md`) |
| `adventure/ui/*` | Backpack, cursors and title card (`ui-set.md`) |
| `lab/foreground/*`, `lab/depth/*`, `docs/*` | Variants of the backgrounds above, and vector drawings made by hand or by script |

The prompts are in `apps/web-demo/assets-src/generated/prompts/`, and the record of each order in `QUEUE.md`, next to them.

The CC0 does not cover David, the main character of `/adventure`, where he is seen in one of these pictures.

## By others

| Files | Work | Author | Licence | Source | Changes |
|---|---|---|---|---|---|
| `demos/last-light/ship/*` | Stylized Pirate Ship | [Maksim Batyrev](https://sketchfab.com/c3posw01) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/stylized-pirate-ship-1c62191534174bf7a67470fb02b97db1 | Without its water, drawn as pixel art |
| `demos/last-light/lighthouse/*` | lighthouse on a sea rock | [Nikseno](https://sketchfab.com/Niksenek) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/lighthouse-on-a-sea-rock-497afe3edff24643a7266b19fabdd807 | Without its water, drawn as pixel art |
| `demos/last-light/coast/*`, `lookout/reef*`, `lookout/headland*` | beach rock collection 1 | [That's Cool Jack](https://sketchfab.com/thats_cool_jack) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/beach-rock-collection-1-4621f4cdb5504affb46140242ff2e6f5 | Taken apart, piled up into a coast and drawn as pixel art |
| `demos/last-light/lookout/far*`, `spires*` | Sea stacks in Altanwinny Bay | [Graham Andrews](https://sketchfab.com/Gweedore) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/sea-stacks-in-altanwinny-bay-2ed0cf52a4f543b4b4f628da8e676650 | Seen from two sides, drawn as pixel art |
| `demos/last-light/radio*` | Radio with Microphone | [Dybo](https://sketchfab.com/Dybo) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | https://sketchfab.com/3d-models/radio-with-microphone-05363e8a6f6e408f9893c0e4551b9b3e | Drawn as pixel art |
| `background/sciFiLab.jpg` | Sci Fi Level | Jeremy Gooch (jeremygooch.blogspot.com) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | https://opengameart.org/content/sci-fi-level | Background and foreground merged; cropped to 1495×841 px from x=1880; converted to JPEG |
| `sprites/helix/*.png` | 8 Directional 2D Point and Click Male Character | DeMoNiCaTeD | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | https://opengameart.org/content/8-directional-2d-point-and-click-male-character | Frames cut from the sheet (40×62 px each) and enlarged ×4 without smoothing. As a derived work, they are also under CC BY-SA 4.0 |
| `lab/pixel-character/*`, `lab/decoders/*` | Models, sprite sheets and decoders | see `lab/pixel-character/README.md` | CC0 1.0, CC BY 4.0 (the animation of the fox) and Apache 2.0 | in that file | in that file |
| `lab/signal/vera.glb` | [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) (female, Standard) and Universal Animation Library [1](https://quaternius.itch.io/universal-animation-library) and [2](https://quaternius.itch.io/universal-animation-library-2) (Standard) | Quaternius | CC0 1.0 | on each page | Put together, with six of the animations, and a run made out of its walk and its jog; fewer triangles, no textures, and overalls and boots made out of her own body |
| `demos/bass*`, `landing/bass/*` | *Beneath a Steel Sky* | © Revolution Software | Freeware, with its own terms: `demos/bass/readme.txt` | | Modified version, not an official product |
| `demos/queen*` | *Flight of the Amazon Queen* | © John Passfield and Steven Stamatiadis | Freeware, with its own terms: `demos/queen/readme.txt` | | Modified version, not an official product |

## By Daniel Martínez Sebastián, not given away

His own work, confirmed by him on 2026-12-30. It is used in the demos with his permission, but it is not under CC0: ask him before reusing it.

- David, `sprites/david/`, and what comes from him: `sprites/david-normals/`, `sprites/david-glitch/`, `adventure/sprites/glitch/` and `lab/volume/david-idle-normal.png`.
- The backpack that turns, `backpack/`.
- The room, `background/personalRoom.*`.
