# pointclick

A game made with Point & Click Game Engine, checked, played and solved from a terminal. For AI agents and for whoever likes terminals. Not published yet.

```bash
pointclick validate src/game/content.ts
pointclick explore src/game/content.ts --end the-end
pointclick walk src/game/content.ts walkthrough.json --end the-end
pointclick play src/game/content.ts --texts src/game/texts.ts#TEXTS
```

- Every answer is a line of JSON: `{ "ok": true, "value": … }` or `{ "ok": false, "error": { "code", "message", "hint" } }`.
- `play` reads one order from each line: `observe`, `legalActions`, or an action such as `{"do":"interact","verb":"use","on":"crate"}`.
- The exit code is 0 if all is well, 1 if the game has something wrong, and 2 if the order has.
- The content is read as it is, in TypeScript. It has to stand on its own, without components.

`pointclick --help` says the rest. The same from code: `createAgent`, `explore` and `replay`, in `@pointclick-engine/engine-core/testing`.
