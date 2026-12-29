# Art of "The Last Light"

Everything here comes out of `scripts/last-light-art.mjs`, which drives the lab `/lab/pixel-character`: the same input always gives the same files.

| Files | Made from | Licence |
|---|---|---|
| `robot/` | [RobotExpressive](https://github.com/mrdoob/three.js/tree/r184/examples/models/gltf/RobotExpressive), by Tomás Laulhé (Quaternius) and Don McCurdy | CC0 1.0 |
| `crate`, `barrel`, `stool`, `radio`, `oil`, `lamp` and their variants | `wooden_crate_01` and `wine_barrel_01` (James Ray Cock), `wooden_stool_01` (Kuutti Siitonen), `vintage_radio_transceiver` (Mateusz Sadek), `small_oil_can_01` (Raven van de Werken) and `hanging_industrial_lamp`, of [Poly Haven](https://polyhaven.com/models) | CC0 1.0 |
| `ship/` | [Stylized Pirate Ship](https://sketchfab.com/3d-models/stylized-pirate-ship-1c62191534174bf7a67470fb02b97db1), by [Maksim Batyrev](https://sketchfab.com/c3posw01), without its water and drawn as pixel art | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `pier`, `engine-room`, `lantern-room`, `sky`, `sea`, `waves`, `clouds-*`, `rocks/`, `near-*`, `fuse-box`, `box/`, `fuse-clips`, `lever/`, `door/`, `doorway` | paintings generated with AI for this demo (Codex), from the prompts in `assets-src/generated/prompts/last-light.md` | made for this project |
| `wheel-*` | the flywheel of that painting, drawn again as it turns (`scripts/last-light-wheel.mjs`) | made for this project |
| `fuse-item`, `fuse-close`, `fuse-in`, `mist-*` | modelled or drawn by the script itself |
| `barrel/`, `can/`, and the water of `ship/` and `rocks/` | the same drawings, moved by the script (`scripts/last-light-water.mjs`) | made for this project |

The sounds are synthesised in the browser: there are no recordings.
