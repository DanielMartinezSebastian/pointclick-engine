# Art of "The Last Light"

Everything here comes out of `scripts/last-light-art.mjs`, which drives the lab `/lab/pixel-character`: the same input always gives the same files.

| Files | Made from | Licence |
|---|---|---|
| `robot/` | [RobotExpressive](https://github.com/mrdoob/three.js/tree/r184/examples/models/gltf/RobotExpressive), by Tomás Laulhé (Quaternius) and Don McCurdy | CC0 1.0 |
| `crate`, `barrel`, `stool`, `oil`, `lamp` and their variants | `wooden_crate_01` and `wine_barrel_01` (James Ray Cock), `wooden_stool_01` (Kuutti Siitonen), `small_oil_can_01` (Raven van de Werken) and `hanging_industrial_lamp`, of [Poly Haven](https://polyhaven.com/models) | CC0 1.0 |
| `ship/` | [Stylized Pirate Ship](https://sketchfab.com/3d-models/stylized-pirate-ship-1c62191534174bf7a67470fb02b97db1), by [Maksim Batyrev](https://sketchfab.com/c3posw01), without its water and drawn as pixel art | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `lighthouse/` | [lighthouse on a sea rock](https://sketchfab.com/3d-models/lighthouse-on-a-sea-rock-497afe3edff24643a7266b19fabdd807), by [Nikseno](https://sketchfab.com/Niksenek), without its water and drawn as pixel art | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `coast/` | [beach rock collection 1](https://sketchfab.com/3d-models/beach-rock-collection-1-4621f4cdb5504affb46140242ff2e6f5), by [That's Cool Jack](https://sketchfab.com/thats_cool_jack), its stones taken apart and piled up into a coast, with their relief | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `lookout/far-*`, `lookout/spires-*` | [Sea stacks in Altanwinny Bay](https://sketchfab.com/3d-models/sea-stacks-in-altanwinny-bay-2ed0cf52a4f543b4b4f628da8e676650), by [Graham Andrews](https://sketchfab.com/Gweedore), seen from two sides, with their relief (`scripts/last-light-lookout.mjs`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `lookout/robot*` | the same robot, from behind | CC0 1.0 |
| `radio`, `radio-glow` | [Radio with Microphone](https://sketchfab.com/3d-models/radio-with-microphone-05363e8a6f6e408f9893c0e4551b9b3e), by [Dybo](https://sketchfab.com/Dybo), with the light of its dial apart | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `optic/` | the lamp and its cage, modelled by `scripts/last-light-optic.mjs` | made for this project, CC0 1.0 |
| `pier`, `engine-room`, `lantern-room`, `sky`, `sea`, `waves`, `clouds-*`, `rocks/`, `near-*`, `fuse-box`, `box/`, `fuse-clips`, `lever/`, `door/`, `doorway` | paintings generated with AI for this demo (Codex), from the prompts in `assets-src/generated/prompts/last-light.md` | made for this project, CC0 1.0 |
| `wheel-*` | the flywheel of that painting, drawn again as it turns (`scripts/last-light-wheel.mjs`) | made for this project, CC0 1.0 |
| `fuse-item`, `fuse-close`, `fuse-in`, `mist-*` | modelled or drawn by the script itself | made for this project, CC0 1.0 |
| `barrel/`, `can/`, and the water of `rocks/` | the same drawings, moved by the script (`scripts/last-light-water.mjs`) | made for this project, CC0 1.0 |

What is made for this project is given to the public domain with [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/): use it as you like, without credit. **The ship, the
lighthouse, the coast and the radio are not**: whoever reuses `ship/`, `lighthouse/`, `coast/`, `lookout/` or `radio*` has to credit the author of its model, in the table, as their licences ask.

The sounds are synthesised in the browser: there are no recordings.
