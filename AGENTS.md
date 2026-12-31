# For agents working on this repository

A monorepo with an engine for point and click adventures and the games that prove it. Using the engine to write a game? Read
[docs/guide](docs/guide), in order. Changing the engine? Read this first.

## The map

| Folder | What it is |
|---|---|
| `packages/engine-core` | The game without a screen: state, scripts, rules, saves. **Never imports React, Three.js or the browser** |
| `packages/engine-renderer-r3f` | The game on screen. Start at `src/viewport/GameViewportView.tsx` |
| `packages/engine-ui` | Menus, slots, settings, old screens. Depends on the core and React only |
| `packages/engine-studio` | The editor over a game (`?editor`, `/editor`) and the pixel engine of `/lab/pixel-character`. Games only bring it when somebody edits them |
| `packages/engine-cli` | `pointclick validate · play · walk · explore`: the agent of `engine-core/testing` from a terminal, in JSON |
| `packages/create-pointclick-game` | The starter game, copied as it is |
| `apps/web-demo` | Next.js: demos, labs, the editor and the documentation site (`/docs`) |
| `docs/guide` | How to use the engine. The site is built from these files |
| `docs/decisions` | Why things are the way they are, one page each |
| `docs/phases`, `docs/handoff`, `docs/_archive` | History, in Spanish. Do not take it for the current state |

[How it works](docs/guide/11-how-it-works.md) follows a click from the pointer to the store and back, and [the assessment](docs/architecture/07-assessment.md) says what is still
harder than it should be.

## Where a change goes

| It is about | It goes in |
|---|---|
| What happens: a condition, an action, a rule | `engine-core`, with a test that needs no browser |
| What is seen, heard or touched | `engine-renderer-r3f` |
| A menu any game could use | `engine-ui` |
| One particular game | `apps/web-demo/demo-content` and `apps/web-demo/app/demos`. The engine never learns the name of a game |

Ask first whether the content can already say it: with a branch, a flag or `act.call`, most new features turn out not to be needed.

## Commands

```bash
npm ci
npm run dev                # http://localhost:3000. Builds the packages first
npm run build:packages     # after touching a package: the app uses their dist
npm run typecheck && npm run lint && npm test
node e2e/smoke-minimal.mjs http://localhost:3000   # a real browser, against a server that is already running
```

On Windows, use `npm.cmd` from PowerShell. `package.json` lists the rest of the `smoke:*` checks; pick the ones for what you touched.

## Rules that are easy to break

1. **The public API is locked by a test** (`src/__tests__/publicApi.test.ts` in the core and the renderer). A new name goes in `/advanced` unless every game
   needs it. A name in the main entry also goes in the test and in the changelog.
2. **State of the game lives in the stores of the core.** Not in React, not in a module variable: two games can share a page, so per-game state is `scoped`
   (`runtime/gameScope.ts`).
3. **Inside the renderer, import `useEffect` and `useFrame` from `src/game.tsx`**, not from React or Fiber: those know which game they belong to.
4. **Time comes from the clock of the runtime**, never from `setTimeout`: pausing and testing depend on it.
5. **Content is plain data.** No functions inside scenes, items or conversations.
6. **English** in code, comments, tests, commits and public documents. What the games say stays in its own language.
7. **Comments say why**, or what cannot be guessed. A comment that repeats the line below it is noise.
8. **Do not fake a pass.** If a puzzle cannot be finished in a test, the puzzle or the engine is wrong.

## Before you say it is done

- Types, lint and tests pass, and you can show their output.
- Anything visible was looked at in a browser, on a narrow window too. A test cannot see that the door is floating.
- `npm run build` works from a clean clone: other sessions may have half-finished files in this folder.
- Commits are small, with an English subject in the form `fix(bass): …`. Stage your own files by name. Pushing to `main` deploys the site: do it only when
  the owner says so.

## Next.js

This repository uses Next.js 16, which differs from what you may remember. Its guides are in `node_modules/next/dist/docs/`: read the one you need before
writing code for the app.
