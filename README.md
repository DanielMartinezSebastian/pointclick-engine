# Point & Click Game Engine

Engine for 2D/2.5D point-and-click adventures, with a logic core and a React Three Fiber renderer.
**Core and renderer 0.7.0 are prepared locally as a release candidate.** Publication and the demo
have independent validation gates; a manifest version does not confirm an npm publication.
The manifests on `main` remain at **0.6.0**. The 0.7.0 metadata is isolated on `release/0.7.0-docs`.

## Project overview

The engine supports connected scenes, walkable geometry and obstacles, inventory puzzles,
conditional hotspots, branching conversations, companion NPCs, background scripts, save/load,
localization, audio, animated characters and layered lighting/composition.

| Area | Implementation and documentation |
|---|---|
| Core | [Package](packages/engine-core) · [Capability inventory](docs/capabilities/core.md) |
| R3F renderer | [Package](packages/engine-renderer-r3f) · [Capability inventory](docs/capabilities/renderer.md) |
| Demo, editor and BASS | [Application](apps/web-demo) · [Current scope and remaining work](docs/capabilities/demo.md) |
| Current status | [Implementation overview](docs/capabilities/README.md) |
| Upcoming library update | [0.7.0 notes, migration and validation](docs/releases/0.7.0.md) |

## Run locally

```powershell
npm.cmd ci
npm.cmd run dev
# Debug tools:
npm.cmd run dev:debug
```

The development server serves the demo at `http://localhost:3000`. `predev` builds both packages.
After editing a package, run `npm.cmd run build:packages` again: the app consumes compiled `dist`.
On platforms without PowerShell, use `npm` in place of `npm.cmd`.

## Local examples

| Route | Purpose |
|---|---|
| `/` | Classic game scene, movement and inventory |
| `/example-minimal` | Minimal host consuming only the packages |
| `/example-bridge` | Commands/events between the host and game |
| `/adventure` | Authored adventure with puzzles, dialogue and lighting |
| `/editor` | Scene hierarchy, inspector, game/3D views, layout editing and play mode |
| `/demos` | Observatory, night forest, city cinematic and BASS examples |
| `/demos/bass` | BASS adaptation being expanded; completion and deployment pending |

The existing [hosted demo](https://pointclick-engine-web-demo.vercel.app/) may represent an older
snapshot. The latest local work is not asserted to be deployed. Publishing the expanded demo is
postponed while development continues.

## Use the library

The core owns content, state, rules, narrative, commands/events and platform ports. The renderer
owns the visible scene and input integration. The host supplies assets, UI and concrete web adapters.

Start with the [consumption guide](docs/LIBRARY_CONSUMPTION_GUIDE.md),
[authoring guide](docs/authoring/README.md) and [API contract](docs/LIBRARY_API_CONTRACT_V1.md).
The packages target bundler-based applications. Native Node ESM imports currently fail because
compiled relative imports are not Node-compatible; see the release notes before adopting them
for a standalone Node host. Multiplayer remains planned. `LayeredScene` is experimental.

## Validate changes

```powershell
npm.cmd run build:packages
npm.cmd test -w packages/engine-core
npm.cmd test -w packages/engine-renderer-r3f
# In a full application checkout:
npm.cmd test -w apps/web-demo
npm.cmd run lint
npm.cmd run build
# With your own demo server running:
npm.cmd run smoke
```

For parallel sessions, use separate worktrees, dependencies and outputs. Do not stop or reuse
another session's server. See [release workflow](docs/workflow/how-to-release.md).
The current update's executed checks and outstanding gates are recorded in its release notes.

## License

Engine code: MIT, see [LICENSE](LICENSE). Demo art, music, voice recordings and fonts have their
own notices. BASS resources are not relicensed under MIT; original local assets ignored by git
are needed to reproduce that demonstration. See [demo status](docs/capabilities/demo.md).
