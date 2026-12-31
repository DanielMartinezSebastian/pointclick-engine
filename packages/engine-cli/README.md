# pointclick

A game made with Point & Click Game Engine, checked, played and solved from a terminal. For AI agents and for whoever likes terminals. Not published yet.

```bash
pointclick validate src/game/content.ts
pointclick explore src/game/content.ts --end the-end
pointclick walk src/game/content.ts walkthrough.json --end the-end
pointclick play src/game/content.ts --texts src/game/texts.ts#TEXTS
```

## With the game running

```bash
pointclick edit http://localhost:5173        # one order from each line
pointclick mcp http://localhost:5173         # the same, for an agent that speaks MCP
```

They open the game with its editor (`?editor`) in a browser that nobody sees (`--show`, to see it): any value of the game is changed while it goes on, its drawings are painted, its scenes are played. They need `playwright`.

```
content.find { "text": "lamp" }
content.set { "path": "scenes/hall/lighting/lights/lamp/intensity", "value": 0.4 }
play.dialogue { "id": "guard" }
snapshot { "file": "now.png" }
content.changes
```

`content.changes` is what has to be written in the files of the game when it is good: nothing here writes them. In a client of MCP: `{ "command": "pointclick", "args": ["mcp", "http://localhost:5173"] }`.

## The answers

- Every answer is a line of JSON: `{ "ok": true, "value": … }` or `{ "ok": false, "error": { "code", "message", "hint" } }`.
- `play` reads one order from each line: `observe`, `legalActions`, or an action such as `{"do":"interact","verb":"use","on":"crate"}`.
- The exit code is 0 if all is well, 1 if the game has something wrong, and 2 if the order has.
- The content is read as it is, in TypeScript. It has to stand on its own, without components.

`pointclick --help` says the rest. The same from code: `createAgent`, `explore` and `replay`, in `@pointclick-engine/engine-core/testing`.
